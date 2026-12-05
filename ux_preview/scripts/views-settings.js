/* Settings — reached from the avatar menu. Three short sections: Account, Connections, Plan.
   (Reply style and Auto-reply live on the Automations page.) */
(function () {
  const L = window.L;
  const { esc, icon, btn } = L;

  const section = (id, title, body, aside = "") => `<section id="${id}" class="lk-settings__section" aria-labelledby="${id}-title"><div class="lk-settings__sechead"><h2 class="lk-h3" id="${id}-title">${title}</h2>${aside}</div>${body}</section>`;
  const row = (title, desc, control = "") => `<div class="lk-setrow"><div><div class="lk-setrow__title">${title}</div>${desc ? `<div class="lk-setrow__desc">${desc}</div>` : ""}</div>${control}</div>`;
  const publicNote = (live) => (live ? "Anyone with your link can see it." : "Hidden. Visitors see “This page isn't available”. Your links and Analytics are kept.");

  function accountHTML(s) {
    const live = s.user.published !== false;
    return section("account", "Account", `<div class="card lk-card lk-card--flush">${L.rowList([
        { label: "Email", html: `<span class="lk-ellipsis lk-settings__value">${esc(s.user.email)}</span>` },
        { label: "Username", html: `<button type="button" class="lk-rowbtn" data-action="username" aria-label="Username: linkee.bio/${esc(s.user.slug)}. Change"><span class="lk-ellipsis"><span class="lk-muted">linkee.bio/</span>${esc(s.user.slug)}</span>${icon("chevron-right")}</button>` },
        { label: "Public page", html: L.switch({ id: "published", checked: live, aria: "Public page", action: "published" }) },
      ])}</div>
      <p class="lk-auto__note">${publicNote(live)}</p>`);
  }
  function connectionsHTML(s) {
    const limit = L.PLANS[s.user.plan].maxAccounts;
    const rows = s.accounts.map((a) => {
      const ig = a.provider === "INSTAGRAM";
      const ok = a.status === "CONNECTED";
      return `<div class="lk-conn" data-acct="${a.id}"><span class="lk-conn__logo ${ig ? "lk-net-ig" : "lk-net-fb"}">${icon(ig ? "logo-instagram" : "logo-facebook")}</span>
        <div style="min-width:0"><div class="lk-ellipsis" style="font-weight:500;font-size:14px">${ig ? "@" + esc(a.handle) : esc(a.name)}</div>
        <div class="lk-xs ${ok ? "lk-muted" : "lk-warn-text"}" style="margin-top:2px">${ok ? `${ig ? "Instagram · comments and posts" : "Facebook Page · posts"}` : "Needs reconnecting"}</div></div>
        <div class="lk-conn__actions">${ok ? "" : btn({ label: "Reconnect", variant: "primary", size: "sm", action: "reconnect" })}${btn({ label: "Disconnect", variant: "ghost", size: "sm", action: "disconnect", attrs: { "aria-label": `Disconnect ${ig ? "@" + a.handle : a.name}` } })}</div></div>`;
    }).join("");
    const add = `<div class="lk-conn-add">${btn({ label: "Instagram", icon: "logo-instagram", variant: "tertiary", size: "sm", action: "connect-ig", attrs: { "aria-label": "Connect Instagram" } })}${btn({ label: "Facebook Page", icon: "logo-facebook", variant: "tertiary", size: "sm", action: "connect-fb", attrs: { "aria-label": "Connect a Facebook Page" } })}</div>`;
    return section("connections", "Connections", `<div class="card lk-card lk-card--flush">${rows || row("No connections yet", "Connect Instagram for Comments and Automations, and Instagram or a Facebook Page for New post.")}</div>
      <p class="lk-xs lk-muted" style="margin:8px 0 0">${s.accounts.length} of ${limit} connections on ${L.PLANS[s.user.plan].label}</p>`, add);
  }
  function planHTML() {
    return section("plan", "Plan", `<div class="card lk-card lk-card--flush">${L.isPro()
      ? row("Linkee Pro", "AI drafts, Auto-reply, Automations, New post to Instagram and Facebook, and up to 10 connections.", btn({ label: "Contact support", variant: "tertiary", size: "sm", action: "support" }))
      : row("Linkee Free", "My Page, Comments, Analytics and Referrals. Pro adds AI drafts, Auto-reply, Automations and New post.", btn({ label: "Upgrade to Pro", variant: "primary", size: "sm", action: "upgrade" }))}</div>`);
  }

  // Username: one field in a sheet, live availability, then a confirmation because old links break.
  function openUsername(s, value = s.user.slug) {
    let v = value;
    const hint = "Changing it breaks links you've already shared.";
    const check = (dialog) => {
      const r = L.checkSlug(v, s.user.slug);
      if (r.error) L.setFieldError(dialog, "acc-slug", r.error);
      else L.setFieldError(dialog, "acc-slug", null, v === s.user.slug ? hint : `<span class="lk-settings__ok">${esc(r.ok)}</span> · ${hint}`);
      return r;
    };
    L.modal({
      title: "Change username", cls: "lk-sheet lk-sheet--solo", closeButton: false,
      body: `${L.boxField({ id: "acc-slug", label: "Username", value: v, prefix: "linkee.bio/", max: L.LIMITS.slugMax, attrs: { autocapitalize: "none", spellcheck: "false", autocomplete: "off", autofocus: true } })}`,
      buttons: [{ label: "Cancel", cls: "lk-sheet__cancel" }, { label: "Save", variant: "primary", cls: "lk-sheet__done", onClick: (api) => {
        const r = check(api.el);
        if (r.error) { L.$("#acc-slug", api.el).focus(); return true; }
        if (v === s.user.slug) return;
        const old = s.user.slug;
        L.modal({
          title: "Change your username?", icon: "triangle-exclamation", tone: "warning",
          description: `linkee.bio/${esc(old)} stops working right away, and your page moves to linkee.bio/${esc(v)}. Update the link in your bios after this.`,
          buttons: [{ label: "Cancel", onClick: () => { openUsername(s, v); } }, { label: "Change username", variant: "primary", onClick: async (m, b) => {
            await L.pending(b, "Saving…", () => L.sleep(600));
            s.user.slug = v;
            L.render();
            L.toast("Username changed", { description: `Your page is now at linkee.bio/${s.user.slug}.`, tone: "success" });
          } }],
        });
      } }],
      onMount: (dialog) => {
        check(dialog);
        dialog.addEventListener("input", (e) => {
          if (e.target.id !== "acc-slug") return;
          e.target.value = e.target.value.toLowerCase().replace(/\s/g, "");
          v = e.target.value;
          check(dialog);
        });
      },
    });
  }

  L.views.settings = {
    title: "Settings — Linkee",
    render(s) {
      return `<div class="lk-settings"><div class="lk-pagehead"><h1 class="lk-h1">Settings</h1></div>
        ${accountHTML(s)}${connectionsHTML(s)}${planHTML()}</div>`;
    },
    mount(root, s, q) {
      if (q.get("section")) setTimeout(() => L.$("#" + q.get("section"), root)?.scrollIntoView({ block: "start" }), 30);
      root.addEventListener("click", (e) => {
        const a = e.target.closest("[data-action]");
        if (!a) return;
        const rowEl = a.closest("[data-acct]");
        const acct = rowEl && s.accounts.find((x) => x.id === rowEl.dataset.acct);
        switch (a.dataset.action) {
          case "username": return openUsername(s);
          case "published": {
            const on = s.user.published === false;
            s.user.published = on;
            L.render();
            return L.toast(on ? "Your page is public" : "Your page is hidden", { description: on ? `linkee.bio/${s.user.slug} is visible again.` : "Turn it back on anytime." });
          }
          case "connect-ig": return L.connectFlow("INSTAGRAM");
          case "connect-fb": return L.connectFlow("FACEBOOK");
          case "reconnect": return L.connectFlow(acct.provider, { reconnect: true });
          case "disconnect": return disconnect(acct);
          case "upgrade": return L.upgradeModal("AI drafts, Auto-reply and Automations");
          case "support": return L.copy("hello@linkee.bio", "Support email copied");
        }
      });

      function disconnect(acct) {
        const ig = acct.provider === "INSTAGRAM";
        L.modal({
          title: `Disconnect ${ig ? "@" + acct.handle : acct.name}?`,
          icon: "plug-connection", tone: "danger",
          description: ig ? "Comments stop syncing, Auto-reply and automations stop, and you can't post to this account. Your page and past replies stay." : "You can't post to this Page from Linkee any more. Past posts stay on Facebook.",
          buttons: [{ label: "Cancel" }, { label: "Disconnect", variant: "danger", onClick: async (m, b) => {
            await L.pending(b, "Disconnecting…", () => L.sleep(600));
            s.accounts = s.accounts.filter((x) => x !== acct);
            s.draft.destinations = s.draft.destinations.filter((x) => x !== acct.id);
            if (ig) { s.ai.autoReply = false; s.convos = []; }
            L.render();
            L.toast(`${ig ? "Instagram" : "Facebook Page"} disconnected`);
          } }],
        });
      }
    },
  };
})();
