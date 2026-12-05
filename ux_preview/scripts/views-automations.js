/* Automations — Comment to DM (keyword → public reply + DM), Auto-reply and Reply style.
   All three are Pro. Free sees what each one does, locked, with one Upgrade to Pro. */
(function () {
  const L = window.L;
  const { esc, icon, btn } = L;
  const DM_MAX = L.LIMITS.privateMessageMax;
  const NAME_MAX = 40;
  const TITLE_MAX = 30;
  const MAX_REPLIES = 5;

  // ── Model ─────────────────────────────────────────────────────────────────
  // automation = { id, name, keywords: ["PRICE"], posts: "ANY" | [postId…], replies: [text…] (empty = no public reply),
  //                dm, link: { title, url } | null, on, stats: { triggered, sent, clicks } }
  L.SEEDS.automations = (persona) => (persona === "maya" || persona === "reconnect" ? [
    { id: "a1", name: "Moon jar price", keywords: ["PRICE"], posts: ["p1"],
      replies: ["Thanks! 🤍 Please check your DMs", "Just sent you the link. Check your DMs!"],
      dm: "Hi! Moon Jar No. 7 is $45 and ships in 3–5 days. Here's the link to order it:",
      link: { title: "Order the moon jar", url: "mayarivers.studio/shop" }, on: true, stats: { triggered: 86, sent: 81, clicks: 47 } },
    { id: "a2", name: "Wheel classes", keywords: ["CLASS"], posts: "ANY",
      replies: ["Sent you the class link. Check your DMs!"],
      dm: "Hi! Wheel classes run on Saturday mornings in Portland. Book your spot here:",
      link: { title: "Book a class", url: "mayarivers.studio/classes" }, on: false, stats: { triggered: 23, sent: 22, clicks: 9 } },
  ] : []);

  const WORD = "[\\p{L}\\p{N}_]";
  const reEsc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  /** Whole word, any case: PRICE matches "price?" and "Price!" but not "priceless". */
  const hasWord = (text, kw) => new RegExp(`(?<!${WORD})${reEsc(kw)}(?!${WORD})`, "iu").test(String(text || "").normalize("NFKC"));
  const igAcct = (s) => s.accounts.find((a) => a.provider === "INSTAGRAM");
  const igPosts = (s) => s.history.filter((p) => p.targets.some((t) => t.status === "PUBLISHED" && s.accounts.find((a) => a.id === t.account)?.provider === "INSTAGRAM"));
  const short = (t, n = 34) => (t.length > n ? t.slice(0, n).trim() + "…" : t);
  const postsLabel = (s, a) => {
    if (a.posts === "ANY") return "Any post";
    if (a.posts.length !== 1) return `${a.posts.length} posts`;
    const p = s.history.find((x) => x.id === a.posts[0]);
    return p ? `“${short(p.caption, 28)}”` : "1 post";
  };

  // Comments calls these when a comment arrives. An automation keyword match wins over Auto-reply.
  L.automations = {
    match(s, convo) {
      const ig = igAcct(s);
      if (s.user.plan !== "PRO" || !ig || ig.status !== "CONNECTED") return null;
      const last = [...convo.events].reverse().find((e) => e.type === "COMMENT");
      if (!last) return null;
      return (s.automations || []).find((a) => a.on && (a.posts === "ANY" || a.posts.includes(convo.post)) && a.keywords.some((k) => hasWord(last.text, k))) || null;
    },
    /** Answers the comment like the real automation would: one public reply (if set) and one DM per comment. */
    apply(s, convo) {
      const a = L.automations.match(s, convo);
      if (!a) return null;
      const canDM = convo.dm !== false;
      if (!a.replies.length && !canDM) return null; // nothing it could send: the comment stays waiting
      a.stats.triggered++;
      if (a.replies.length) convo.events.push({ id: L.eid(), type: "REPLY", by: "AUTOMATION", text: a.replies[a.stats.triggered % a.replies.length], age: "now" });
      if (canDM) {
        convo.events.push({ id: L.eid(), type: "DM_OUT", by: "AUTOMATION", text: a.dm, link: a.link ? { ...a.link } : null, age: "now" });
        a.stats.sent++;
      }
      convo.status = "DONE";
      convo.unread = false;
      return a;
    },
  };

  // ── Pieces ────────────────────────────────────────────────────────────────
  let styleDraft = null;
  const section = (id, title, body, aside = "", desc = "") => `<section id="${id}" class="lk-settings__section" aria-labelledby="${id}-title"><div class="lk-settings__sechead"><h2 class="lk-h3" id="${id}-title">${title}</h2>${aside}</div>${desc ? `<p class="lk-auto__desc">${desc}</p>` : ""}${body}</section>`;
  const row = (title, desc, control = "") => `<div class="lk-setrow"><div><div class="lk-setrow__title">${title}</div>${desc ? `<div class="lk-setrow__desc">${desc}</div>` : ""}</div>${control}</div>`;
  const chip = (k, i, attr) => `<span class="lk-tag-chip">${esc(k)}<button type="button" ${attr}="${i}" aria-label="Remove ${esc(k)}">${icon("xmark")}</button></span>`;
  const RULES = "One DM per comment, sent within 7 days of the comment. Needs Instagram connected.";
  const WINS = "When a comment matches an automation keyword, the automation answers it, not Auto-reply.";

  function igBanner(s) {
    const ig = igAcct(s);
    if (!ig) return L.alert({ tone: "accent", title: "Connect Instagram to use automations", description: "Automations answer comments on your Instagram posts.", action: btn({ label: "Connect Instagram", variant: "primary", size: "sm", action: "connect-ig" }) });
    if (ig.status !== "CONNECTED") return L.alert({ tone: "warning", title: "Instagram needs reconnecting", description: "Automations and Auto-reply are paused until you reconnect. Nothing is lost.", action: btn({ label: "Reconnect", variant: "primary", size: "sm", action: "reconnect" }) });
    return "";
  }
  const stat = (label, n) => `<span class="lk-autorow__stat"><b class="lk-num">${L.fmt(n)}</b> ${label}</span>`;
  const autoRowHTML = (s, a) => `<div class="lk-autorow" data-auto="${a.id}">
      <button type="button" class="lk-autorow__main" data-action="edit" aria-label="Edit ${esc(a.name)}">
        <span class="lk-autorow__name">${esc(a.name)}</span>
        <span class="lk-autorow__meta">${a.keywords.map((k) => `<span class="lk-kw">${esc(k)}</span>`).join("")}<span>on ${esc(postsLabel(s, a))}</span></span>
        <span class="lk-autorow__stats">${stat("Triggered", a.stats.triggered)}${stat("DMs sent", a.stats.sent)}${stat("Clicks", a.stats.clicks)}</span>
      </button>
      ${L.switch({ checked: a.on, aria: a.name, action: "toggle" })}
    </div>`;

  function commentToDmHTML(s) {
    const list = s.automations || [];
    const body = list.length
      ? `<div class="card lk-card lk-card--flush" data-autos>${list.map((a) => autoRowHTML(s, a)).join("")}</div>`
      : `<div class="card lk-card lk-auto__empty"><p class="lk-small lk-muted" style="margin:0">No automations yet. Create one, then ask people in your caption to comment the keyword.</p></div>`;
    return section("comment-to-dm", "Comment to DM", `${igBanner(s)}${body}<p class="lk-auto__note">${RULES}</p>`,
      btn({ label: "New automation", icon: "plus", variant: "primary", size: "sm", action: "new" }),
      "Someone comments a keyword on your post: Linkee replies to the comment and sends them a DM with your link.");
  }
  const meter = (label, used, max) => `<div class="lk-meter"><div class="lk-row lk-row--between lk-small"><span>${label}</span><span class="lk-num lk-muted">${used} / ${max}</span></div><div class="lk-meter__track" role="progressbar" aria-label="${label}" aria-valuenow="${used}" aria-valuemin="0" aria-valuemax="${max}"><div class="lk-meter__fill" style="width:${Math.min(100, (used / max) * 100)}%"></div></div></div>`;
  function autoReplyHTML(s) {
    const ig = igAcct(s);
    const p = L.PLANS.PRO;
    return section("auto-reply", "Auto-reply", `<div class="card lk-card lk-card--flush">
        ${row("Auto-reply", s.ai.autoReply ? "On. Linkee replies to simple comments in your Reply style." : "Off. Nothing is posted unless you press Post.", L.switch({ id: "auto", checked: s.ai.autoReply, aria: "Auto-reply", action: "auto", disabled: !ig || ig.status !== "CONNECTED" }))}
        <div class="lk-setrow" style="display:block"><div class="lk-usage">${meter("AI drafts today", s.ai.usage.suggestions, p.suggestionsPerDay)}${meter("Auto-replies today", s.ai.usage.autoReplies, p.autoRepliesPerDay)}</div></div>
      </div><p class="lk-auto__note">${WINS}</p>`);
  }
  const skipChips = (d) => (d.skipWords.length ? `<div class="lk-chiprow" data-skip-chips>${d.skipWords.map((w, i) => chip(w, i, "data-untag")).join("")}</div>` : `<div class="lk-chiprow" data-skip-chips hidden></div>`);
  function replyStyleHTML() {
    const a = styleDraft;
    return section("reply-style", "Reply style", `<form class="card lk-card lk-auto__form" data-style-form novalidate>
        <div class="lk-auto__field"><span class="lk-auto__label" id="tone-label">Tone</span>${L.seg("tone", L.TONES, a.tone, { label: "Tone", full: true })}<p class="lk-auto__hint" data-tone-desc>${L.TONES.find((t) => t.id === a.tone).description}</p></div>
        ${L.boxField({ id: "ai-lang", label: "Language", value: a.language, options: L.LANGUAGES })}
        ${L.boxField({ id: "ai-brand", label: "About you", value: a.brandContext, multiline: true, rows: 4, max: L.LIMITS.brandMax, description: "Facts your replies can use.", placeholder: "What you make, when drops happen, how shipping and bookings work…" })}
        <div class="lk-auto__field">${L.boxField({ id: "ai-skip", label: "Words to skip", description: "Auto-reply leaves comments with these words for you.", placeholder: a.skipWords.length ? "Add another…" : "Type a word and press Enter", attrs: { autocomplete: "off" } })}${skipChips(a)}</div>
        <div class="lk-row" style="justify-content:flex-end">${btn({ label: "Save", variant: "primary", size: "sm", type: "submit", disabled: true, attrs: { "data-style-save": "" } })}</div>
      </form>`, "", "Used by AI drafts and Auto-reply.");
  }
  // Free: the same three sections, described and locked, with one way forward.
  function lockedHTML() {
    const item = (id, title, text) => `<div class="lk-auto__lockrow" id="${id}">${icon("lock")}<div><h2 class="lk-h3">${title}</h2><p class="lk-small lk-muted" style="margin:2px 0 0">${text}</p></div></div>`;
    return `<div class="card lk-card lk-auto__locked">
        <div class="lk-auto__lockhead"><span class="lk-empty__icon lk-empty__icon--accent">${icon("thunderbolt", "lk-icon--lg")}</span><div><p class="lk-h2" style="margin:0">Answer comments while you're busy</p><p class="lk-small lk-muted" style="margin:4px 0 0">Automations are part of Pro.</p></div></div>
        ${item("comment-to-dm", "Comment to DM", "Someone comments a keyword like PRICE: Linkee replies to the comment and sends them a DM with your link.")}
        ${item("auto-reply", "Auto-reply", `Linkee replies to simple comments for you, up to ${L.PLANS.PRO.autoRepliesPerDay} a day.`)}
        ${item("reply-style", "Reply style", "Your tone, language and facts about you, used by AI drafts and Auto-reply.")}
        <div>${btn({ label: "Upgrade to Pro", icon: "sparkles", variant: "primary", action: "upgrade" })}</div>
      </div>`;
  }

  // ── Automation editor (sheet) ─────────────────────────────────────────────
  function openEditor(s, existing) {
    const posts = igPosts(s);
    const sample = { name: "Spring drop link", keywords: ["DROP"], posts: posts.some((p) => p.id === "p2") ? ["p2"] : "ANY", replies: ["Sent! 💌 Check your DMs", "The link is in your DMs!"], dm: "Hi! The spring collection drops Friday at 10am PT. Here's the link to shop it:", link: { title: "Shop the drop", url: "mayarivers.studio/shop" } };
    const blank = { name: "", keywords: [], posts: "ANY", replies: [], dm: "", link: null };
    const src = L.clone(existing || (L.prefill !== false ? sample : blank));
    const d = { name: src.name, keywords: src.keywords, posts: src.posts, replyOn: !existing || src.replies.length > 0, replies: src.replies.length ? src.replies : [""], dm: src.dm, link: src.link || { title: "", url: "" } };
    let kwText = "";
    let postsErr = "";
    let picked = d.posts === "ANY" ? [] : [...d.posts]; // remembered while switching Any post ↔ Specific posts

    const kwHint = "Any case, whole word: PRICE also matches “price?” but not “priceless”.";
    const formHTML = () => `
      ${L.boxField({ id: "au-name", label: "Name", value: d.name, placeholder: "Moon jar price", max: NAME_MAX, attrs: { autocomplete: "off" } })}
      <div class="lk-auto__field">${L.boxField({ id: "au-kw", label: "Keywords", value: kwText, description: kwHint, placeholder: d.keywords.length ? "Add another…" : "Type a word and press Enter", attrs: { autocomplete: "off", spellcheck: "false", autocapitalize: "characters" } })}
        <div class="lk-chiprow" data-kw-chips ${d.keywords.length ? "" : "hidden"}>${d.keywords.map((k, i) => chip(k, i, "data-unkw")).join("")}</div></div>
      <div class="lk-auto__field" role="group" aria-labelledby="au-posts-label"><span class="lk-auto__label" id="au-posts-label">Posts</span>
        ${L.seg("au-posts", [{ id: "ANY", label: "Any post" }, { id: "SOME", label: "Specific posts" }], d.posts === "ANY" ? "ANY" : "SOME", { label: "Posts", full: true, size: "sm" })}
        ${d.posts === "ANY" ? `<p class="lk-auto__hint">Every Instagram post, including new ones.</p>`
          : posts.length ? `<div class="lk-autoed__posts" role="group" aria-label="Choose posts">${posts.map((p) => `<button type="button" class="lk-autopost" data-au-post="${p.id}" aria-pressed="${d.posts.includes(p.id)}"><img src="${L.art(p.art)}" alt=""><span>${esc(short(p.caption, 40))}</span>${icon("circle-check-fill", "lk-autopost__tick")}</button>`).join("")}</div>`
          : `<p class="lk-auto__hint">No Instagram posts yet. Choose Any post, or publish one first.</p>`}
        ${postsErr ? `<p class="field-error" data-visible="true" role="alert">${icon("circle-exclamation")}${esc(postsErr)}</p>` : ""}</div>
      <div class="lk-auto__field" role="group" aria-labelledby="au-reply-label">
        <div class="lk-row lk-row--between"><span class="lk-auto__label" id="au-reply-label">Public reply <span class="lk-muted">(optional)</span></span>${L.switch({ id: "au-reply-on", checked: d.replyOn, aria: "Reply to the comment publicly", size: "sm" })}</div>
        ${d.replyOn ? `${d.replies.map((r, i) => `<div class="lk-autoed__variant">${L.boxField({ id: `au-reply-${i}`, label: d.replies.length > 1 ? `Reply ${i + 1}` : "Reply", value: r, placeholder: "Thanks! Please check your DMs" })}${d.replies.length > 1 ? btn({ label: `Remove reply ${i + 1}`, iconOnly: true, icon: "xmark", variant: "ghost", size: "sm", attrs: { "data-au-unreply": i } }) : ""}</div>`).join("")}
          <div class="lk-row lk-row--between lk-row--wrap"><p class="lk-auto__hint" style="margin:0">${d.replies.length > 1 ? "Linkee picks one at random, so your replies don't all look the same." : "Add a few versions so your replies don't all look the same."}</p>${d.replies.length < MAX_REPLIES ? btn({ label: "Add another reply", icon: "plus", variant: "ghost", size: "sm", attrs: { "data-au-addreply": "" } }) : ""}</div>`
          : `<p class="lk-auto__hint">Off. Only the DM is sent.</p>`}
      </div>
      <div class="lk-auto__field" role="group" aria-labelledby="au-dm-label"><span class="lk-auto__label" id="au-dm-label">DM</span>
        ${L.boxField({ id: "au-dm", label: "Message", value: d.dm, multiline: true, max: DM_MAX, placeholder: "Hi! Here's the link you asked for:" })}
        <div class="lk-autoed__pair">${L.boxField({ id: "au-link-title", label: "Link title", value: d.link.title, placeholder: "Shop now", max: TITLE_MAX, attrs: { autocomplete: "off" } })}${L.boxField({ id: "au-link-url", label: "URL", value: d.link.url, placeholder: "yoursite.com/shop", attrs: { inputmode: "url", autocapitalize: "none", spellcheck: "false", autocomplete: "off" } })}</div>
        <p class="lk-auto__hint">Optional. The link shows as a button under your message.</p>
      </div>
      <p class="lk-auto__note">${RULES}</p>
      ${existing ? btn({ label: "Delete automation", icon: "trash-bin", variant: "ghost", size: "sm", cls: "lk-danger-text lk-autoed__delete", attrs: { "data-au-delete": "" } }) : ""}`;

    const previewHTML = () => {
      const ig = igAcct(s);
      const handle = ig ? ig.handle : s.user.slug || "you";
      const kw = d.keywords[0] || "PRICE";
      const reply = d.replyOn ? (d.replies.find((r) => r.trim()) || "").trim() : "";
      const me = (size) => L.avatar(s.user.name || "You", { size, img: s.saved.avatar });
      const fol = (size) => L.avatar("follower", { size });
      const title = d.link.title.trim() || (d.link.url.trim() ? "Open link" : "");
      return `<div class="lk-igthread">
          <div class="lk-igc">${me(32)}<div class="lk-igc__body"><b>${esc(handle)}</b><p>Comment ${esc(kw)} to get the link in your DMs!</p></div></div>
          <div class="lk-igc">${fol(32)}<div class="lk-igc__body"><b>follower</b> <span class="lk-igc__time">Now</span><p>${esc(kw)}</p><span class="lk-igc__act">Reply</span></div>${icon("heart", "lk-igc__like")}</div>
          ${reply ? `<div class="lk-igc lk-igc--nested">${me(28)}<div class="lk-igc__body"><b>${esc(handle)}</b> <span class="lk-igc__time">Now</span><p>${esc(reply)}</p><span class="lk-igc__act">Reply</span></div>${icon("heart", "lk-igc__like")}</div>` : ""}
        </div>
        <div class="lk-igdm">
          <div class="lk-igdm__head">${fol(24)}<b>follower</b><span class="lk-muted">· DM from ${esc(handle)}</span></div>
          <div class="lk-igdm__bubble">${d.dm.trim() ? `<p>${esc(d.dm.trim())}</p>` : `<p class="lk-igdm__empty">Your message shows here</p>`}${title ? `<span class="lk-igdm__btn">${esc(title)}</span>` : ""}</div>
        </div>`;
    };

    L.modal({
      title: existing ? "Edit automation" : "New automation",
      cls: "lk-sheet lk-sheet--automation", closeButton: false, size: "lg",
      body: `<div class="lk-autoed"><div class="lk-autoed__form" data-au-form>${formHTML()}</div>
        <figure class="lk-autoed__preview"><figcaption class="lk-auto__label">Preview</figcaption><div data-au-preview aria-live="off">${previewHTML()}</div></figure></div>`,
      buttons: [{ label: "Cancel", cls: "lk-sheet__cancel" }, { label: "Save", variant: "primary", cls: "lk-sheet__done", onClick: (api) => save(api) }],
      onMount: (dialog) => {
        const form = L.$("[data-au-form]", dialog);
        const preview = () => { L.$("[data-au-preview]", dialog).innerHTML = previewHTML(); };
        // Structural changes (chips, reply versions, posts) redraw the form; typing only redraws the preview.
        const repaint = (focusSel) => { form.innerHTML = formHTML(); preview(); if (focusSel) L.$(focusSel, form)?.focus(); };
        const addKeyword = () => {
          const v = kwText.trim().replace(/^#/, "").toUpperCase();
          if (!v) return;
          if (!new RegExp(`^${WORD}+$`, "u").test(v)) return L.setFieldError(dialog, "au-kw", "One word per keyword, letters and numbers only");
          const other = (s.automations || []).find((a) => a.id !== existing?.id && a.keywords.includes(v));
          if (other) return L.setFieldError(dialog, "au-kw", `${v} is already used by “${other.name}”`);
          if (!d.keywords.includes(v)) d.keywords.push(v);
          kwText = "";
          repaint("#au-kw");
        };
        form.addEventListener("input", (e) => {
          const t = e.target;
          if (t.id === "au-name") d.name = t.value;
          else if (t.id === "au-kw") { kwText = t.value; L.setFieldError(dialog, "au-kw", null, kwHint); }
          else if (t.id === "au-dm") { d.dm = t.value; L.setFieldError(dialog, "au-dm", null, null); }
          else if (t.id === "au-link-title") d.link.title = t.value;
          else if (t.id === "au-link-url") { d.link.url = t.value; L.setFieldError(dialog, "au-link-url", null, null); }
          else if (t.id.startsWith("au-reply-")) { d.replies[Number(t.id.slice(9))] = t.value; L.setFieldError(dialog, t.id, null, null); }
          else return;
          preview();
        });
        form.addEventListener("keydown", (e) => {
          if (e.target.id !== "au-kw") return;
          if (e.key === "Enter" || e.key === "," || (e.key === " " && kwText.trim())) { e.preventDefault(); addKeyword(); }
          else if (e.key === "Backspace" && !e.target.value && d.keywords.length) { d.keywords.pop(); repaint("#au-kw"); }
        });
        L.wireSeg(form, (name, v) => {
          if (name !== "au-posts") return;
          if (d.posts !== "ANY") picked = d.posts;
          d.posts = v === "ANY" ? "ANY" : [...picked];
          postsErr = "";
          repaint(`[data-seg="au-posts"][data-value="${v}"]`);
        });
        form.addEventListener("click", (e) => {
          const t = e.target;
          const unkw = t.closest("[data-unkw]");
          if (unkw) { d.keywords.splice(Number(unkw.dataset.unkw), 1); return repaint("#au-kw"); }
          const post = t.closest("[data-au-post]");
          if (post) {
            const id = post.dataset.auPost;
            d.posts = d.posts.includes(id) ? d.posts.filter((x) => x !== id) : [...d.posts, id];
            postsErr = "";
            return repaint(`[data-au-post="${id}"]`);
          }
          if (t.closest("#au-reply-on")) { d.replyOn = !d.replyOn; return repaint("#au-reply-on"); }
          if (t.closest("[data-au-addreply]")) { d.replies.push(""); return repaint(`#au-reply-${d.replies.length - 1}`); }
          const un = t.closest("[data-au-unreply]");
          if (un) { d.replies.splice(Number(un.dataset.auUnreply), 1); return repaint("#au-reply-0"); }
          if (t.closest("[data-au-delete]")) return remove(existing);
        });
      },
    });

    function save(api) {
      const dialog = api.el;
      if (kwText.trim()) { const v = kwText.trim().replace(/^#/, "").toUpperCase(); if (new RegExp(`^${WORD}+$`, "u").test(v) && !d.keywords.includes(v)) d.keywords.push(v); kwText = ""; }
      const errors = [];
      postsErr = "";
      const kwTaken = d.keywords.map((k) => [k, (s.automations || []).find((a) => a.id !== existing?.id && a.keywords.includes(k))]).find(([, a]) => a);
      if (!d.keywords.length) errors.push(["au-kw", "Add at least one keyword"]);
      else if (kwTaken) errors.push(["au-kw", `${kwTaken[0]} is already used by “${kwTaken[1].name}”`]);
      if (d.posts !== "ANY" && !d.posts.length) postsErr = "Choose at least one post, or Any post";
      const replies = d.replyOn ? d.replies.map((r) => r.trim()).filter(Boolean) : [];
      if (d.replyOn && !replies.length) errors.push(["au-reply-0", "Write a reply, or turn the public reply off"]);
      if (!d.dm.trim()) errors.push(["au-dm", "Write the DM"]);
      else if (d.dm.length > DM_MAX) errors.push(["au-dm", `Keep the DM under ${L.fmt(DM_MAX)} characters`]);
      let link = null;
      if (d.link.url.trim()) {
        const n = L.normalizeUrl(d.link.url);
        if (n.error) errors.push(["au-link-url", n.error]);
        else link = { title: d.link.title.trim() || L.titleFromUrl(n.url), url: n.url };
      } else if (d.link.title.trim()) errors.push(["au-link-url", "Add a URL for this link, or clear the title"]);
      if (errors.length || postsErr) {
        const form = L.$("[data-au-form]", dialog);
        form.innerHTML = formHTML();
        errors.forEach(([id, msg]) => L.setFieldError(dialog, id, msg));
        const first = errors[0] ? L.$(`#${errors[0][0]}`, dialog) : L.$('[data-seg="au-posts"][data-value="SOME"]', dialog);
        first?.focus();
        return true; // keep the sheet open
      }
      const data = { name: d.name.trim() || `${d.keywords[0]} keyword`, keywords: [...d.keywords], posts: d.posts === "ANY" ? "ANY" : [...d.posts], replies, dm: d.dm.trim(), link };
      if (existing) Object.assign(existing, data);
      else (s.automations = s.automations || []).unshift({ id: "a" + L.uid(), ...data, on: true, stats: { triggered: 0, sent: 0, clicks: 0 } });
      L.render();
      L.toast(existing ? "Automation saved" : "Automation is on", { tone: "success", description: `New comments with ${data.keywords.join(", ")} get a DM${replies.length ? " and a reply" : ""}.` });
    }
    function remove(a) {
      const i = s.automations.indexOf(a);
      if (i < 0) return;
      s.automations.splice(i, 1);
      L.closeModal();
      L.render();
      L.toast(`“${a.name}” deleted`, { action: { label: "Undo", onClick: () => { s.automations.splice(i, 0, a); L.render(); } } });
    }
  }

  // ── View ──────────────────────────────────────────────────────────────────
  const styleOf = (ai) => ({ tone: ai.tone, language: ai.language, brandContext: ai.brandContext, skipWords: [...ai.skipWords] });
  L.views.automations = {
    title: "Automations — Linkee",
    enter(s) { styleDraft = styleOf(s.ai); },
    render(s) {
      if (!styleDraft) this.enter(s);
      const pro = s.user.plan === "PRO";
      return `<div class="lk-settings lk-auto"><h1 class="lk-vh">Automations</h1>
        <p class="lk-auto__lede">Let Linkee answer Instagram comments for you: a DM when someone comments a keyword, and replies to simple comments.</p>
        ${pro ? commentToDmHTML(s) + autoReplyHTML(s) + replyStyleHTML() : lockedHTML()}</div>`;
    },
    mount(root, s, q) {
      const $ = (sel) => L.$(sel, root);
      if (q.get("section")) setTimeout(() => L.$("#" + q.get("section"), root)?.scrollIntoView({ block: "start" }), 30);

      // Reply style form: Save turns on only when something changed.
      const dirty = () => { const b = $("[data-style-save]"); if (b) b.disabled = JSON.stringify(styleDraft) === JSON.stringify(styleOf(s.ai)); };
      const paintSkip = () => {
        const box = $("[data-skip-chips]");
        box.innerHTML = styleDraft.skipWords.map((w, i) => chip(w, i, "data-untag")).join("");
        box.hidden = !styleDraft.skipWords.length;
        $("#ai-skip").placeholder = styleDraft.skipWords.length ? "Add another…" : "Type a word and press Enter";
        dirty();
      };
      root.addEventListener("input", (e) => {
        if (e.target.id === "ai-brand") { styleDraft.brandContext = e.target.value; dirty(); }
      });
      root.addEventListener("change", (e) => { if (e.target.id === "ai-lang") { styleDraft.language = e.target.value; dirty(); } });
      root.addEventListener("keydown", (e) => {
        if (e.target.id !== "ai-skip") return;
        const v = e.target.value.trim().toLowerCase();
        if ((e.key === "Enter" || e.key === ",") && v) { e.preventDefault(); if (!styleDraft.skipWords.includes(v)) styleDraft.skipWords.push(v); e.target.value = ""; paintSkip(); }
        else if (e.key === "Enter") e.preventDefault();
        if (e.key === "Backspace" && !e.target.value && styleDraft.skipWords.length) { styleDraft.skipWords.pop(); paintSkip(); }
      });
      $("[data-style-form]")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (styleDraft.brandContext.length > L.LIMITS.brandMax) { L.setFieldError(root, "ai-brand", `Keep this under ${L.LIMITS.brandMax} characters`); return $("#ai-brand").focus(); }
        await L.pending(e.submitter, "Saving…", () => L.sleep(500));
        Object.assign(s.ai, styleOf(styleDraft));
        dirty();
        L.toast("Reply style saved", { description: "New AI drafts and Auto-replies use it.", tone: "success" });
      });
      L.wireSeg(root, (name, v) => {
        if (name !== "tone") return;
        styleDraft.tone = v;
        $("[data-tone-desc]").textContent = L.TONES.find((t) => t.id === v).description;
        dirty();
      });

      root.addEventListener("click", (e) => {
        const untag = e.target.closest("[data-untag]");
        if (untag) { styleDraft.skipWords.splice(Number(untag.dataset.untag), 1); paintSkip(); return $("#ai-skip").focus(); }
        const a = e.target.closest("[data-action]");
        if (!a) return;
        const rowEl = a.closest("[data-auto]");
        const auto = rowEl && s.automations.find((x) => x.id === rowEl.dataset.auto);
        switch (a.dataset.action) {
          case "upgrade": return L.upgradeModal("Automations");
          case "connect-ig": return L.connectFlow("INSTAGRAM");
          case "reconnect": return L.connectFlow("INSTAGRAM", { reconnect: true });
          case "new": return openEditor(s, null);
          case "edit": return openEditor(s, auto);
          case "toggle": {
            auto.on = !auto.on;
            L.setSwitch(a, auto.on);
            return L.toast(auto.on ? `“${auto.name}” is on` : `“${auto.name}” is off`, { description: auto.on ? `New comments with ${auto.keywords.join(", ")} get a DM.` : "Comments with its keywords wait for you in Comments.", duration: 2600 });
          }
          case "auto": {
            if (a.getAttribute("aria-disabled") === "true") return L.toast(igAcct(s) ? "Reconnect Instagram first" : "Connect Instagram first", { tone: "warning" });
            if (s.ai.autoReply) { s.ai.autoReply = false; L.render(); return L.toast("Auto-reply is off", { description: "Nothing is posted unless you press Post." }); }
            return L.modal({
              title: "Turn on Auto-reply?",
              icon: "thunderbolt",
              description: "Linkee will reply to new comments for you, in your Reply style, using what you wrote in About you.",
              body: `<div class="lk-small" style="font-weight:500;margin-top:4px">It always leaves these for you:</div>
                <ul class="lk-checklist lk-small">${["Comments older than 24 hours, and replies inside threads", "Comments with links, 3 or more @mentions, or only emoji", "Comments with your words to skip", "Anything the AI isn't sure how to answer"].map((t) => `<li>${icon("check")}<span>${t}</span></li>`).join("")}</ul>
                <p class="lk-small lk-muted" style="margin:14px 0 0">Up to ${L.PLANS.PRO.autoRepliesPerDay} replies a day. ${WINS} Every Auto-reply is labeled in Comments, and you can turn this off anytime.</p>`,
              buttons: [{ label: "Cancel" }, { label: "Turn on", variant: "primary", onClick: () => { s.ai.autoReply = true; L.render(); L.toast("Auto-reply is on", { tone: "success", description: "Each one shows in Comments, labeled Auto-reply." }); } }],
            });
          }
        }
      });
    },
  };
})();
