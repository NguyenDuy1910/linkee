/* Comments — built around posts. Pick a post on the left; on the right is the post and everyone who
   commented. Every waiting comment has its reply box right under it, the way Instagram nests replies,
   already holding an AI draft (Pro). A busy post is answered by reading down the list and pressing
   Post, or Post all for every ready draft at once. */
(function () {
  const L = window.L;
  const { esc, icon, btn } = L;
  const PAGE = 20; // waiting comments shown at once; "Show 20 more" reveals the next ones
  let drafts = {}; // convoId → { mode: "public"|"private", public: {text, ai, edited, autoTried}, private: {…}, tries }
  let gen = new Set(); // convoIds whose AI draft is being written
  let queue = []; // convoIds waiting for their automatic AI draft, in list order
  let run = { id: 0, done: 0, total: 0 }; // the current "Writing AI drafts… 3 of 8" run
  let pumping = null; // run id of the loop writing drafts, if one is running
  let aiErr = new Set(); // convoIds whose AI draft failed
  let rowState = {}; // convoId → "sending" | "failed"
  let open = new Set(); // answered comments with a follow-up box open
  let stay = new Set(); // answered while on screen: they keep their place until the post or tab changes
  let confirmFor = null; // convoId asking "Replace your words with a new AI draft?"
  let catEdit = null; // convoId whose category is being changed
  let bulk = null; // { post, phase: "confirm"|"sending", done, total } for Post all
  let shown = { post: null, cat: null, n: PAGE }; // how many waiting comments are revealed on this post + tab
  let failedOnce = new Set(); // prototype: with s.sim.replyFails a reply fails once, then Retry works
  let owner = null; // module state belongs to one session state; a new scenario starts clean
  let ui = null; // repaint hooks while Comments is on screen

  const resetModule = (s) => {
    owner = s; drafts = {}; gen = new Set(); queue = []; run = { id: run.id + 1, done: 0, total: 0 }; pumping = null;
    aiErr = new Set(); rowState = {}; open = new Set(); stay = new Set(); confirmFor = null; catEdit = null; bulk = null;
    shown = { post: null, cat: null, n: PAGE }; failedOnce = new Set();
  };
  const ig = (s) => s.accounts.find((a) => a.provider === "INSTAGRAM");
  const postOf = (s, id) => s.history.find((p) => p.id === id) || { art: "studio", caption: "", targets: [] };
  const catOf = (id) => L.CATS.find((x) => x.id === id) || L.CATS[3];
  const isIn = (e) => e.type === "COMMENT" || e.type === "DM_IN";
  const connected = (s) => ig(s)?.status === "CONNECTED";
  const aiOn = (s) => L.isPro() && connected(s);
  const quotaLeft = (s) => Math.max(0, L.PLANS.PRO.suggestionsPerDay - s.ai.usage.suggestions);
  const draftOf = (id) => (drafts[id] ||= { mode: "public", public: { text: "", ai: false }, private: { text: "", ai: false } });
  const curOf = (id) => { const d = draftOf(id); return d[d.mode]; };
  const byId = (s, id) => s.convos.find((x) => x.id === id);
  const waiting = (s, postId) => s.convos.filter((c) => c.post === postId && c.status === "TODO");
  const igOnPost = (s, h) => h.targets.some((t) => s.accounts.find((a) => a.id === t.account)?.provider === "INSTAGRAM");
  const hasBox = (c) => c.status === "TODO" || open.has(c.id);
  // People waiting come first (and anyone answered just now keeps their place); everyone else keeps
  // the order Instagram shows (newest first).
  const ofPost = (s) => {
    const all = s.convos.filter((c) => c.post === s.comments.post);
    const top = (c) => c.status === "TODO" || stay.has(c.id);
    return [...all.filter(top), ...all.filter((c) => !top(c))];
  };
  const inTab = (s, c) => s.comments.cat === "ALL" || c.cat === s.comments.cat;
  const limit = (s) => (shown.post === s.comments.post && shown.cat === s.comments.cat ? shown.n : PAGE);
  /** What the list shows: the first 20 waiting (in this tab), how many more wait, and the answered ones. */
  function layout(s) {
    const v = ofPost(s).filter((c) => inTab(s, c));
    const top = v.filter((c) => c.status === "TODO" || stay.has(c.id));
    return { top: top.slice(0, limit(s)), more: Math.max(0, top.length - limit(s)), rest: v.filter((c) => !top.includes(c)) };
  }
  // Post all sends what you can see: public drafts with words in them, on this tab.
  const ready = (s) => layout(s).top.filter((c) => c.status === "TODO" && draftOf(c.id).mode === "public" && draftOf(c.id).public.text.trim() && !gen.has(c.id) && rowState[c.id] !== "sending");
  /** Replied · Sent as DM · Skipped — from what you sent after their last comment. */
  function statusOf(c) {
    if (c.status === "TODO") return null;
    let lastIn = -1;
    c.events.forEach((e, i) => { if (isIn(e)) lastIn = i; });
    const out = c.events.slice(lastIn + 1).filter((e) => !isIn(e)).pop();
    return !out ? "Skipped" : out.type === "DM_OUT" ? "Sent as DM" : "Replied";
  }
  const labelOf = (e) => (e.by === "AUTOMATION" ? "Automation" : e.type === "AUTO_REPLY" ? "Auto-reply" : e.ai ? "AI draft" : "");

  // ── Engine (simulated backend): receive → classify → automations → set attention ──
  L.engage = {
    receive(s, { user, post, text, dm = true }) {
      const ev = { id: L.eid(), type: "COMMENT", text, age: "now" };
      let c = s.convos.find((x) => x.user === user && x.post === post);
      if (c) {
        c.events.push(ev);
        c.status = "TODO"; // a new comment after a reply always needs a look
        s.convos.splice(s.convos.indexOf(c), 1);
        delete drafts[c.id]; // the old draft answered the old comment
        aiErr.delete(c.id);
      } else c = { id: "k" + L.uid(), user, post, cat: L.classify(text), catBy: "AUTO", status: "TODO", dm, events: [ev] };
      c.unread = true;
      s.convos.unshift(c);
      L.automations?.apply(s, c); // a matching Comment to DM automation answers it right away
      if (ui) ui.received(c); else L.updateCommentsBadge();
      return c;
    },
  };

  // ── AI drafts: written for every waiting comment on the open post, one after another ──
  async function writeDraft(s, c, mode) {
    const id = c.id;
    gen.add(id);
    aiErr.delete(id);
    if (confirmFor === id) confirmFor = null;
    ui?.paintRow(id);
    await L.sleep(650);
    gen.delete(id);
    if (L.state !== s) return false;
    if (s.sim.aiFails) { aiErr.add(id); ui?.paintRow(id); return false; }
    s.ai.usage.suggestions++;
    const d = draftOf(id);
    const attempt = (d.tries = (d.tries || 0) + 1) - 1;
    const full = L.suggestFor(s, c, mode, attempt);
    const m = (d[mode] = { text: "", ai: true, edited: false, autoTried: true });
    ui?.paintRow(id);
    // Stream it in, like the model does; stop if the creator starts typing or switches Post/DM.
    const ta = () => ui && L.$(`#rb-${CSS.escape(id)}`, ui.root);
    for (let i = 4; i < full.length; i += 4) {
      if (d[mode] !== m || !m.ai || m.edited || L.state !== s) return true;
      m.text = full.slice(0, i);
      if (d.mode === mode && ta()) ta().value = m.text;
      await L.sleep(10);
    }
    if (d[mode] !== m || m.edited) return true;
    m.text = full;
    ui?.paintRow(id);
    return true;
  }
  function enqueue(s, ids) {
    if (!aiOn(s)) return;
    const add = ids.filter((id) => { const p = draftOf(id).public; return !queue.includes(id) && !gen.has(id) && !p.text.trim() && !p.autoTried; });
    if (!add.length) return;
    add.forEach((id) => { draftOf(id).public.autoTried = true; });
    if (pumping !== run.id) run = { id: run.id + 1, done: 0, total: 0 };
    queue.push(...add);
    run.total += add.length;
    if (pumping !== run.id) pump(s);
    else ui?.paintBar();
  }
  async function pump(s) {
    const me = (pumping = run.id);
    ui?.paintBar();
    while (queue.length && run.id === me && L.state === s) {
      if (!quotaLeft(s)) { queue = []; break; }
      const c = byId(s, queue.shift());
      if (!c || c.status !== "TODO" || draftOf(c.id).public.text.trim()) { run.done++; continue; }
      const ok = await writeDraft(s, c, "public");
      if (run.id !== me) break;
      run.done++;
      ui?.paintBar();
      if (!ok) { queue.forEach((id) => { draftOf(id).public.autoTried = false; }); queue = []; } // AI is down: that row says so; every box still works by hand
    }
    if (pumping === me) { pumping = null; run = { id: run.id, done: 0, total: 0 }; }
    ui?.paintBar();
  }
  /** Leaving the post (or the page): drafts not started yet are written next time it opens. */
  function stopDrafts() {
    queue.forEach((id) => { draftOf(id).public.autoTried = false; });
    queue = [];
    run = { id: run.id + 1, done: 0, total: 0 };
    pumping = null;
  }
  const startDrafts = (s) => enqueue(s, ofPost(s).filter((c) => c.status === "TODO").map((c) => c.id));

  // ── Sending ──────────────────────────────────────────────────────────────
  /** Posts (or sends as DM) one row. true = sent, false = Instagram refused it, null = nothing to send. */
  async function sendOne(s, c, { batch, failPick } = {}) {
    const d = draftOf(c.id);
    const mode = d.mode;
    const m = d[mode];
    const text = m.text.trim();
    if (!batch) {
      if (!text || gen.has(c.id) || rowState[c.id] === "sending" || !connected(s)) return null;
      if (mode === "private" && !c.dm) return null; // never simulate a DM Instagram wouldn't deliver
      rowState[c.id] = "sending";
      ui?.paintRow(c.id);
    }
    await L.sleep(batch ? 420 : 700);
    if (L.state !== s) return null;
    if (s.sim.replyFails && !failedOnce.has(c.id) && (!failPick || failPick === c.id)) {
      failedOnce.add(c.id);
      rowState[c.id] = "failed";
      ui?.paintRow(c.id);
      return false;
    }
    delete rowState[c.id];
    c.events.push({ id: L.eid(), type: mode === "private" ? "DM_OUT" : "REPLY", text, ai: !!m.ai, age: "now" });
    c.status = "DONE"; c.unread = false;
    d[mode] = { text: "", ai: false, autoTried: true };
    d.mode = "public"; // a reply stays the default for the next comment
    open.delete(c.id);
    aiErr.delete(c.id);
    stay.add(c.id);
    return true;
  }

  // ── Pieces ────────────────────────────────────────────────────────────────
  const you = (s, size = 24) => L.avatar(s.user.name, { size, img: s.page.avatar });
  const writing = (label) => `<span class="lk-rb__writing">${icon("sparkles")}${label}<span class="lk-typing"><i></i><i></i><i></i></span></span>`;
  function railHTML(s) {
    if (!s.history.length) return `<p class="lk-hub__railempty">Posts you publish show up here.</p>`;
    return s.history.map((h) => L.pub.railRowHTML(s, h, h.id === s.comments.post)).join("");
  }
  function tabsHTML(s) {
    const pool = ofPost(s);
    const n = (id) => pool.filter((x) => id === "ALL" || x.cat === id).length;
    return [{ id: "ALL", label: "All" }, ...L.CATS].filter((o) => o.id === "ALL" || o.id === s.comments.cat || n(o.id))
      .map((o) => `<button type="button" class="lk-catchip" role="radio" aria-checked="${s.comments.cat === o.id}" data-filter="${o.id}" ${o.id !== "ALL" ? `data-cat="${o.id}"` : ""}>${o.label}<span class="lk-catchip__n">${n(o.id)}</span></button>`).join("");
  }
  // Their follow-ups and your replies nest under the comment, the way Instagram shows them.
  function followHTML(s, c, e) {
    if (isIn(e)) return `<div class="lk-c__sub">${L.avatar(c.user, { size: 24 })}<div><div><strong>${esc(c.user)}</strong> ${esc(e.text)}</div><div class="lk-c__meta">${e.type === "DM_IN" ? "<span>DM</span>" : ""}<span>${esc(e.age)}</span></div></div></div>`;
    const dm = e.type === "DM_OUT";
    const label = labelOf(e);
    return `<div class="lk-c__sub lk-c__sub--you ${dm ? "lk-c__sub--dm" : ""}">${you(s)}<div><div><strong>${esc(ig(s)?.handle || "you")}</strong> ${esc(e.text)}</div>
      ${e.link ? `<div class="lk-c__dmlink">${icon("link")}${esc(e.link.label)}</div>` : ""}
      <div class="lk-c__meta">${dm ? `<span class="lk-c__how">${icon("envelope")}DM</span>` : ""}${label ? `<span class="lk-c__label" data-label="${label}">${icon(label === "Automation" ? "thunderbolt" : "sparkles")}${label}</span>` : ""}<span>${esc(e.age)}</span></div></div></div>`;
  }
  /** The reply box under a comment: Post (or Send as DM), New draft, Reply by DM, Skip. */
  function boxHTML(s, c) {
    const id = c.id;
    const d = draftOf(id);
    const priv = d.mode === "private";
    const cur = d[d.mode];
    const pro = L.isPro();
    const broken = !connected(s);
    const busy = gen.has(id);
    const sending = rowState[id] === "sending";
    const who = esc(c.user);
    const left = quotaLeft(s);
    const newDraft = pro
      ? `<button type="button" class="lk-rb__icon" data-newdraft="${id}" aria-label="New draft" title="New draft · ${left} AI drafts left today" ${broken || busy || sending || !left ? "disabled" : ""}>${icon("arrows-rotate-right")}</button>`
      : `<button type="button" class="lk-rb__icon" data-action="upgrade-ai" aria-label="New draft (Pro)" title="AI drafts are part of Pro">${icon("lock")}</button>`;
    const sw = c.dm && !broken ? `<button type="button" class="lk-rb__link" data-replyas="${priv ? "public" : "private"}" data-for="${id}">${priv ? "Reply publicly" : "Reply by DM"}</button>` : "";
    const end = c.status === "TODO"
      ? `<button type="button" class="lk-rb__link lk-rb__link--muted" data-skip="${id}" ${sending ? "disabled" : ""}>Skip</button>`
      : `<button type="button" class="lk-rb__link lk-rb__link--muted" data-close="${id}">Cancel</button>`;
    return `<form class="lk-rb" data-rb="${id}" data-mode="${d.mode}" novalidate>
      ${confirmFor === id ? `<div class="lk-rb__confirm" role="alert"><span>Replace your words with a new AI draft?</span><span class="lk-grow"></span>${btn({ label: "Keep mine", variant: "ghost", size: "sm", action: "keep", attrs: { "data-for": id } })}${btn({ label: "Replace", variant: "tertiary", size: "sm", action: "replace", attrs: { "data-for": id } })}</div>` : ""}
      <div class="lk-rb__row">${you(s)}
        <label class="lk-sr" for="rb-${id}">${priv ? "DM to" : "Reply to"} ${who}</label>
        <div class="lk-rb__field">${busy ? writing("Writing an AI draft") : `<textarea id="rb-${id}" data-rb-text="${id}" rows="1" maxlength="${priv ? L.LIMITS.privateMessageMax || 1000 : 2200}" placeholder="${priv ? `Write a DM to ${who}…` : "Write a reply…"}" ${broken || sending ? "disabled" : ""}>${esc(cur.text)}</textarea>`}</div>
        ${newDraft}
        <button type="submit" class="lk-rb__post" data-rb-post ${broken || busy || sending || !cur.text.trim() ? "disabled" : ""} aria-keyshortcuts="Meta+Enter Control+Enter" title="${priv ? "Send" : "Post"} (⌘↵)">${sending ? `${L.spinner()}${priv ? "Sending…" : "Posting…"}` : priv ? "Send" : "Post"}</button>
      </div>
      <div class="lk-rb__foot"><span class="lk-rb__ai" data-rb-ai ${cur.ai && !busy ? "" : "hidden"}>${icon("sparkles")}AI draft</span>${sw}${end}</div>
      ${aiErr.has(id) ? `<p class="lk-rb__err" role="alert" data-ai-error>${icon("circle-exclamation")}Couldn't write an AI draft. Write your own, or try New draft.</p>` : ""}
      ${rowState[id] === "failed" ? `<p class="lk-rb__err" role="alert" data-post-error>${icon("circle-exclamation")}Instagram didn't accept this ${priv ? "DM" : "reply"}. <button type="button" class="lk-rb__link" data-retry="${id}">Retry</button></p>` : ""}
    </form>`;
  }
  function commentHTML(s, c) {
    const first = c.events.find(isIn) || c.events[0];
    const rest = c.events.filter((e) => e !== first);
    const todo = c.status === "TODO";
    const st = statusOf(c);
    // Like Instagram's "2h  Reply": time, then text actions. The category is one of them — tap to correct it.
    const cat = catEdit === c.id
      ? `<span class="lk-catpick" role="radiogroup" aria-label="Category">${L.CATS.map((o) => `<button type="button" role="radio" aria-checked="${c.cat === o.id}" data-setcat="${o.id}" data-for="${c.id}" data-cat="${o.id}">${o.label}</button>`).join("")}</span>`
      : `<button type="button" class="lk-c__act lk-c__cat" data-catedit="${c.id}" data-cat="${c.cat}" title="Change category"><i></i>${esc(catOf(c.cat).label)}</button>`;
    const acts = todo ? "" : `<span class="lk-c__status" data-answer="${st}">${st}</span>${open.has(c.id) ? "" : `<button type="button" class="lk-c__act lk-c__act--reply" data-reply="${c.id}">Reply</button>`}`;
    return `<article class="lk-c" data-cmt="${c.id}" data-todo="${todo}" data-active="${c.id === s.comments.active}" tabindex="-1">
      ${todo ? '<span class="lk-c__dot" title="Waiting"></span>' : ""}${L.avatar(c.user, { size: 32 })}
      <div class="lk-c__body">
        <div class="lk-c__text"><strong>${esc(c.user)}</strong> ${esc(first?.text || "")}</div>
        <div class="lk-c__meta"><span>${esc(first?.age || "")}</span>${cat}${acts}</div>
        ${rest.length ? `<div class="lk-c__subs">${rest.map((e) => followHTML(s, c, e)).join("")}</div>` : ""}
        ${hasBox(c) ? boxHTML(s, c) : ""}
      </div>
    </article>`;
  }
  function commentsHTML(s) {
    const h = postOf(s, s.comments.post);
    if (!igOnPost(s, h)) return `<p class="lk-hub__note">This post is only on Facebook. Linkee shows Instagram comments.</p>`;
    if (!ofPost(s).length) return `<p class="lk-hub__note">No comments yet. They show up here as they come in.</p>`;
    const { top, more, rest } = layout(s);
    // Finished this post? Point at the next one that needs you, right here.
    const next = !waiting(s, h.id).length && s.history.find((p) => waiting(s, p.id).length);
    const caught = next ? `<div class="lk-hub__next">${icon("circle-check")}<span class="lk-grow">All caught up on this post.</span><button type="button" class="lk-hub__nextbtn" data-post="${next.id}"><img src="${L.art(next.art)}" alt="">${waiting(s, next.id).length} waiting on the next post${icon("arrow-right")}</button></div>` : "";
    const moreRow = more ? `<div class="lk-c__more" data-more>${btn({ label: `Show ${Math.min(PAGE, more)} more`, variant: "tertiary", size: "sm", action: "show-more" })}<span class="lk-xs lk-muted">${more} more waiting</span></div>` : "";
    const none = !top.length && !rest.length ? `<p class="lk-hub__note">No ${esc(catOf(s.comments.cat).label.toLowerCase())} on this post. <button type="button" class="lk-rb__link" data-action="clear-filter">Show all</button></p>` : "";
    return `${caught}${top.map((c) => commentHTML(s, c)).join("")}${moreRow}${rest.map((c) => commentHTML(s, c)).join("")}${none}`;
  }
  // Post all lives in the bar: the button, then its inline confirm, then its progress.
  function bulkHTML(s) {
    if (!connected(s)) return "";
    if (bulk?.phase === "confirm") {
      const n = ready(s).length;
      return `<span class="lk-bulk__q">Post ${n} ${n === 1 ? "reply" : "replies"}?</span>${btn({ label: "Cancel", variant: "ghost", size: "sm", action: "bulk-cancel" })}${btn({ label: "Post", variant: "primary", size: "sm", action: "bulk-post", disabled: !n })}`;
    }
    if (bulk?.phase === "sending") return `<span class="lk-bulk__q" role="status">${L.spinner()}Posting ${Math.min(bulk.done + 1, bulk.total)} of ${bulk.total}…</span>`;
    const w = layout(s).top.filter((c) => c.status === "TODO").length;
    if (!w) return "";
    if (!L.isPro()) return btn({ label: `Post all ${w}`, icon: "lock", variant: "primary", size: "sm", action: "upgrade-bulk", attrs: { title: "Post all is part of Pro" } });
    const n = ready(s).length;
    return btn({ label: n ? `Post all ${n}` : "Post all", variant: "primary", size: "sm", action: "bulk", disabled: !n, attrs: { title: "Posts every reply that has words in it, on this tab" } });
  }
  function statusHTML(s) {
    if (!connected(s)) return `${icon("triangle-exclamation")}Reconnect Instagram to reply.`;
    if (run.total && pumping === run.id) return `${icon("sparkles")}Writing AI drafts… ${Math.min(run.done + 1, run.total)} of ${run.total}<span class="lk-typing"><i></i><i></i><i></i></span>`;
    return "";
  }
  const titleHTML = (s) => { const w = waiting(s, s.comments.post).length; return `Comments${w ? `<span class="lk-hub__wait"> · ${w} waiting</span>` : ""}`; };
  // Comments · N waiting, Post all, the drafting status, and quiet category tabs.
  function barHTML(s) {
    const h = postOf(s, s.comments.post);
    const any = igOnPost(s, h) && ofPost(s).length;
    return `<div class="lk-hub__barrow"><h2 class="lk-hub__title" data-title>${titleHTML(s)}</h2><span class="lk-grow"></span><div class="lk-bulk" data-bulk>${bulkHTML(s)}</div></div>
      <p class="lk-hub__status" data-status aria-live="polite">${statusHTML(s)}</p>
      ${any ? `<div class="lk-catchips" role="radiogroup" aria-label="Filter by category" data-cats>${tabsHTML(s)}</div>` : ""}`;
  }
  function mainHTML(s) {
    const h = s.history.find((p) => p.id === s.comments.post);
    if (!h) return `<div class="lk-empty"><div class="lk-empty__icon">${icon("paper-plane", "lk-icon--lg")}</div><h2>No posts yet</h2><p>Publish from here and its comments will collect under it.</p>${L.pub.canPublish(s) ? L.linkBtn("#/app/comments/new", { label: "New post", icon: "plus", variant: "primary", size: "sm" }) : ""}</div>`;
    return `<div class="lk-hub__scroll" data-main-scroll>
      ${L.pub.postHeadHTML(s, h)}
      <div class="lk-hub__bar" data-bar>${barHTML(s)}</div>
      <div class="lk-comments" data-comments>${commentsHTML(s)}</div>
    </div>`;
  }
  // Open on the post that needs you most recently (otherwise the newest), with its first waiting comment.
  function settle(s) {
    const cm = s.comments;
    if (!s.history.some((h) => h.id === cm.post)) { cm.post = (s.history.find((h) => waiting(s, h.id).length) || s.history[0])?.id || null; cm.active = null; }
    const act = byId(s, cm.active);
    if (!act || act.post !== cm.post || !hasBox(act) || !inTab(s, act)) cm.active = layout(s).top.find(hasBox)?.id || null;
    if (bulk && bulk.post !== cm.post) bulk = null;
  }
  const subline = (s) => {
    const a = ig(s);
    const total = s.convos.filter((c) => c.status === "TODO").length;
    return `${a ? `@${esc(a.handle)} · ` : ""}${total ? `${total} waiting across your posts` : "All caught up"}${a ? ` · <a class="lk-sublink" href="#/app/automations?section=auto-reply">${s.ai.autoReply && L.isPro() ? "Auto-reply on" : "Auto-reply off"}</a>` : ""}`;
  };
  /** Opening a post (from the rail, a link or the next-post button) starts it fresh. */
  function choosePost(s, id) {
    Object.assign(s.comments, { post: id, cat: "ALL", active: null });
    bulk = null; confirmFor = null; catEdit = null;
    stay = new Set();
    stopDrafts();
    settle(s);
  }

  L.views.comments = {
    title: "Comments — Linkee",
    enter(s, q) {
      if (owner !== s) resetModule(s);
      const p = q?.get("post");
      if (p && p !== s.comments.post && s.history.some((h) => h.id === p)) choosePost(s, p);
      settle(s);
    },
    render(s) {
      settle(s); // e.g. Instagram just connected: its first post becomes the open one
      const account = ig(s);
      if (!s.accounts.length)
        return `<h1 class="lk-vh">Comments</h1>
          <section class="card lk-card"><div class="lk-empty"><div class="lk-empty__icon lk-empty__icon--accent">${icon("comments", "lk-icon--lg")}</div><h2>Your posts and their comments, together</h2>
          <p>Connect Instagram to answer comments, and Instagram or a Facebook Page to publish. Nothing is posted without you.</p>
          <div class="lk-row lk-row--wrap" style="justify-content:center">${btn({ label: "Connect Instagram", icon: "logo-instagram", variant: "primary", action: "connect" })}${btn({ label: "Connect a Facebook Page", icon: "logo-facebook", variant: "tertiary", action: "connect-fb" })}</div>
          <p class="lk-xs lk-muted" style="margin-top:4px">Instagram needs a professional account (Business or Creator).</p></div></section>`;
      const broken = account && account.status !== "CONNECTED";
      const newPost = !L.isPro()
        ? btn({ label: "New post", icon: "lock", variant: "primary", size: "sm", action: "upgrade-post", attrs: { title: "New post is part of Pro" } })
        : L.pub.canPublish(s) ? L.linkBtn("#/app/comments/new", { label: "New post", icon: "plus", variant: "primary", size: "sm", attrs: { "data-new-post": "" } })
        : btn({ label: "New post", icon: "plus", variant: "primary", size: "sm", disabled: true, attrs: { title: "Reconnect an account to publish" } });
      return `<h1 class="lk-vh">Comments</h1>
        <div class="lk-pagehead"><p class="lk-sub" data-total>${subline(s)}</p>
        <div class="lk-row">${btn({ label: "Check for new comments", iconOnly: true, icon: "arrows-rotate-right", variant: "ghost", action: "refresh", disabled: !account || broken, attrs: { title: "Check for new comments" } })}${newPost}</div></div>
        ${broken ? `<div style="margin-bottom:16px">${L.alert({ tone: "warning", title: "Instagram stopped accepting this connection", description: "This happens when a password changes or access expires. Reconnect to keep replying — nothing is lost.", action: btn({ label: "Reconnect", variant: "primary", size: "sm", action: "reconnect" }) })}</div>` : ""}
        <section class="card lk-card lk-card--flush lk-hub" data-hub>
          <nav class="lk-hub__rail" aria-label="Posts" data-rail>${railHTML(s)}</nav>
          <div class="lk-hub__main" data-main>${mainHTML(s)}</div>
        </section>`;
    },
    mount(root, s) {
      const $ = (sel) => L.$(sel, root);
      // Keeps the cursor where it was when something repaints while the creator is typing.
      const keepFocus = (fn) => {
        const el = document.activeElement;
        const id = el && root.contains(el) && el.id;
        const sel = id && "selectionStart" in el ? [el.selectionStart, el.selectionEnd] : null;
        fn();
        const again = id && root.querySelector("#" + CSS.escape(id));
        if (again && again !== el) { again.focus({ preventScroll: true }); if (sel && "setSelectionRange" in again) again.setSelectionRange(...sel); }
      };
      const paintTop = () => {
        const sub = $("[data-total]");
        if (sub) sub.innerHTML = subline(s);
        const rail = $("[data-rail]");
        if (rail) rail.innerHTML = railHTML(s);
        L.updateCommentsBadge();
      };
      // The bar's moving parts only, so focus on a tab or button survives.
      const paintBar = () => {
        const t = $("[data-title]"); if (t) t.innerHTML = titleHTML(s);
        const st = $("[data-status]"); if (st) st.innerHTML = statusHTML(s);
        const b = $("[data-bulk]");
        if (b) { const had = b.contains(document.activeElement) && document.activeElement.dataset.action; b.innerHTML = bulkHTML(s); if (had) L.$(`[data-action="${had}"]`, b)?.focus({ preventScroll: true }); }
      };
      const paintRow = (id) => {
        const el = $(`[data-cmt="${CSS.escape(id)}"]`);
        const c = byId(s, id);
        if (el && c) keepFocus(() => { el.outerHTML = commentHTML(s, c); });
        paintBar();
      };
      const paintMain = () => {
        const host = $("[data-main]");
        if (!host) return;
        const sc = $("[data-main-scroll]")?.scrollTop || 0;
        keepFocus(() => { host.innerHTML = mainHTML(s); });
        if ($("[data-main-scroll]")) $("[data-main-scroll]").scrollTop = sc;
      };
      const paintComments = () => {
        if (!$("[data-comments]")) return paintMain();
        keepFocus(() => { $("[data-comments]").innerHTML = commentsHTML(s); $("[data-bar]").innerHTML = barHTML(s); });
      };
      const paint = () => { if (!$("[data-main]")) return; settle(s); paintTop(); paintMain(); };
      ui = {
        root, paintRow, paintBar, paintComments, paintTop,
        received(c) {
          paintTop();
          if (c.post === s.comments.post) { paintComments(); if (c.status === "TODO") enqueue(s, [c.id]); }
        },
      };
      L.onLeave(() => { ui = null; stopDrafts(); });
      L.pub.watch(paint); // a post publishing in the background repaints its status here
      L.onLeave(() => L.pub.watch(null));
      L.pub.mountPost(root, s);

      const box = (id) => $(`#rb-${CSS.escape(id)}`);
      const setActive = (id) => {
        s.comments.active = id;
        L.$$("[data-cmt]", root).forEach((el) => { el.dataset.active = String(el.dataset.cmt === id); });
        const c = byId(s, id);
        if (c?.unread) c.unread = false;
      };
      const openPost = (id) => {
        choosePost(s, id);
        paint();
        L.$(`[data-rail] [data-post="${id}"]`, root)?.scrollIntoView({ block: "nearest", inline: "nearest" });
        startDrafts(s);
      };
      /** After a row is answered: the next box waiting below it (or above), ready to type. */
      const moveOn = (c, { focus = true } = {}) => {
        const rows = layout(s).top.filter((x) => x.status === "TODO");
        const all = layout(s).top;
        const i = all.indexOf(c);
        const n = all.slice(i + 1).find((x) => x.status === "TODO") || rows[0];
        s.comments.active = n?.id || null;
        paintComments();
        paintTop();
        if (n && focus) { box(n.id)?.focus({ preventScroll: true }); $(`[data-cmt="${n.id}"]`)?.scrollIntoView({ block: "nearest" }); }
      };
      const syncRow = (id) => {
        const f = $(`[data-rb="${CSS.escape(id)}"]`);
        if (!f) return;
        const m = curOf(id);
        const post = L.$("[data-rb-post]", f);
        if (post) post.disabled = !m.text.trim() || !connected(s) || gen.has(id) || rowState[id] === "sending";
        const chip = L.$("[data-rb-ai]", f);
        if (chip) chip.hidden = !m.ai;
      };
      async function postRow(id) {
        const c = byId(s, id);
        if (!c) return;
        const mode = draftOf(id).mode;
        const wasTodo = c.status === "TODO";
        const r = await sendOne(s, c);
        if (r !== true || L.state !== s || !ui) return;
        if (wasTodo) moveOn(c); else { paintRow(id); paintTop(); }
        L.toast(mode === "private" ? "DM sent" : "Reply posted", { description: mode === "private" ? `Delivered to ${c.user}'s Instagram messages.` : `Under ${c.user}'s comment on Instagram.`, tone: "success", duration: 2200 });
      }
      async function postAll() {
        const list = ready(s);
        if (!list.length) { bulk = null; return paintBar(); }
        bulk = { post: s.comments.post, phase: "sending", done: 0, total: list.length };
        const failPick = s.sim.replyFails ? (list[1] || list[0]).id : null;
        list.forEach((c) => { rowState[c.id] = "sending"; });
        paintComments();
        let ok = 0, bad = 0;
        for (const c of list) {
          const r = await sendOne(s, c, { batch: true, failPick });
          if (L.state !== s) return;
          if (r) ok++; else if (r === false) bad++;
          bulk.done++;
          ui?.paintRow(c.id);
          ui?.paintTop();
        }
        bulk = null;
        if (ui) { settle(s); ui.paintComments(); ui.paintTop(); }
        if (!bad) L.toast(`${ok} ${ok === 1 ? "reply" : "replies"} posted`, { description: "Each one is under that person's comment on Instagram.", tone: "success", duration: 2800 });
        else L.toast(`${ok} posted, ${bad} didn't go through`, { description: "Retry is under that comment.", tone: "warning", duration: 4200 });
        if (bad && ui) L.$("[data-post-error] [data-retry]", root)?.focus({ preventScroll: true });
      }
      function skip(c) {
        c.status = "DONE"; c.unread = false;
        delete rowState[c.id]; // a failed reply that's skipped stops asking for Retry
        stay.add(c.id);
        moveOn(c);
        L.toast("Skipped", { action: { label: "Undo", onClick: () => { c.status = "TODO"; ui?.paintComments(); ui?.paintTop(); } } });
      }
      function recategorize(c, cat) {
        const prev = c.cat, prevBy = c.catBy;
        if (prev === cat) return paintComments();
        c.cat = cat; c.catBy = "YOU";
        settle(s);
        paintComments();
        if (s.comments.cat !== "ALL" && s.comments.cat !== cat)
          L.toast(`Moved to ${catOf(cat).label}`, { duration: 3000, action: { label: "Undo", onClick: () => { c.cat = prev; c.catBy = prevBy; ui?.paintComments(); } } });
      }
      function newDraft(c, { force } = {}) {
        const d = draftOf(c.id);
        const m = d[d.mode];
        // Never overwrite words the creator typed without asking.
        if (!force && m.text.trim() && (!m.ai || m.edited)) { confirmFor = c.id; paintRow(c.id); return $(`[data-action="keep"][data-for="${c.id}"]`)?.focus(); }
        writeDraft(s, c, d.mode).then(() => syncRow(c.id));
      }

      root.addEventListener("input", (e) => {
        const id = e.target.dataset.rbText;
        if (!id) return;
        const m = curOf(id);
        m.text = e.target.value;
        // Cleared the AI draft? What comes next is the creator's own words.
        if (!m.text.trim()) { m.ai = false; m.edited = false; } else if (m.ai) m.edited = true;
        syncRow(id);
        paintBar();
      });
      root.addEventListener("focusin", (e) => { const id = e.target.dataset?.rbText; if (id && id !== s.comments.active) setActive(id); });
      root.addEventListener("submit", (e) => { const f = e.target.closest("[data-rb]"); if (f) { e.preventDefault(); postRow(f.dataset.rb); } });
      root.addEventListener("click", async (e) => {
        const prow = e.target.closest("[data-post]");
        if (prow) return openPost(prow.dataset.post);
        if (e.target.closest("[data-pub]")) return; // the publishing module handles the post header
        const t = (sel) => e.target.closest(sel);
        let el;
        if ((el = t("[data-filter]"))) {
          s.comments.cat = el.dataset.filter;
          bulk = null; stay = new Set();
          settle(s);
          return paintComments();
        }
        if ((el = t("[data-skip]"))) return skip(byId(s, el.dataset.skip));
        if ((el = t("[data-retry]"))) return postRow(el.dataset.retry);
        if ((el = t("[data-newdraft]"))) return newDraft(byId(s, el.dataset.newdraft));
        if ((el = t("[data-reply]"))) {
          const id = el.dataset.reply;
          open.add(id); setActive(id); paintRow(id);
          return box(id)?.focus();
        }
        if ((el = t("[data-close]"))) { open.delete(el.dataset.close); return paintRow(el.dataset.close); }
        if ((el = t("[data-catedit]"))) {
          const prev = catEdit;
          catEdit = el.dataset.catedit;
          if (prev && prev !== catEdit) paintRow(prev);
          paintRow(catEdit);
          return L.$(`[data-for="${catEdit}"][aria-checked="true"]`, root)?.focus();
        }
        if ((el = t("[data-setcat]"))) { catEdit = null; return recategorize(byId(s, el.dataset.for), el.dataset.setcat); }
        if ((el = t("[data-replyas]"))) {
          const id = el.dataset.for;
          const d = draftOf(id);
          d.mode = el.dataset.replyas;
          confirmFor = null;
          setActive(id);
          paintRow(id);
          box(id)?.focus();
          // The first switch to DM gets its own AI draft; your reply draft is kept.
          const p = d.private;
          if (d.mode === "private" && aiOn(s) && !p.text.trim() && !p.autoTried && quotaLeft(s)) { p.autoTried = true; writeDraft(s, byId(s, id), "private").then(() => syncRow(id)); }
          return;
        }
        const a = t("[data-action]");
        if (!a) return;
        switch (a.dataset.action) {
          case "connect": return L.connectFlow("INSTAGRAM");
          case "connect-fb": return L.connectFlow("FACEBOOK");
          case "reconnect": return L.connectFlow("INSTAGRAM", { reconnect: true });
          case "upgrade-ai": return L.upgradeModal("AI drafts");
          case "upgrade-bulk": return L.upgradeModal("Post all");
          case "upgrade-post": return L.upgradeModal("New post");
          case "clear-filter": s.comments.cat = "ALL"; settle(s); return paintComments();
          case "show-more": {
            const first = layout(s).top.length;
            shown = { post: s.comments.post, cat: s.comments.cat, n: limit(s) + PAGE };
            paintComments();
            const n = layout(s).top[first];
            if (n) { setActive(n.id); $(`[data-cmt="${n.id}"]`)?.focus({ preventScroll: false }); }
            return;
          }
          case "bulk": bulk = { post: s.comments.post, phase: "confirm" }; paintBar(); return $('[data-action="bulk-post"]')?.focus();
          case "bulk-cancel": bulk = null; paintBar(); return $('[data-action="bulk"]')?.focus();
          case "bulk-post": return postAll();
          case "keep": confirmFor = null; paintRow(a.dataset.for); return box(a.dataset.for)?.focus();
          case "replace": confirmFor = null; return newDraft(byId(s, a.dataset.for), { force: true });
          case "refresh": {
            await L.pending(a, "", () => L.sleep(900));
            // The prototype has one new comment to find; after that, Instagram has nothing new.
            if (s.persona !== "new" && L.state === s && !s.convos.some((x) => x.user === "rosa.lane")) {
              L.engage.receive(s, { user: "rosa.lane", post: "p2", text: "Just ordered the speckled bowl! Does it come gift wrapped?" });
              return L.toast("1 new comment", { description: "On “Spring collection drops Friday…”", action: { label: "Open", onClick: () => { if (ui) openPost("p2"); else L.go("#/app/comments?post=p2"); } } });
            }
            return L.toast("You're up to date", { description: "No new comments since the last check.", duration: 2200 });
          }
        }
      });

      // Keyboard: J/K moves between reply boxes, Enter types in one, Esc steps back out, ⌘/Ctrl+Enter posts it.
      const onKey = (e) => {
        if (document.querySelector(".modal__backdrop, .lk-pop") || !root.isConnected) return;
        const inBox = e.target.dataset?.rbText;
        const onRow = e.target.matches?.("[data-cmt]") && root.contains(e.target) ? e.target.dataset.cmt : null;
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          const id = inBox || onRow;
          if (id && hasBox(byId(s, id))) { e.preventDefault(); postRow(id); }
          return;
        }
        if (inBox && e.key === "Escape") { e.preventDefault(); return e.target.closest("[data-cmt]")?.focus(); }
        if (onRow && e.key === "Enter" && box(onRow)) { e.preventDefault(); return box(onRow).focus(); }
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k !== "j" && k !== "k") return;
        const rows = L.$$("[data-cmt]", root).filter((el) => L.$("[data-rb]", el));
        if (!rows.length) return;
        const i = rows.findIndex((el) => el.dataset.cmt === s.comments.active);
        const n = rows[i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (k === "j" ? 1 : -1)))];
        e.preventDefault();
        setActive(n.dataset.cmt);
        n.focus({ preventScroll: true });
        n.scrollIntoView({ block: "nearest" });
      };
      document.addEventListener("keydown", onKey);
      L.onLeave(() => document.removeEventListener("keydown", onKey));
      startDrafts(s);
    },
  };
})();
