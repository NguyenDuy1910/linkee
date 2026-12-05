/* My Page — the page is the editor. The page sits in a real-ratio phone frame (logical 375×812, scaled
   to fit, scrolling inside) and every part is edited right where it is, with no dialog: name and bio are
   typed on the page; the photo opens the file picker (× removes it); a link turns into its own inline
   editor (Title, URL, Show on page, Delete); “+ Add” turns into a “Paste a link” field; the social icons
   open an inline list under them. Every edit lands in the page-wide draft at once; Publish, right under
   the page, puts it live, and Discard (with Undo) drops it. Design is the one sheet (many visual
   choices); it also applies live, with no Save. Drag links (or Alt+↑/↓) to reorder. Traffic numbers live
   on Analytics only.
   Also defines L.look — the visual Design pickers (Template, Font, Corners, Button style), shared with
   onboarding. */
(function () {
  const L = window.L;
  const { esc, icon, btn } = L;

  // ── Design pickers (L.look) ───────────────────────────────────────────────
  // Choices are shown, not described: templates are real miniature pages (same renderer as the public
  // page) in the creator's own name, photo and links; fonts write the name; corners and button styles
  // draw the button. Every group is a radiogroup with roving focus and arrow keys.
  const SAMPLE_LINKS = ["Shop my favorites", "Watch my latest video", "Join the newsletter"].map((title, i) => ({ id: `sample${i}`, title, url: "", visible: true }));
  const SAMPLE_SOCIALS = ["instagram", "tiktok", "youtube"].map((platform) => ({ platform, url: "sample" }));
  const GROUPS = { template: "preset", font: "font", corners: "buttonShape", buttonStyle: "buttonFill" };
  const CORNER_SAMPLE = { square: "3px", rounded: "8px", pill: "999px" };
  const nameOf = (page, opts) => (opts?.name != null ? opts.name : page.displayName).trim() || "Your name";
  const option = (group, value, checked, label, inner, cls = "") =>
    `<div class="lk-look__opt ${cls}" role="radio" tabindex="${checked ? 0 : -1}" aria-checked="${checked}" aria-label="${esc(label)}" data-look="${group}" data-value="${esc(value)}">${inner}</div>`;
  const group = (name, label, options, cls) => {
    // A radiogroup always has one tab stop, even when the stored value matches no option.
    const html = options.join("");
    const fixed = /tabindex="0"/.test(html) ? html : html.replace('tabindex="-1"', 'tabindex="0"');
    return `<div class="lk-look ${cls}" role="radiogroup" aria-label="${label}" data-look-group="${name}">${fixed}</div>`;
  };
  function sync(root, page) {
    L.$$("[data-look]", root).forEach((o) => {
      const on = page.theme[GROUPS[o.dataset.look]] === o.dataset.value;
      o.setAttribute("aria-checked", on);
      o.tabIndex = on ? 0 : -1;
    });
  }
  /** The page as a preview shows it: sample links and icons stand in while the page has none. */
  const withSamples = (page) => {
    const own = page.links.filter((l) => l.visible && l.title.trim());
    return { ...page, links: own.length ? own : SAMPLE_LINKS, socials: page.socials.some((x) => x.url.trim()) ? page.socials : SAMPLE_SOCIALS };
  };
  L.look = {
    withSamples,
    /** Template thumbnails: the creator's page (sample links/icons when it has none) in each template. */
    templatesHTML(s, page = s.page, opts = {}) {
      const base = { ...withSamples(page), displayName: opts.name != null ? opts.name : page.displayName };
      return group("template", "Template", L.THEMES.map((t) => {
        const on = t.id === page.theme.preset;
        // The chosen template shows your tweaks to it; the others show their own complete look.
        const theme = on ? page.theme : L.lookTheme(t.id);
        return option("template", t.id, on, t.label, `<span class="lk-look__thumb" aria-hidden="true">${L.phone(L.bioHTML({ ...base, theme }, { mode: "thumb" }), "lk-phone--thumb")}</span><span class="lk-look__label">${esc(t.label)}</span>`, "lk-look__opt--template");
      }), "lk-look--templates");
    },
    /** Font cards: the creator's name written in each font. */
    fontsHTML(page, opts = {}) {
      const name = nameOf(page, opts);
      return group("font", "Font", L.FONTS.map((f) =>
        option("font", f.id, page.theme.font === f.id, f.label, `<span class="lk-look__font" style="font-family:${esc(f.stack)};font-size:${(19 * (f.scale || 1)).toFixed(1)}px">${esc(name)}</span><span class="lk-look__label">${esc(f.label)}</span>`, "lk-look__opt--font")), "lk-look--fonts");
    },
    /** Corners: a button outline drawn with each radius. */
    cornersHTML(page) {
      return group("corners", "Corners", L.SHAPES.map((c) =>
        option("corners", c.id, page.theme.buttonShape === c.id, c.label, `<span class="lk-look__corner" aria-hidden="true"><i style="border-radius:${CORNER_SAMPLE[c.id] || c.radius}"></i></span><span class="lk-look__label">${esc(c.label)}</span>`, "lk-look__opt--chip")), "lk-look--chips");
    },
    /** Button style: each style drawn as a real button on the page's own background and colors. */
    buttonStyleHTML(page) {
      return group("buttonStyle", "Button style", L.FILLS.map((f) => {
        const r = L.resolveTheme({ ...page.theme, buttonFill: f.id });
        const tile = `background:${r.background}`;
        const b = `background:${r.button.bg};color:${r.button.fg};border-color:${r.button.border};border-radius:${CORNER_SAMPLE[page.theme.buttonShape] || "8px"}`;
        return option("buttonStyle", f.id, page.theme.buttonFill === f.id, f.label, `<span class="lk-look__tile" style="${esc(tile)}" aria-hidden="true"><span class="lk-look__btn" style="${esc(b)}"><i></i></span></span><span class="lk-look__label">${esc(f.label)}</span>`, "lk-look__opt--chip");
      }), "lk-look--chips");
    },
    /** Wire every picker inside `root` once (event delegation survives re-renders). Picking writes
     *  page.theme (a template also brings its own Font, Corners and Button style), updates the radios in
     *  place, then calls onChange(kind, value) — re-render samples there if you like. */
    wire(root, page, onChange) {
      const apply = (o, fromKey) => {
        const { look, value } = o.dataset;
        if (look === "template") Object.assign(page.theme, L.lookTheme(value));
        else page.theme[GROUPS[look]] = value;
        sync(root, page);
        onChange?.(look, value);
        const now = L.$(`[data-look="${look}"][data-value="${CSS.escape(value)}"]`, root);
        if (now) { now.focus({ preventScroll: true }); if (fromKey) now.scrollIntoView({ block: "nearest", inline: "nearest" }); }
      };
      root.addEventListener("click", (e) => {
        const o = e.target.closest("[data-look]");
        if (o && root.contains(o)) apply(o);
      });
      root.addEventListener("keydown", (e) => {
        const o = e.target.closest?.("[data-look]");
        if (!o || !root.contains(o)) return;
        if (e.key === " " || e.key === "Enter") { e.preventDefault(); return apply(o, true); }
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        const opts = L.$$("[data-look]", o.closest("[data-look-group]"));
        const i = opts.indexOf(o);
        const to = e.key === "Home" ? 0 : e.key === "End" ? opts.length - 1 : step ? (i + step + opts.length) % opts.length : -1;
        if (to < 0) return;
        e.preventDefault();
        apply(opts[to], true);
      });
    },
  };

  // ── My Page ───────────────────────────────────────────────────────────────
  let flash = null; // link id to highlight once after it's added
  // The one inline editor that's open: { kind: "link", id, before, error } · { kind: "add", value, error }
  // · { kind: "socials" } — or null.
  let open = null;
  let design = null; // the open Design sheet (L.modal api)

  const canAdd = (s) => s.page.links.length < L.LIMITS.maxLinks;
  // Click counts change on their own (visitors), so they never count as an unpublished edit.
  const comparable = (p) => JSON.stringify({ ...p, links: p.links.map((l) => ({ ...l, clicks: undefined })) });
  const dirty = (s) => comparable(s.page) !== comparable(s.saved);

  const noteText = (s) => [canAdd(s) ? "Tap anything to edit it" : `You've reached ${L.LIMITS.maxLinks} links`, s.page.links.length > 1 ? "drag links to reorder" : ""].filter(Boolean).join(" · ");
  const publishHTML = (s) => dirty(s)
    ? `<span class="lk-publish__state" data-state="draft">Unpublished changes</span>${btn({ label: "Discard", variant: "ghost", size: "sm", action: "discard" })}${btn({ label: "Publish", iconRight: "paper-plane", variant: "primary", action: "publish", cls: "lk-publish__btn" })}`
    : `<span class="lk-publish__state">${icon("circle-check")}Everything is live</span>${btn({ label: "Publish", iconRight: "paper-plane", variant: "primary", action: "publish", cls: "lk-publish__btn", disabled: true })}`;

  // ── Inline editors (drawn in place by L.bioHTML through `editors`) ──────────
  const URL_ATTRS = 'inputmode="url" autocapitalize="none" spellcheck="false" autocomplete="off"';
  const invalid = (e) => (e ? ' aria-invalid="true"' : "");
  /** A link being edited: a slightly lifted card with Title and URL as two aligned fields, then
   *  Show on page and Delete. */
  const linkEditorHTML = (l) => `<div class="lk-bio__link lk-bio__led" data-link="${l.id}" data-link-editor="${l.id}" role="group" aria-label="Edit link">
      <textarea class="lk-bio__led-title lk-bio__led-input" id="le-title" data-le="title" rows="1" maxlength="${L.LIMITS.linkTitleMax}" placeholder="Title" aria-label="Title" autocomplete="off">${esc(l.title)}</textarea>
      <input class="lk-bio__led-url lk-bio__led-input" id="le-url" data-le="url" value="${esc(l.url)}" placeholder="Paste a link" aria-label="URL" aria-describedby="le-err" ${URL_ATTRS}${invalid(open.error)}>
      <p class="lk-bio__err" id="le-err" role="alert">${esc(open.error || "")}</p>
      <div class="lk-bio__led-row">
        <button type="button" class="lk-bio__led-btn" data-le="visible" aria-pressed="${l.visible}" aria-label="Show on page" title="${l.visible ? "Shown on your page" : "Hidden from visitors"}">${icon(l.visible ? "eye" : "eye-slash")}</button>
        <button type="button" class="lk-bio__led-btn" data-le="delete" aria-label="Delete link" title="Delete link">${icon("trash-bin")}</button>
      </div>
    </div>`;
  /** “+ Add” turned into one field: paste a link, Enter. */
  const addEditorHTML = () => `<div class="lk-bio__add lk-bio__add--open" data-add-editor>
      <input class="lk-bio__add-input" id="add-url" data-add-url value="${esc(open.value || "")}" placeholder="Paste a link" aria-label="Paste a link" aria-describedby="add-err" ${URL_ATTRS}${invalid(open.error)}>
      <p class="lk-bio__err" id="add-err" role="alert">${esc(open.error || "")}</p>
    </div>`;
  /** Under the icons: one row per icon (icon · address · ×), then a button for every network left. */
  const socialsEditorHTML = (s) => {
    const rows = s.page.socials.map((x) => {
      const m = L.SOCIALS.find((k) => k.id === x.platform);
      return `<div class="lk-bio__socrow"><span class="lk-bio__socrow-icon" aria-hidden="true">${icon(m.icon)}</span><input id="soc-${x.platform}" data-soc="${x.platform}" value="${esc(x.url)}" placeholder="${esc(m.placeholder || "")}" aria-label="${esc(m.label)}" autocapitalize="none" spellcheck="false" autocomplete="off"><button type="button" class="lk-bio__led-btn" data-soc-remove="${x.platform}" aria-label="Remove ${esc(m.label)}" title="Remove ${esc(m.label)}">${icon("xmark")}</button></div>`;
    }).join("");
    const used = s.page.socials.map((x) => x.platform);
    const left = s.page.socials.length < L.LIMITS.maxSocials ? L.SOCIALS.filter((x) => !used.includes(x.id)) : [];
    const add = left.length ? `<div class="lk-bio__socadd" role="group" aria-label="Add an icon"><span class="lk-bio__socadd-label" aria-hidden="true">${icon("plus")}Add</span>${left.map((x) => `<button type="button" class="lk-bio__led-btn" data-soc-add="${x.id}" aria-label="Add ${esc(x.label)}" title="Add ${esc(x.label)}">${icon(x.icon)}</button>`).join("")}</div>` : "";
    return `<div class="lk-bio__soced" data-soc-editor role="group" aria-label="Social icons">${rows}${add}</div>`;
  };
  const editorsFor = (s) =>
    open?.kind === "link" ? { link: (l) => (l.id === open.id ? linkEditorHTML(l) : "") }
    : open?.kind === "add" ? { add: addEditorHTML }
    : open?.kind === "socials" ? { socials: () => socialsEditorHTML(s) }
    : {};
  const pageHTML = (s) => L.bioHTML(s.page, { mode: "edit", flashId: flash, canAdd: canAdd(s), editors: editorsFor(s) });
  // Where each editor lives on the page (the part that's redrawn when it opens or closes).
  const SLOT = { link: (o) => `[data-link="${o.id}"]`, add: () => ".lk-bio__add", socials: () => "[data-soc-area]" };

  // Background swatches (Design → Background).
  const SOLID = ["#ffffff", "#f4f4f5", "#f3ece1", "#fef3c7", "#fde2e4", "#fbcfe8", "#ede9fe", "#dbeafe", "#dcfce7", "#ccfbf1", "#18181b", "#1e293b", "#16302b", "#3b0764", "#7c2d12"];
  const GRADIENT = [
    "linear-gradient(160deg, #ffb88c 0%, #de6fa1 100%)", "linear-gradient(180deg, #f3efff 0%, #e6defc 100%)",
    "linear-gradient(160deg, #a1c4fd 0%, #c2e9fb 100%)", "linear-gradient(160deg, #d4fc79 0%, #96e6a1 100%)",
    "linear-gradient(160deg, #f6d365 0%, #fda085 100%)", "linear-gradient(160deg, #fbc2eb 0%, #a6c1ee 100%)",
    "linear-gradient(180deg, #0b1020 0%, #151b33 100%)", "linear-gradient(160deg, #434343 0%, #000000 100%)",
  ];
  const BEZEL = 8; // .lk-phone--canvas padding
  const COUNTS = { name: ["displayName", L.LIMITS.nameMax], bio: ["bio", L.LIMITS.bioMax] };

  L.views.page = {
    title: "My Page — Linkee",
    enter() { flash = null; open = null; design?.close(true); design = null; },
    render(s) {
      const slug = s.user.slug;
      const hidden = s.user.published === false;
      return `<h1 class="lk-vh">My Page</h1>
        ${s.setup.welcome ? `<div class="lk-welcome" data-welcome role="status">${icon("circle-check")}<span class="lk-grow">Your page is live. Add your first link, then copy your link into your Instagram bio.</span>${btn({ label: "Copy link", variant: "primary", size: "sm", action: "copy" })}${btn({ label: "Dismiss", iconOnly: true, icon: "xmark", variant: "ghost", size: "sm", action: "welcome-close" })}</div>` : ""}
        <div class="lk-editor" data-editor>
          <div class="lk-editor__bar">
            <div class="lk-address">
              <a class="lk-address__link" href="#/${esc(slug)}" title="Open your page">${icon("globe")}<span class="lk-ellipsis">linkee.bio/<strong>${esc(slug)}</strong></span></a>
              ${btn({ label: "Copy page link", iconOnly: true, icon: "copy", variant: "ghost", size: "sm", action: "copy" })}
              ${hidden ? `<a href="#/app/settings" class="lk-address__chip">${L.chip("Hidden", "warning", { icon: "eye-slash" })}</a>` : ""}
            </div>
            ${btn({ label: "Design", icon: "palette", variant: "tertiary", size: "sm", action: "design" })}
          </div>
          <div class="lk-canvas" data-canvas>${L.phone(pageHTML(s), "lk-phone--canvas")}</div>
          <div class="lk-publish" data-publish aria-live="polite">${publishHTML(s)}</div>
          <p class="lk-editor__note" data-note>${esc(noteText(s))}</p>
        </div>
        <span id="reorder-hint" class="lk-sr">Opens the link editor. To reorder, drag it, or press Alt with the up or down arrow.</span>
        <span class="lk-sr" aria-live="polite" data-reorder-status></span>`;
    },
    mount(root, s) {
      const $ = (sel) => L.$(sel, root);
      const screen = () => $("[data-canvas] [data-phone-screen]");
      const focusSoon = (sel) => setTimeout(() => L.$(sel, root)?.focus({ preventScroll: true }), 0);
      const mobile = () => matchMedia("(max-width: 767px)").matches;

      // ── Drawing ────────────────────────────────────────────────────────────
      // paint() redraws the whole page (Design, Discard); patch(...parts) redraws only those parts, so a
      // field being typed in, or the element under the pointer, is never replaced.
      let shownDirty = dirty(s);
      const autosize = () => {
        if (CSS.supports("field-sizing", "content")) return;
        L.$$("textarea.lk-bio__field, textarea.lk-bio__led-input", screen()).forEach((el) => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; });
      };
      // A small counter shows up only near the limit.
      const counts = () => Object.entries(COUNTS).forEach(([key, [prop, max]]) => {
        const el = L.$(`[data-count="${key}"]`, screen());
        const len = s.page[prop].length;
        if (el) el.textContent = max - len <= Math.max(10, Math.round(max * 0.1)) ? `${len}/${max}` : "";
      });
      const refresh = () => {
        autosize(); counts();
        const d = dirty(s);
        if (d !== shownDirty) { shownDirty = d; $("[data-publish]").innerHTML = publishHTML(s); }
        $("[data-note]").textContent = noteText(s);
      };
      const paint = () => {
        const scr = screen();
        if (!scr) return;
        scr.innerHTML = pageHTML(s);
        refresh();
      };
      const patch = (...parts) => {
        const scr = screen();
        if (!scr) return;
        const next = document.createElement("div");
        next.innerHTML = pageHTML(s);
        parts.forEach((sel) => {
          const now = L.$(sel, scr);
          if (!now) return;
          const fresh = L.$(sel, next);
          if (fresh) now.replaceWith(fresh); else now.remove();
        });
        refresh();
      };

      // ── Phone canvas: real ratio, scaled to the room available ────────────
      // Desktop: the whole phone fits under the toolbar with Publish still in view. Phones: full width.
      let scale = 1;
      const fit = () => {
        const box = $("[data-canvas]");
        const frame = $(".lk-phone--canvas");
        if (!box || !frame) return;
        let k = (box.clientWidth - 2 * BEZEL) / 375;
        if (!mobile()) {
          const top = box.getBoundingClientRect().top + scrollY;
          k = Math.min(k, (innerHeight - top - 84 - 2 * BEZEL) / 812);
        }
        scale = Math.max(0.6, Math.min(1, k));
        frame.style.setProperty("--phone-scale", scale.toFixed(3));
      };
      fit();
      autosize(); counts();

      // ── Name and bio: typed right on the page ──────────────────────────────
      let fieldBefore = null; // the field's value when it got focus (Esc puts it back)
      const isProfileField = (el) => !!el.matches?.('[data-edit="name"], [data-edit="bio"]');
      function setField(el) {
        if (el.dataset.edit === "name") {
          const v = el.value.replace(/\s*\n\s*/g, " ");
          if (v !== el.value) el.value = v;
          s.page.displayName = v;
          // Initials (when there's no photo) and the footer badge carry the name.
          patch(...(s.page.avatar ? [] : [".lk-bio__avatar-wrap .lk-bio__avatar"]), ".lk-bio__foot");
        } else {
          s.page.bio = el.value;
          refresh();
        }
      }

      // ── Photo: straight to the file picker; × removes it (with Undo) ────────
      function pickPhoto() {
        L.filePicker({ single: true, onPick: ([f]) => {
          s.page.avatar = L.art(f.art);
          patch(".lk-bio__photo");
          focusSoon('[data-edit="photo"]');
        } });
      }
      function removePhoto() {
        const was = s.page.avatar;
        s.page.avatar = null;
        patch(".lk-bio__photo");
        focusSoon('[data-edit="photo"]');
        L.toast("Photo removed", { action: { label: "Undo", onClick: () => { s.page.avatar = was; patch(".lk-bio__photo"); } } });
      }

      // ── Inline editors: one open at a time ─────────────────────────────────
      const openLink = () => s.page.links.find((l) => l.id === open?.id);
      const setError = (which, msg) => {
        if (open) open.error = msg || null;
        const p = L.$(`#${which}-err`, screen());
        if (p) p.textContent = msg || "";
        const input = L.$(which === "le" ? "#le-url" : "#add-url", screen());
        if (input) { if (msg) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid"); }
      };
      const errorField = () => L.$(open?.kind === "link" ? "#le-url" : "#add-url", screen());
      /** Close the open editor. `keep: false` (Esc) puts a link back as it was when it opened and drops
       *  a half-typed new link. Returns false when it has to stay open: a URL that isn't one. */
      function closeEditor({ keep = true, refocus = false } = {}) {
        if (!open) return true;
        const was = open;
        if (was.kind === "link") {
          const l = openLink();
          if (l && !keep) Object.assign(l, was.before);
          else if (l) {
            const n = L.normalizeUrl(l.url);
            if (n.error) { setError("le", n.error); return false; }
            l.url = n.url;
            l.title = l.title.trim() || L.titleFromUrl(n.url);
          }
          open = null;
          patch(SLOT.link(was));
          if (refocus && l) focusSoon(`[data-edit-link="${l.id}"]`);
          return true;
        }
        if (was.kind === "add") {
          const v = (was.value || "").trim();
          if (!keep || !v) {
            open = null;
            patch(SLOT.add());
            if (refocus) focusSoon('[data-edit="add"]');
            return true;
          }
          const n = L.normalizeUrl(v);
          if (n.error) { setError("add", n.error); return false; }
          // The new link lands at the bottom with its title filled in, and flashes once.
          const link = { id: "l" + L.uid(), title: L.titleFromUrl(n.url), url: n.url, visible: true, clicks: 0 };
          s.page.links.push(link);
          open = null;
          flash = link.id;
          patch("[data-links]");
          flash = null;
          L.$(`[data-edit-link="${link.id}"]`, screen())?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          if (refocus) focusSoon(canAdd(s) ? '[data-edit="add"]' : `[data-edit-link="${link.id}"]`);
          return true;
        }
        // Social icons: rows left without an address don't stay.
        s.page.socials = s.page.socials.filter((x) => x.url.trim());
        open = null;
        patch(SLOT.socials());
        if (refocus) focusSoon('[data-edit="socials"]');
        return true;
      }
      function openEditor(next, focusSel) {
        if (open && !closeEditor()) return errorField()?.focus();
        open = next;
        patch(SLOT[next.kind](next));
        // Focus right away (inside the tap) so phones bring up the keyboard.
        const f = L.$(focusSel, screen());
        if (!f) return;
        f.focus();
        if (f.setSelectionRange && f.value) f.setSelectionRange(f.value.length, f.value.length);
      }

      // Clicks and focus outside the open editor close it (keeping its changes). Prototype tooling,
      // toasts (Undo) and dialogs don't count as outside.
      const outside = (t) => open && !L.$(SLOT[open.kind](open), screen())?.contains(t) && !t.closest?.(".lk-tour, .lk-explorer, #lk-review, .lk-fabs, .lk-toasts, .modal__backdrop");
      let pointerDown = false, pointerTimer;
      const onPointerDown = () => { pointerDown = true; clearTimeout(pointerTimer); };
      const onPointerUp = () => { clearTimeout(pointerTimer); pointerTimer = setTimeout(() => { pointerDown = false; }, 600); };
      const onDocClick = (e) => {
        pointerDown = false;
        if (!outside(e.target) || closeEditor()) return;
        // A URL that isn't one keeps its editor open; a tap elsewhere on My Page goes back to fixing it.
        if (!root.contains(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        errorField()?.focus();
      };
      // Keyboard (Tab) leaving the editor. Pointer focus waits for the click, so the tapped element survives.
      const onFocusIn = (e) => {
        if (pointerDown || !outside(e.target)) return;
        const id = e.target.dataset?.editLink;
        closeEditor();
        if (id && !e.target.isConnected) L.$(`[data-edit-link="${id}"]`, screen())?.focus();
      };
      document.addEventListener("pointerdown", onPointerDown, true);
      document.addEventListener("pointerup", onPointerUp, true);
      document.addEventListener("pointercancel", onPointerUp, true);
      document.addEventListener("click", onDocClick, true);
      document.addEventListener("focusin", onFocusIn);

      // ── Phones: the field being typed in stays in view, above the keyboard and Publish ──
      const isText = (el) => !!el?.matches?.("[data-canvas] input, [data-canvas] textarea");
      const center = () => { const el = document.activeElement; if (isText(el) && mobile()) el.scrollIntoView({ block: "center", behavior: "smooth" }); };
      visualViewport?.addEventListener("resize", center);
      root.addEventListener("focusin", (e) => {
        if (isProfileField(e.target)) fieldBefore = e.target.value;
        if (!isText(e.target)) return;
        $("[data-editor]").dataset.typing = "true";
        if (mobile()) setTimeout(() => { if (document.activeElement === e.target) center(); }, 300);
      });
      root.addEventListener("focusout", (e) => { if (isText(e.target)) delete $("[data-editor]")?.dataset.typing; });

      addEventListener("resize", fit);
      L.onLeave(() => {
        removeEventListener("resize", fit);
        visualViewport?.removeEventListener("resize", center);
        document.removeEventListener("pointerdown", onPointerDown, true);
        document.removeEventListener("pointerup", onPointerUp, true);
        document.removeEventListener("pointercancel", onPointerUp, true);
        document.removeEventListener("click", onDocClick, true);
        document.removeEventListener("focusin", onFocusIn);
        clearTimeout(pointerTimer);
        // Leaving with a URL that isn't one: that editor's change is dropped.
        if (open && !closeEditor()) closeEditor({ keep: false });
        design?.close(true);
        design = null;
      });

      // ── Design: the one sheet. Every pick applies to the draft at once; × / Esc / tap outside close it ──
      function designSheet() {
        const t = () => s.page.theme;
        let bgMode = t().background?.startsWith("linear") ? "gradient" : "solid";
        const swatch = (v) => `<button type="button" class="lk-swatch" data-bg="${esc(v)}" style="background:${v}" aria-label="${v.startsWith("linear") ? "Gradient" : v}" aria-pressed="${t().background === v}"></button>`;
        const sec = (title, inner, head = "") => `<section class="lk-dsec">${head ? `<div class="lk-dsec__head"><h3>${title}</h3>${head}</div>` : `<h3>${title}</h3>`}${inner}</section>`;
        const body = () => `${sec("Template", L.look.templatesHTML(s, s.page))}
            ${sec("Font", L.look.fontsHTML(s.page))}
            <div class="lk-dsec__pair">${sec("Corners", L.look.cornersHTML(s.page))}${sec("Button style", L.look.buttonStyleHTML(s.page))}</div>
            ${sec("Background", `<div class="lk-swatches">
                <button type="button" class="lk-swatch lk-swatch--default" data-bg="" style="${esc(`background:${L.resolveTheme({ ...t(), background: null }).background}`)}" aria-label="Template default" title="Template default" aria-pressed="${!t().background}"></button>
                ${(bgMode === "solid" ? SOLID : GRADIENT).map(swatch).join("")}
                ${bgMode === "solid" ? `<label class="lk-swatch lk-swatch--custom" title="Custom color">${icon("plus")}<input type="color" data-bg-custom value="${t().background && !t().background.startsWith("linear") ? t().background : "#ffffff"}" aria-label="Custom background color"></label>` : ""}
              </div>`, L.seg("bgMode", [{ id: "solid", label: "Solid" }, { id: "gradient", label: "Gradient" }], bgMode, { label: "Background type", size: "sm" }))}`;
        design = L.modal({
          title: "Design", size: "md", cls: "lk-sheet lk-sheet--design",
          body: `<div data-sheet-body>${body()}</div>`,
          onMount: (dialog) => {
            const host = L.$("[data-sheet-body]", dialog);
            const rerender = (focusSel) => {
              host.innerHTML = body();
              if (focusSel) setTimeout(() => L.$(focusSel, dialog)?.focus({ preventScroll: true }), 0);
            };
            // L.modal focuses [autofocus] first: start on the chosen template.
            L.$('[data-look="template"][aria-checked="true"]', dialog)?.setAttribute("autofocus", "");
            // Re-render keeps the template row where it was scrolled (it's a swipeable row on phones).
            const again = (focusSel) => {
              const x = L.$('[data-look-group="template"]', dialog)?.scrollLeft || 0;
              paint(); rerender(focusSel);
              const row = L.$('[data-look-group="template"]', dialog);
              if (row) row.scrollLeft = x;
            };
            setTimeout(() => L.$('[data-look="template"][aria-checked="true"]', dialog)?.scrollIntoView({ inline: "center", block: "nearest" }), 0);
            L.look.wire(dialog, s.page, (kind, value) => again(`[data-look="${kind}"][data-value="${value}"]`));
            dialog.addEventListener("click", (e) => {
              const bg = e.target.closest("[data-bg]");
              if (bg) { Object.assign(t(), { background: bg.dataset.bg || null, text: null, accent: null }); again(`[data-bg="${CSS.escape(bg.dataset.bg)}"]`); }
            });
            dialog.addEventListener("input", (e) => {
              if (e.target.dataset.bgCustom != null) { Object.assign(t(), { background: e.target.value, text: null, accent: null }); paint(); }
            });
            dialog.addEventListener("change", (e) => { if (e.target.dataset.bgCustom != null) again("[data-bg-custom]"); });
            L.wireSeg(dialog, (name, v) => { if (name === "bgMode") { bgMode = v; rerender(`[data-seg="bgMode"][data-value="${v}"]`); } });
          },
          onClose: () => { design = null; },
        });
      }

      // ── Page actions ───────────────────────────────────────────────────────
      function removeLink(id) {
        const i = s.page.links.findIndex((l) => l.id === id);
        // Deleting from its editor: Undo brings the link back as it was before the editor opened.
        if (open?.kind === "link" && open.id === id) { Object.assign(s.page.links[i], open.before); open = null; }
        const [gone] = s.page.links.splice(i, 1);
        patch("[data-links]");
        const next = s.page.links[i] || s.page.links[i - 1];
        focusSoon(next ? `[data-edit-link="${next.id}"]` : '[data-edit="add"]');
        L.toast(`“${gone.title.trim() || gone.url}” removed`, { action: { label: "Undo", onClick: () => { s.page.links.splice(i, 0, gone); patch("[data-links]"); } } });
      }
      function moveLink(id, to) {
        const links = s.page.links;
        const from = links.findIndex((l) => l.id === id);
        if (from === -1 || to === from || to < 0 || to >= links.length) return false;
        const before = links.map((l) => l.id);
        const [l] = links.splice(from, 1);
        links.splice(to, 0, l);
        patch("[data-links]");
        return before;
      }
      const undoOrder = (before) => { s.page.links.sort((a, b) => before.indexOf(a.id) - before.indexOf(b.id)); patch("[data-links]"); };
      async function publish(b) {
        await L.pending(b, "Publishing…", () => L.sleep(700));
        s.saved = L.clone(s.page);
        refresh();
        focusSoon("[data-action='design']");
        L.toast("Your page is updated", { tone: "success", description: `linkee.bio/${s.user.slug}`, action: { label: "View", onClick: () => L.go(`#/${s.user.slug}`) } });
      }
      function discard() {
        const draft = L.clone(s.page);
        open = null;
        s.page = L.clone(s.saved);
        paint();
        L.toast("Changes discarded", { action: { label: "Undo", onClick: () => { s.page = draft; open = null; paint(); } } });
      }

      let drag;
      root.addEventListener("click", (e) => {
        if (drag.suppressClick) { drag.suppressClick = false; e.preventDefault(); return; }
        const a = e.target.closest("[data-action]");
        if (a && root.contains(a)) {
          switch (a.dataset.action) {
            case "copy":
              L.copy(`https://linkee.bio/${s.user.slug}`);
              if (s.setup.welcome) { s.setup.welcome = false; $("[data-welcome]")?.remove(); fit(); }
              return;
            case "welcome-close": s.setup.welcome = false; $("[data-welcome]")?.remove(); return fit();
            case "design": return designSheet();
            case "publish": return a.disabled ? null : publish(a);
            case "discard": return discard();
          }
          return;
        }
        const linkEl = e.target.closest("[data-edit-link]");
        if (linkEl) {
          const l = s.page.links.find((x) => x.id === linkEl.dataset.editLink);
          return l && openEditor({ kind: "link", id: l.id, before: { title: l.title, url: l.url, visible: l.visible }, error: null }, "#le-title");
        }
        const le = e.target.closest("[data-le]");
        if (le?.dataset.le === "visible") {
          const l = openLink();
          l.visible = !l.visible;
          patch(SLOT.link(open));
          return L.$('[data-le="visible"]', screen())?.focus();
        }
        if (le?.dataset.le === "delete") return removeLink(open.id);
        const socAdd = e.target.closest("[data-soc-add]");
        if (socAdd) {
          const id = socAdd.dataset.socAdd;
          s.page.socials.push({ platform: id, url: L.prefill ? L.SAMPLES.socials[id] || "" : "" });
          patch(SLOT.socials());
          // A prefilled sample address is selected, so pasting replaces it.
          const f = L.$(`#soc-${id}`, screen());
          f?.focus();
          return f?.select();
        }
        const socRm = e.target.closest("[data-soc-remove]");
        if (socRm) {
          const i = s.page.socials.findIndex((x) => x.platform === socRm.dataset.socRemove);
          const [gone] = s.page.socials.splice(i, 1);
          patch(SLOT.socials());
          const inputs = L.$$("[data-soc-editor] input", screen());
          (inputs[Math.min(i, inputs.length - 1)] || L.$("[data-soc-add]", screen()))?.focus();
          const m = L.SOCIALS.find((x) => x.id === gone.platform);
          if (gone.url.trim()) L.toast(`${m.label} removed`, { action: { label: "Undo", onClick: () => { s.page.socials.splice(i, 0, gone); patch(SLOT.socials()); } } });
          return;
        }
        switch (e.target.closest("[data-edit]")?.dataset.edit) {
          case "add": return openEditor({ kind: "add", value: "", error: null }, "#add-url");
          case "socials": return open?.kind === "socials" ? closeEditor({ refocus: true }) : openEditor({ kind: "socials" }, "[data-soc-editor] input, [data-soc-add]");
          case "photo": return pickPhoto();
          case "photo-remove": return removePhoto();
        }
      });

      root.addEventListener("input", (e) => {
        const el = e.target;
        if (isProfileField(el)) return setField(el);
        if (el.dataset.le === "title") { openLink().title = el.value.replace(/\s*\n\s*/g, " "); return refresh(); }
        if (el.dataset.le === "url") { openLink().url = el.value; if (open.error) setError("le", null); return refresh(); }
        if (el.matches("[data-add-url]")) { open.value = el.value; if (open.error) setError("add", null); return; }
        if (el.dataset.soc) { s.page.socials.find((x) => x.platform === el.dataset.soc).url = el.value; patch("[data-soc-slot]"); }
      });

      root.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        const t = e.target;
        // Name → Enter → Bio. Esc puts the field back as it was when you started typing in it.
        if (isProfileField(t)) {
          if (e.key === "Enter" && t.dataset.edit === "name") {
            e.preventDefault();
            const bio = L.$("#bio-bio", screen());
            bio.focus();
            return bio.setSelectionRange(bio.value.length, bio.value.length);
          }
          if (e.key === "Escape") { e.preventDefault(); if (fieldBefore != null) { t.value = fieldBefore; setField(t); } return t.blur(); }
          return;
        }
        // Link editor and the add field: Enter keeps (unless the URL isn't one), Esc puts it back.
        if (t.closest("[data-link-editor], [data-add-editor]")) {
          if (e.key === "Escape") { e.preventDefault(); return void closeEditor({ keep: false, refocus: true }); }
          if (e.key === "Enter" && t.matches("input, textarea")) { e.preventDefault(); if (!closeEditor({ refocus: true })) errorField()?.focus(); }
          return;
        }
        if (t.closest("[data-soc-editor]")) {
          if (e.key === "Escape" || (e.key === "Enter" && t.tagName === "INPUT")) { e.preventDefault(); closeEditor({ refocus: true }); }
          return;
        }
        // Keyboard reorder: Alt+↑/↓ on a link, announced and undoable like a drag.
        const el = t.closest("[data-edit-link]");
        if (!el || !e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const id = el.dataset.editLink;
        const i = s.page.links.findIndex((l) => l.id === id);
        const before = moveLink(id, i + (e.key === "ArrowUp" ? -1 : 1));
        if (!before) return;
        L.$(`[data-edit-link="${id}"]`, root).focus();
        $("[data-reorder-status]").textContent = `Moved to position ${s.page.links.findIndex((l) => l.id === id) + 1} of ${s.page.links.length}.`;
        L.toast("Link moved", { duration: 2400, action: { label: "Undo", onClick: () => undoOrder(before) } });
      });

      // ── Reorder: drag a link (mouse: just drag · touch: press and hold) ──────
      // The page is zoomed into the phone frame: pointer distances are on screen, transforms are in the
      // page's own 375px space, so moves are divided by the frame's scale.
      drag = { st: null, suppressClick: false };
      root.addEventListener("pointerdown", (e) => {
        const el = e.target.closest("[data-edit-link]");
        if (!el || !el.isConnected || e.button !== 0) return;
        drag.st = { el, id: el.dataset.editLink, x: e.clientX, y: e.clientY, pid: e.pointerId, mouse: e.pointerType === "mouse", active: false };
        if (!drag.st.mouse) drag.st.timer = setTimeout(() => start(drag.st), 350);
      });
      function start(st) {
        if (!st || drag.st !== st) return;
        st.active = true;
        st.items = L.$$("[data-links] > [data-link]", root);
        st.rects = st.items.map((x) => x.getBoundingClientRect());
        st.from = st.items.indexOf(st.el);
        st.el.dataset.dragging = "true";
        try { st.el.setPointerCapture(st.pid); } catch { /* pointer already released */ }
      }

      root.addEventListener("pointermove", (e) => {
        const st = drag.st;
        if (!st || e.pointerId !== st.pid) return;
        const dy = e.clientY - st.y;
        if (!st.active) {
          if (st.mouse && Math.abs(dy) > 5) start(st);
          else if (!st.mouse && Math.hypot(e.clientX - st.x, dy) > 8) { clearTimeout(st.timer); drag.st = null; } // a scroll, not a drag
          if (!st.active) return;
        }
        st.el.style.transform = `translateY(${dy / scale}px)`;
        // Slide the other links out of the way so the drop position is obvious.
        const h = st.rects[st.from].height + 12 * scale;
        const center = st.rects[st.from].top + st.rects[st.from].height / 2 + dy;
        st.to = st.from;
        st.items.forEach((x, i) => {
          if (i === st.from) return;
          const mid = st.rects[i].top + st.rects[i].height / 2;
          let shift = 0;
          if (i > st.from && center > mid) { shift = -h; st.to = Math.max(st.to, i); }
          if (i < st.from && center < mid) { shift = h; st.to = Math.min(st.to, i); }
          x.style.transform = shift ? `translateY(${shift / scale}px)` : "";
        });
      });
      const end = (e) => {
        const st = drag.st;
        if (!st || e.pointerId !== st.pid) return;
        clearTimeout(st.timer);
        drag.st = null;
        if (!st.active) return;
        drag.suppressClick = true;
        setTimeout(() => { drag.suppressClick = false; }, 0);
        st.items.forEach((x) => { x.style.transform = ""; });
        delete st.el.dataset.dragging;
        const before = st.to != null && moveLink(st.id, st.to);
        if (before) L.toast("Link moved", { duration: 2400, action: { label: "Undo", onClick: () => undoOrder(before) } });
      };
      root.addEventListener("pointerup", end);
      root.addEventListener("pointercancel", end);
      // While a touch drag is active, the finger moves the link instead of scrolling the page.
      root.addEventListener("touchmove", (e) => { if (drag.st?.active) e.preventDefault(); }, { passive: false });
      root.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-edit-link]") && !drag.st?.mouse) e.preventDefault(); });
    },
  };
})();
