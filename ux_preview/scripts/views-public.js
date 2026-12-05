/* Public views: landing, legal pages, sign up, log in, onboarding (welcome), public page, unclaimed page. */
(function () {
  const L = window.L;
  const { esc, icon, btn } = L;
  L.views = L.views || {};

  // ── Landing ───────────────────────────────────────────────────────────────
  // One promise, one button, and real pages made with Linkee. The FAQ answers the rest.
  const DEMOS = () => [
    {
      slug: "maya.makes",
      page: {
        displayName: "Maya Rivers", bio: "Ceramics, slow mornings & studio notes. New pieces every first Friday.", avatar: L.AVATAR_MAYA,
        theme: L.lookTheme("sand"),
        socials: [{ platform: "instagram", url: "x" }, { platform: "tiktok", url: "x" }, { platform: "youtube", url: "x" }],
        links: [["Shop the spring collection"], ["Studio notes — monthly newsletter"], ["Watch: throwing a moon jar"], ["Book a wheel class in Portland"]],
      },
    },
    {
      slug: "socalfoodie",
      page: {
        displayName: "SoCal Foodie", bio: "Honest food reviews · IE / SGV / OC. 159K views in 30 days.", avatar: L.portrait("SoCal Foodie"),
        theme: L.lookTheme("pop"),
        socials: [{ platform: "tiktok", url: "x" }, { platform: "instagram", url: "x" }, { platform: "youtube", url: "x" }],
        links: [["Collabs: DM or email"], ["118K views on a collab video"], ["Package 1 · Review reel · $150"], ["Package 2 · Food showcase reel · $100"], ["Package 3 · Photos + review · $50"]],
      },
    },
    {
      slug: "kai.after.dark",
      page: {
        displayName: "Kai Okafor", bio: "House & disco. Friday residency at Lowlight.", avatar: L.portrait("Kai Okafor"),
        theme: L.lookTheme("midnight"),
        socials: [{ platform: "instagram", url: "x" }, { platform: "youtube", url: "x" }],
        links: [["New mix: Lowlight Sessions 07"], ["Tickets — Friday at Lowlight"], ["Booking inquiries"]],
      },
    },
  ].map((d) => ({ ...d, page: { ...d.page, links: d.page.links.map(([title], i) => ({ id: `${d.slug}-${i}`, title, visible: true })) } }));

  const CONTACT = "hello@linkee.bio";
  const FAQ = [
    ["get", "How do I get my page?", `<a href="#/signup">Sign up</a> with Google, Instagram or your email, pick a username and a template, and your page is live. Or message us on <a href="https://instagram.com/linkee.bio" target="_blank" rel="noopener">Instagram</a> and we'll help you set it up.`],
    ["who", "Who is Linkee.bio for?", "Creators and small businesses who sell, book or share from Instagram. Your page, Comments and Analytics are free. Pro ($12/month) adds AI drafts for your Instagram comments, Auto-reply, Automations (Comment to DM) and New post to Instagram and Facebook at once."],
    ["edit", "Can I change my page after it's published?", "Anytime. Tap anything on My Page to change it, then press Publish — your link never changes."],
    ["delete", "How do I delete my data?", `Disconnect Instagram or Facebook in Settings → Connections to remove their posts and comments from Linkee right away. To delete your whole account, email <a href="mailto:${CONTACT}">${CONTACT}</a> from your account email — everything is gone within 30 days. <a href="#/data-deletion">Full details</a>.`],
  ];
  const FOOT_LINKS = [["Contact", `mailto:${CONTACT}`], ["Terms", "#/terms"], ["Privacy", "#/privacy"], ["Delete your data", "#/data-deletion"], ["Instagram", "https://instagram.com/linkee.bio"]];

  L.mktNav = (s) => `<header class="lk-mkt-nav" data-mkt-nav><div class="lk-mkt-nav__inner">
    <a class="lk-logo" href="#/" aria-label="Linkee home"><span class="lk-logo__mark">L</span>Linkee.bio</a>
    ${s.signedIn ? L.linkBtn("#/app/page", { label: "My Page", variant: "primary", size: "sm", cls: "lk-mkt-nav__cta" }) : L.linkBtn("#/login", { label: "Log in", variant: "primary", size: "sm", cls: "lk-mkt-nav__cta" })}
  </div></header>`;
  L.mktFooter = () => `<footer class="lk-footer"><div class="lk-footer__inner">
    <a class="lk-logo" href="#/"><span class="lk-logo__mark">L</span>Linkee.bio</a>
    <nav class="lk-footer__links" aria-label="Footer">${FOOT_LINKS.map(([t, h]) => `<a href="${h}"${h.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`).join("")}</nav>
    <span>© 2026 Linkee.bio</span>
  </div></footer>`;

  // Phone position in the hero stage relative to the current example: centre, right, left.
  const stagePos = (k, cur, n) => { const d = (k - cur + n) % n; return d === 0 ? "center" : d === 1 ? "right" : "left"; };

  L.views.landing = {
    title: "Linkee.bio — one link. All of you.",
    render(s) {
      const demos = DEMOS();
      return `<div class="lk-view lk-mktpage">
      ${L.mktNav(s)}
      <main id="main" class="lk-mkt">
        <section class="lk-hero">
          <div class="lk-hero__copy">
            <h1 class="lk-hero__title">One link.<br>All of you.</h1>
            ${L.linkBtn(s.signedIn ? "#/app/page" : "#/signup", { label: "Go to your page", variant: "primary", size: "lg", iconRight: "arrow-right", cls: "lk-hero__cta" })}
          </div>
          <div class="lk-stage" data-stage aria-roledescription="carousel" aria-label="Pages made with Linkee">
            <div class="lk-stage__url" aria-live="polite"><i aria-hidden="true"></i>linkee.bio/<b data-stage-url>${demos[0].slug}</b><span class="lk-stage__caret" aria-hidden="true"></span></div>
            <div class="lk-stage__phones">${demos.map((d, i) => `<div class="lk-stage__phone" data-pos="${stagePos(i, 0, demos.length)}" data-stage-phone="${i}">
              ${L.phone(L.bioHTML(d.page, { mode: "preview", badgeHref: `#/signup?ref=${encodeURIComponent(d.slug)}` }), "lk-phone--sm")}
              <button type="button" class="lk-stage__pick" data-demo="${i}" aria-label="Show linkee.bio/${d.slug}" tabindex="-1"></button>
            </div>`).join("")}</div>
            <div class="lk-stage__dots" role="tablist" aria-label="Choose an example">${demos.map((d, i) => `<button type="button" role="tab" class="lk-stage__dot" data-demo="${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" aria-label="linkee.bio/${d.slug}"></button>`).join("")}</div>
          </div>
        </section>
        <section class="lk-faq" aria-labelledby="faq-title">
          <h2 class="lk-faq__title" id="faq-title">Questions, answered.</h2>
          ${FAQ.map(([id, q, a], i) => `<details class="lk-faq__item" data-faq="${id}"${i === 0 ? " open" : ""}><summary>${q}<span class="lk-faq__icon" aria-hidden="true">${icon("plus")}</span></summary><p>${a}</p></details>`).join("")}
        </section>
      </main>
      ${L.mktFooter()}
      </div>`;
    },
    mount(root) {
      const nav = L.$("[data-mkt-nav]", root);
      const onScroll = () => (nav.dataset.scrolled = scrollY > 8);
      addEventListener("scroll", onScroll, { passive: true });
      L.onLeave(() => removeEventListener("scroll", onScroll));

      // Example pages: the centre one is "live". Drag the pages left/right with the mouse (or swipe,
      // or scroll sideways on a trackpad), tap a side page, a dot, or use ←/→.
      const stage = L.$("[data-stage]", root);
      const demos = DEMOS();
      const urlEl = L.$("[data-stage-url]", stage);
      const phones = L.$$("[data-stage-phone]", stage), dots = L.$$(".lk-stage__dot", stage);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let cur = 0, typing = 0, timer = 0, paused = false;
      const typeSlug = (slug) => {
        clearInterval(typing);
        if (still) return void (urlEl.textContent = slug);
        let n = 0;
        urlEl.textContent = "";
        typing = setInterval(() => { urlEl.textContent = slug.slice(0, ++n); if (n >= slug.length) clearInterval(typing); }, 55);
      };
      const show = (i) => {
        cur = (i + demos.length) % demos.length;
        phones.forEach((p, k) => { p.dataset.pos = stagePos(k, cur, demos.length); p.inert = k !== cur; });
        dots.forEach((d, k) => { d.setAttribute("aria-selected", String(k === cur)); d.tabIndex = k === cur ? 0 : -1; });
        typeSlug(demos[cur].slug);
      };
      const tick = () => { clearInterval(timer); if (!still) timer = setInterval(() => { if (!paused && !document.hidden) show(cur + 1); }, 4500); };
      stage.addEventListener("click", (e) => {
        // Inside the live example, links and icons stay put (it's a demo); "Get yours like …" signs up.
        if (e.target.closest("[data-bio-link], [data-bio-social]")) return void e.preventDefault();
        if (dragged) return void (dragged = false); // the end of a drag isn't a tap
        const b = e.target.closest("[data-demo]");
        if (!b) return;
        show(+b.dataset.demo);
        tick();
      });
      // ←/→ anywhere in the showcase (the dots keep roving focus).
      stage.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        show(cur + (e.key === "ArrowRight" ? 1 : -1));
        tick();
        if (e.target.closest(".lk-stage__dot")) dots[cur].focus();
      });
      // Drag with the mouse or swipe with a finger: past 40px the next page comes forward.
      let x0 = null, dragged = false;
      const area = L.$(".lk-stage__phones", stage);
      area.addEventListener("pointerdown", (e) => { if (e.button === 0) { x0 = e.clientX; dragged = false; } });
      addEventListener("pointermove", onMove);
      addEventListener("pointerup", onUp);
      function onMove(e) {
        if (x0 == null) return;
        const dx = e.clientX - x0;
        if (Math.abs(dx) < 40) return;
        x0 = null;
        dragged = true;
        show(cur + (dx < 0 ? 1 : -1));
        tick();
      }
      function onUp() { x0 = null; }
      // Two-finger sideways scroll on a trackpad.
      let wheelLock = 0;
      area.addEventListener("wheel", (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
        e.preventDefault();
        if (Date.now() < wheelLock) return;
        wheelLock = Date.now() + 600;
        show(cur + (e.deltaX > 0 ? 1 : -1));
        tick();
      }, { passive: false });
      L.onLeave(() => { removeEventListener("pointermove", onMove); removeEventListener("pointerup", onUp); });
      stage.addEventListener("pointerenter", () => (paused = true));
      stage.addEventListener("pointerleave", () => (paused = false));
      stage.addEventListener("focusin", () => (paused = true));
      stage.addEventListener("focusout", () => (paused = false));
      show(0);
      tick();
      L.onLeave(() => { clearInterval(timer); clearInterval(typing); });
    },
  };

  // ── Terms, Privacy, Data deletion (short, plain pages linked from the footer) ──
  const LEGAL = {
    terms: ["Terms", [
      ["Your page", "You own what you put on your page. Don't use Linkee for anything illegal, deceptive or harmful; we may remove pages that do."],
      ["Your connections", "When you connect Instagram or Facebook, Linkee acts only on what you ask: reading comments on your posts, posting the replies and DMs you send, running the automations you turn on and publishing the posts you create."],
      ["Plans", "Free stays free. Pro is billed monthly and you can cancel anytime; it runs until the end of the period you paid for."],
      ["Referrals", "You earn 20% of every payment from people you refer, for up to 24 months. Free sign-ups earn nothing."],
    ]],
    privacy: ["Privacy", [
      ["What we collect", "Your name, email and page content. If you sign up with Google: your name and email. If you sign up with or connect Instagram: your @handle, profile photo and bio, your recent posts and the comments on them. If you connect Facebook: the Pages you choose and their posts."],
      ["How we use it", "To show your page, count Views and Clicks for Analytics, and let you read and answer comments. AI drafts are written from the comment and your post — nothing is posted without you, unless you turn on Auto-reply or an automation."],
      ["What we don't do", "We don't sell your data or show ads. Tokens for your connections are encrypted."],
    ]],
    "data-deletion": ["Delete your data", [
      ["Connections", "Settings → Connections → Disconnect removes that account's posts and comments from Linkee right away and revokes our access."],
      ["Your whole account", `Email <a href="mailto:${CONTACT}">${CONTACT}</a> from your account email. We delete your page, links, comments and connections within 30 days and confirm by email.`],
      ["From Instagram or Facebook", "Removing Linkee under Settings → Apps and websites on Instagram or Facebook sends us a deletion request; we handle it the same way."],
    ]],
  };
  L.views.legal = {
    render(s, q, doc) {
      const [title, parts] = LEGAL[doc];
      document.title = `${title} — Linkee.bio`;
      return `<div class="lk-view lk-mktpage">${L.mktNav(s)}
        <main id="main" class="lk-mkt lk-legal"><h1 class="lk-legal__title">${title}</h1>
          ${parts.map(([h, p]) => `<section><h2>${h}</h2><p>${p}</p></section>`).join("")}
          <p class="lk-muted lk-xs">Last updated December 1, 2026 · Questions? <a href="mailto:${CONTACT}">${CONTACT}</a></p>
        </main>${L.mktFooter()}</div>`;
    },
  };
  L.LEGAL_DOCS = Object.keys(LEGAL);

  // ── Auth ──────────────────────────────────────────────────────────────────
  // Sign up and Log in share one layout: Google and Instagram first (one tap each), then email.
  const authShell = (inner, foot) => `<div class="lk-view lk-auth">
    <div class="lk-auth__top"><a class="lk-logo" href="#/"><span class="lk-logo__mark">L</span>Linkee</a></div>
    <main id="main" class="lk-auth__body">${inner}</main>
    <div class="lk-auth__foot">${foot}</div></div>`;
  const providers = () => `<div class="lk-auth__providers" data-providers>
      <button type="button" class="button button--outline button--lg button--full-width lk-auth__provider" data-action="google">${L.googleG(18)}<span>Continue with Google</span></button>
      <button type="button" class="button button--outline button--lg button--full-width lk-auth__provider" data-action="instagram"><span class="lk-auth__ig lk-net-ig" aria-hidden="true">${icon("logo-instagram")}</span><span>Continue with Instagram</span></button>
    </div>
    <div class="lk-auth__or" role="separator"><span>or</span></div>`;
  const pwField = (id, autocomplete, withHint, value = "") => L.boxField({
    id, label: "Password", type: "password", value, autocomplete,
    description: withHint ? "At least 8 characters." : null,
    suffix: btn({ label: "Show password", iconOnly: true, icon: "eye", variant: "ghost", size: "sm", attrs: { "data-pw-toggle": id } }),
  });
  function wirePw(root) {
    L.$$("[data-pw-toggle]", root).forEach((b) => b.addEventListener("click", () => {
      const inp = L.$("#" + b.dataset.pwToggle, root);
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.innerHTML = icon(show ? "eye-slash" : "eye");
      b.setAttribute("aria-label", show ? "Hide password" : "Show password");
    }));
  }
  const MAYA_EMAIL = "maya@mayarivers.studio", MAYA_HANDLE = "maya.makes";

  /** First available username built from `raw` (an @handle, an email name or a name). */
  function suggestUsername(raw) {
    const base = String(raw || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9_.-]/g, "").replace(/^[._-]+|[._-]+$/g, "").slice(0, L.LIMITS.slugMax - 4);
    const stem = base.length >= 3 ? base : `${base || "my"}page`;
    for (const c of [stem, `${stem}.studio`, `${stem}.bio`, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${stem}${n}`)]) if (!L.checkSlug(c).error) return c;
    return `${stem}${Date.now() % 1000}`;
  }
  /** Who invited this visitor (`?ref=<username>`), as a display name. */
  function referrerName(s, ref) {
    if (!ref) return null;
    if (ref === s.user.slug && s.saved.displayName) return s.saved.displayName;
    const demo = DEMOS().find((d) => d.slug === ref);
    if (demo) return demo.page.displayName;
    if (ref === "maya") return "Maya Rivers";
    return ref;
  }
  const logInAsMaya = (provider) => {
    const keep = L.state.sim;
    L.state = L.makeState("maya");
    L.state.sim = keep;
    L.go("#/app/page");
    L.toast("Welcome back, Maya", { description: provider ? `You already have an account, so ${provider} logged you in. 3 new comments since your last visit.` : "3 new comments since your last visit.", tone: "default" });
  };
  /** A brand-new account; `via` = "email" | "google" | "instagram". Onboarding opens next. */
  function createAccount({ via, name = "", email = "", username, ref, ig }) {
    const keep = L.state.sim;
    const s = (L.state = L.makeState("new"));
    s.sim = keep;
    Object.assign(s.user, { name, email, slug: username || suggestUsername(ig?.handle || email.split("@")[0] || name.replace(/\s+/g, ".")) });
    if (ref) s.user.referredBy = ref;
    s.page.displayName = name;
    s.setup.via = via;
    if (ig) {
      Object.assign(s.page, { avatar: ig.avatar || null, bio: (ig.bio || "").slice(0, L.LIMITS.bioMax) });
      s.setup.igHandle = ig.handle;
      // Signing up with Instagram also connects that account: comments arrive in Comments right away.
      s.accounts.push({ id: "ig" + L.uid(), provider: "INSTAGRAM", name: ig.name || name, handle: ig.handle, status: "CONNECTED", connectedAt: "Connected just now" });
      L.seedComments(s);
      s.draft.destinations = s.accounts.map((a) => a.id);
    }
    s.saved = L.clone(s.page);
    s.signedIn = true;
    L.go("#/welcome");
  }
  /** Continue with Google / Instagram, from Sign up or Log in. An existing account logs in. */
  async function continueWith(kind, root, { ref } = {}) {
    const box = L.$("[data-providers]", root);
    const buttons = L.$$("[data-providers] button", root);
    if (kind === "google") {
      const r = await L.googleConsent();
      if (!r.ok) return L.toast("Google sign-in was cancelled. Nothing was created.", { tone: "default" });
      if (r.email.toLowerCase() === MAYA_EMAIL) return logInAsMaya("Google");
      return createAccount({ via: "google", name: r.name || "", email: r.email, ref });
    }
    const r = await L.consent("INSTAGRAM", { signIn: true });
    if (!r.ok) {
      if (r.reason === "personal")
        return L.toast("Couldn't continue with Instagram", { description: `${r.handle ? "@" + r.handle : "This Instagram account"} is a personal account. Use Google or email, or switch to a Professional account.`, tone: "danger", duration: 8000 });
      return L.toast("Instagram sign-in was cancelled. Nothing was created.", { tone: "default" });
    }
    if (r.handle === MAYA_HANDLE) return logInAsMaya("Instagram");
    // One short line says what's happening before onboarding opens.
    buttons.forEach((b) => (b.disabled = true));
    box.insertAdjacentHTML("afterend", `<p class="lk-auth__handoff" role="status" data-handoff>${icon("circle-check")}<span>Creating your account and connecting <b>@${esc(r.handle)}</b>…</span></p>`);
    await L.sleep(1100);
    createAccount({ via: "instagram", name: r.name || "", ig: r, ref });
  }
  function wireProviders(root, opts) {
    L.$("[data-providers]", root).addEventListener("click", (e) => {
      const b = e.target.closest("[data-action]");
      if (b && !b.disabled) continueWith(b.dataset.action, root, opts);
    });
  }

  L.views.signup = {
    title: "Sign up — Linkee",
    render(s, q) {
      const ref = q.get("ref"), who = referrerName(s, ref);
      return authShell(`<div class="lk-auth__card">
        <div><h1 class="lk-h1">Create your page</h1><p class="lk-sub">Free forever. Takes about a minute.</p>
          ${who ? `<p class="lk-auth__invite" data-invited>${icon("person-plus")}<span>Invited by <b>${esc(who)}</b></span></p>` : ""}</div>
        ${providers()}
        <form class="lk-auth__form" novalidate data-form>
          <div class="lk-stack">
            ${L.boxField({ id: "slug", label: "Username", value: q.get("u") || (L.prefill ? L.SAMPLES.signup.slug : ""), prefix: "linkee.bio/", placeholder: "yourname", autocomplete: "username", attrs: { autocapitalize: "none", spellcheck: "false" } })}
            ${L.boxField({ id: "name", label: "Name", value: L.prefill ? L.SAMPLES.signup.name : "", autocomplete: "name" })}
            ${L.boxField({ id: "email", label: "Email", type: "email", value: L.prefill ? L.SAMPLES.signup.email : "", autocomplete: "email" })}
            ${pwField("password", "new-password", true, L.prefill ? L.SAMPLES.signup.password : "")}
          </div>
          ${btn({ label: "Sign up", variant: "primary", size: "lg", full: true, type: "submit" })}
        </form>
        <p class="lk-xs lk-muted lk-auth__legal">By continuing you agree to the <a href="#/terms">Terms</a> and <a href="#/privacy">Privacy</a>.</p>
      </div>`, `Already have an account? <a href="#/login">Log in</a>`);
    },
    mount(root, s, q) {
      const ref = q.get("ref") || null;
      wirePw(root);
      wireProviders(root, { ref });
      const form = L.$("[data-form]", root);
      const slug = L.$("#slug", root), pw = L.$("#password", root);
      const checkSlug = () => {
        const r = L.checkSlug(slug.value);
        if (!slug.value) return L.setFieldError(root, "slug", null), r;
        L.setFieldError(root, "slug", r.error, r.ok ? `<span class="lk-ok">${icon("circle-check")}${esc(r.ok)}</span>` : null);
        if (r.suggest) L.$('[data-field="slug"] .field-error', root).insertAdjacentHTML("beforeend", ` · <button type="button" class="lk-textlink" data-suggest="${esc(r.suggest)}">Try ${esc(r.suggest)}</button>`);
        return r;
      };
      root.addEventListener("click", (e) => { const b = e.target.closest("[data-suggest]"); if (b) { slug.value = b.dataset.suggest; checkSlug(); slug.focus(); } });
      slug.addEventListener("input", () => { slug.value = slug.value.toLowerCase().replace(/\s/g, ""); checkSlug(); });
      pw.addEventListener("input", () => { if (pw.value.length >= 8) L.setFieldError(root, "password", null, "At least 8 characters."); });
      if (slug.value) checkSlug();
      setTimeout(() => L.$('[data-action="google"]', root).focus(), 50);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(form));
        const errs = {};
        const sr = L.checkSlug(v.slug || "");
        if (sr.error) errs.slug = sr.error;
        if (!v.name.trim()) errs.name = "Add your name";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errs.email = v.email ? "That email doesn't look right" : "Add your email";
        if ((v.password || "").length < 8) errs.password = "Use at least 8 characters";
        ["name", "email", "password"].forEach((k) => L.setFieldError(root, k, errs[k], k === "password" && !errs[k] ? "At least 8 characters." : null));
        checkSlug();
        const first = Object.keys(errs)[0];
        if (first) return L.$("#" + first, root).focus();
        const submit = L.$('[type="submit"]', form);
        await L.pending(submit, "Signing up…", () => L.sleep(900));
        if (v.email.toLowerCase() === MAYA_EMAIL) {
          L.setFieldError(root, "email", "An account with this email already exists.");
          L.$("#email", root).focus();
          L.toast("You already have an account", { description: "Log in instead — your page is waiting.", tone: "warning", action: { label: "Log in", onClick: () => L.go("#/login") } });
          return;
        }
        createAccount({ via: "email", name: v.name.trim(), email: v.email, username: v.slug.trim().toLowerCase(), ref });
      });
    },
  };

  L.views.login = {
    title: "Log in — Linkee",
    render() {
      return authShell(`<div class="lk-auth__card">
        <div><h1 class="lk-h1">Welcome back</h1><p class="lk-sub">Log in to edit your page and answer comments.</p></div>
        ${providers()}
        <form class="lk-auth__form" novalidate data-form>
          <div data-form-error></div>
          <div class="lk-stack">
            ${L.boxField({ id: "email", label: "Email", type: "email", value: L.SAMPLES.login.email, autocomplete: "email" })}
            ${pwField("password", "current-password", false, L.prefill ? L.SAMPLES.login.password : "")}
          </div>
          ${btn({ label: "Log in", variant: "primary", size: "lg", full: true, type: "submit" })}
        </form>
      </div>`, `New to Linkee? <a href="#/signup">Sign up</a>`);
    },
    mount(root) {
      wirePw(root);
      wireProviders(root);
      const form = L.$("[data-form]", root);
      setTimeout(() => L.$("#password", root).focus(), 50);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const v = Object.fromEntries(new FormData(form));
        const box = L.$("[data-form-error]", root);
        box.innerHTML = "";
        if (!v.email || !v.password) {
          L.setFieldError(root, "email", v.email ? null : "Add your email");
          L.setFieldError(root, "password", v.password ? null : "Add your password");
          return L.$(v.email ? "#password" : "#email", root).focus();
        }
        L.setFieldError(root, "email", null); L.setFieldError(root, "password", null);
        await L.pending(L.$('[type="submit"]', form), "Logging in…", () => L.sleep(700));
        if (v.password.toLowerCase() === "wrong") {
          box.innerHTML = L.alert({ tone: "danger", title: "That email and password don't match.", description: "Check for typos and try again." });
          L.$("#password", root).select();
          return;
        }
        logInAsMaya();
      });
    },
  };

  // ── Onboarding: Profile → Design ─────────────────────────────────────────
  // Two steps, one indicator ("Step 1 of 2"). Step 1 is the top of the page (photo, name, username,
  // bio) as label-left rows; step 2 picks a template and a font from real samples. The live phone on
  // the right is the page itself. "Create my page" (or Skip for now) lands on My Page, where the
  // welcome notice says what's next: add a first link, then put the link in the Instagram bio.
  let step = 1;
  L.views.welcome = {
    title: "Set up your page — Linkee",
    guard: "auth",
    enter(s) {
      step = 1;
      if (!s.user.slug) s.user.slug = suggestUsername(s.setup.igHandle || s.user.email.split("@")[0] || s.user.name.replace(/\s+/g, "."));
      if (L.prefill && !s.page.bio && s.setup.via !== "instagram") s.page.bio = L.SAMPLES.onboarding.bio;
    },
    render(s) {
      const p = s.page;
      const name = p.displayName.trim() || s.user.name || "Your name";
      const head = (title, sub) => `<div><span class="lk-eyebrow" data-step>Step ${step} of 2</span><h1 class="lk-h1 lk-onb__title">${title}</h1><p class="lk-sub">${sub}</p></div>`;
      const body = step === 1
        ? `${head("Your profile", "The top of your page. You can change it anytime.")}
          ${s.setup.via === "instagram" && s.setup.igHandle ? `<p class="lk-onb__from" data-from-ig>${L.netLogo("INSTAGRAM", 16)}<span>Filled in from Instagram <b>@${esc(s.setup.igHandle)}</b></span></p>` : ""}
          ${L.rowList([
            { label: "Photo", html: `<span class="lk-onb__photo"><span class="lk-onb__avatar" data-ob-avatar>${avatarInner(p)}</span><button type="button" class="lk-textlink" data-action="photo">${p.avatar ? "Change photo" : "Add photo"}</button></span>` },
            { label: "Name", id: "ob-name", html: L.rowInput({ id: "ob-name", value: p.displayName, placeholder: "Your name", max: L.LIMITS.nameMax, attrs: { maxlength: L.LIMITS.nameMax, autocomplete: "name" } }) },
            { label: "Username", id: "ob-slug", html: L.rowInput({ id: "ob-slug", value: s.user.slug, prefix: "linkee.bio/", placeholder: "yourname", attrs: { autocapitalize: "none", spellcheck: "false", autocomplete: "username" } }) },
            { label: "Bio", id: "ob-bio", html: L.rowInput({ id: "ob-bio", value: p.bio, placeholder: "A line about you", multiline: true, max: L.LIMITS.bioMax, attrs: { maxlength: L.LIMITS.bioMax } }) },
          ])}`
        : `${head("Design", "Pick a template and a font. You can change them anytime on My Page.")}
          <section class="lk-onb__group" aria-labelledby="ob-tpl"><h2 class="lk-onb__label" id="ob-tpl">Template</h2><div data-ob-templates>${L.look.templatesHTML(s, p, { name })}</div></section>
          <section class="lk-onb__group" aria-labelledby="ob-font"><h2 class="lk-onb__label" id="ob-font">Font</h2><div data-ob-fonts>${L.look.fontsHTML(p, { name })}</div></section>`;
      return `<div class="lk-view lk-onb"><main id="main" class="lk-onb__main">
        <div class="lk-onb__top"><a class="lk-logo" href="#/"><span class="lk-logo__mark">L</span>Linkee</a>${btn({ label: "Skip for now", variant: "ghost", size: "sm", action: "skip" })}</div>
        <form class="lk-onb__form" novalidate data-form data-step="${step}">${body}
          <div class="lk-onb__actions">${step > 1 ? btn({ label: "Back", variant: "ghost", action: "back", icon: "arrow-left" }) : ""}<span class="lk-grow"></span>${btn({ label: step === 2 ? "Create my page" : "Continue", variant: "primary", size: "lg", type: "submit", iconRight: step === 2 ? null : "arrow-right" })}</div>
        </form>
      </main><aside class="lk-onb__aside" aria-label="Live preview">${L.phone(L.bioHTML(L.look.withSamples(p)))}</aside></div>`;
    },
    mount(root, s) {
      const p = s.page;
      const refresh = () => { const scr = L.$("[data-phone-screen]", root); if (scr) scr.innerHTML = L.bioHTML(L.look.withSamples(p)); };
      const form = L.$("[data-form]", root);
      const checkUsername = () => {
        const el = L.$("#ob-slug", root);
        const r = L.checkSlug(el.value);
        L.setFieldError(root, "ob-slug", r.error, r.ok ? `<span class="lk-ok">${icon("circle-check")}${esc(r.ok)}</span>` : null);
        if (r.suggest) L.$('[data-field="ob-slug"] .field-error', root).insertAdjacentHTML("beforeend", ` · <button type="button" class="lk-textlink" data-suggest="${esc(r.suggest)}">Try ${esc(r.suggest)}</button>`);
        return r;
      };
      if (step === 1) {
        root.addEventListener("input", (e) => {
          const t = e.target;
          if (t.id === "ob-name") { p.displayName = t.value; s.user.name = t.value.trim(); }
          else if (t.id === "ob-bio") p.bio = t.value;
          else if (t.id === "ob-slug") { t.value = t.value.toLowerCase().replace(/\s/g, ""); return void checkUsername(); }
          else return;
          refresh();
        });
        checkUsername();
      } else {
        L.look.wire(root, p, (kind) => {
          // A template brings its own font, corners and button style, so the font samples follow it.
          if (kind === "template") L.$("[data-ob-fonts]", root).innerHTML = L.look.fontsHTML(p, { name: p.displayName.trim() || s.user.name || "Your name" });
          refresh();
        });
      }
      root.addEventListener("click", (e) => {
        const sug = e.target.closest("[data-suggest]");
        if (sug) { const el = L.$("#ob-slug", root); el.value = sug.dataset.suggest; checkUsername(); return el.focus(); }
        const a = e.target.closest("[data-action]")?.dataset.action;
        if (a === "photo") {
          // Simulated upload: a new portrait each time.
          p.avatar = L.portrait(`${p.displayName || "you"}${Date.now() % 7}`);
          L.$("[data-ob-avatar]", root).innerHTML = avatarInner(p);
          e.target.closest("[data-action]").textContent = "Change photo";
          refresh();
        }
        if (a === "back") { step = 1; L.render(); }
        // Skipping keeps what's filled in; an invalid username keeps the suggested one.
        if (a === "skip") { if (step === 1) keepUsername(); finish(s); }
      });
      const keepUsername = () => { const el = L.$("#ob-slug", root); const r = L.checkSlug(el.value); if (!r.error) s.user.slug = el.value.trim().toLowerCase(); return r; };
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (step === 2) return finish(s);
        const r = keepUsername();
        if (r.error) { checkUsername(); return L.$("#ob-slug", root).focus(); }
        step = 2;
        L.render();
        L.$('[role="radio"][aria-checked="true"]', L.$("#app"))?.focus();
      });
      if (step === 1) {
        const empty = ["ob-name", "ob-slug"].map((id) => L.$("#" + id, root)).find((el) => !el.value.trim());
        (empty || L.$('[type="submit"]', form)).focus();
      }
    },
  };
  const avatarInner = (p) => (p.avatar ? `<img src="${p.avatar}" alt="">` : `<span aria-hidden="true">${esc(L.initials(p.displayName || "You"))}</span>`);
  function finish(s) {
    s.saved = L.clone(s.page);
    s.setup.welcome = true;
    delete s.setup.via;
    delete s.setup.igHandle;
    step = 1;
    L.go("#/app/page");
  }
  L.portrait = (name) => {
    const c = L.colorFor(name || "x");
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#e9e2d7"/><circle cx="100" cy="86" r="34" fill="#e2bf9c"/><path d="M64 80c2-26 22-40 40-38s34 14 34 36c-12-10-24-14-38-14s-26 6-36 16z" fill="#3f2f26"/><path d="M38 200c6-44 32-66 62-66s56 22 62 66z" fill="${c}"/></svg>`);
  };

  // ── Public page + unclaimed page ──────────────────────────────────────────
  L.views.public = {
    render(s, q, slug) {
      const own = s.user.slug && slug === s.user.slug;
      const hidden = own && s.user.published === false;
      if (hidden && !s.signedIn)
        return `<div class="lk-view lk-notfound"><main id="main" class="lk-empty"><div class="lk-empty__icon">${icon("eye-slash", "lk-icon--lg")}</div><h1 class="lk-h2">This page isn't available</h1><p>Check the link and try again.</p>${L.linkBtn("#/", { label: "Go to Linkee", variant: "tertiary" })}</main></div>`;
      if (!own) {
        const r = L.checkSlug(slug);
        const free = !r.error;
        return `<div class="lk-view lk-notfound"><main id="main" class="lk-empty"><div class="lk-empty__icon">${icon("link", "lk-icon--lg")}</div>
          <h1 class="lk-h2">${free ? `linkee.bio/${esc(slug)} isn't taken yet` : "This page isn't available"}</h1>
          <p>${free ? "It could be yours. Claim it in a minute — it's free." : "Check the link and try again."}</p>
          ${free ? L.linkBtn(`#/signup?u=${encodeURIComponent(slug)}`, { label: `Claim linkee.bio/${slug}`, variant: "primary", cls: "lk-notfound__cta" }) : L.linkBtn("#/", { label: "Go to Linkee", variant: "tertiary" })}</main></div>`;
      }
      document.title = `${s.saved.displayName || s.user.slug} | Linkee`;
      // "Get yours like <name>" invites visitors to sign up, crediting this creator (Referrals).
      return `<div class="lk-view lk-public"><main id="main">${L.bioHTML(s.saved, { mode: "public", badgeHref: `#/signup?ref=${encodeURIComponent(s.user.slug)}`, shareUrl: `linkee.bio/${s.user.slug}` })}</main>
        ${s.signedIn ? `<div class="lk-public__owner">${hidden ? L.chip("Hidden — only you can see this", "warning", { icon: "eye-slash" }) : ""}${L.linkBtn("#/app/page", { label: "Edit page", icon: "pencil", variant: "tertiary", size: "sm" })}</div>` : ""}</div>`;
    },
    mount(root, s) {
      root.addEventListener("click", (e) => {
        const l = e.target.closest("[data-bio-link]");
        if (l) {
          e.preventDefault();
          const link = s.page.links.find((x) => x.id === l.dataset.bioLink);
          if (!link) return;
          const before = link.clicks;
          link.clicks++;
          const sv = s.saved.links.find((x) => x.id === link.id);
          if (sv) sv.clicks = link.clicks;
          L.redirectViewer({ link, slug: s.user.slug, before });
        }
        const so = e.target.closest("[data-bio-social]");
        if (so) {
          e.preventDefault();
          const entry = s.saved.socials.find((x) => x.platform === so.dataset.bioSocial);
          L.toast(`Opens ${entry ? entry.url : "the profile"}`, { description: "Social icons open the profile directly; only links count as Clicks in Analytics.", duration: 3000 });
        }
        const sh = e.target.closest("[data-bio-share]");
        if (sh) L.copy(sh.dataset.bioShare, "Link copied");
      });
    },
  };
})();
