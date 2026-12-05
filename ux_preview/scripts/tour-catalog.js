/* Action Explorer catalog: every user-facing action in the prototype, with a scripted demo.
   Step = { text (what the reviewer reads), target (element to spotlight), run (what the demo does) }. */
(function () {
  const L = window.L;
  L.CATALOG_GROUPS = [
    { id: "landing", label: "Landing", icon: "globe" },
    { id: "auth", label: "Sign up & log in", icon: "person-plus" },
    { id: "onboarding", label: "Onboarding", icon: "sparkles" },
    { id: "page", label: "My Page", icon: "person" },
    { id: "public", label: "Public page", icon: "link" },
    { id: "comments", label: "Comments", icon: "comments" },
    { id: "newpost", label: "New post", icon: "paper-plane" },
    { id: "automations", label: "Automations", icon: "thunderbolt" },
    { id: "analytics", label: "Analytics", icon: "chart-column" },
    { id: "referrals", label: "Referrals", icon: "person-plus" },
    { id: "settings", label: "Settings", icon: "gear" },
    { id: "global", label: "Navigation & account", icon: "bars" },
  ];
  const C = (L.CATALOG = []);
  const A = (a) => C.push(a);
  const S = (text, target, run, extra = {}) => ({ text, target, run, ...extra });
  const btn1 = '.modal__footer [data-modal-btn="1"]';
  // Sheets that edit something end with Cancel · Save.
  const shDone = ".lk-sheet .lk-sheet__done";
  // My Page: every edit is in the draft at once; Publish (under the page) puts it live.
  const draftState = '[data-publish] [data-state="draft"]';
  const publishBtn = '[data-publish] [data-action="publish"]';
  const published = (T) => T.until(() => !L.$(draftState), 4000);
  const toastUndo = ".lk-toasts .toast__action";
  const toastBtn = (label) => () => L.T.byText(".lk-toasts .toast__action", label)();
  // Comments: one post at a time; each comment is a `[data-cmt]` card, and every waiting one holds its own reply box `[data-rb]`.
  const row = (id) => `[data-cmt="${id}"]`;
  const activeRow = (id) => `[data-cmt="${id}"][data-active="true"]`;
  const railPost = (id) => `[data-rail] [data-post="${id}"]`;
  const replyBox = (id) => `#rb-${id}`;
  const postBtn = (id) => `[data-rb="${id}"] [data-rb-post]`;
  const newDraftBtn = (id) => `[data-newdraft="${id}"]`;
  const dmLink = (id) => `[data-replyas="private"][data-for="${id}"]`;
  const skipBtn = (id) => `[data-skip="${id}"]`;
  const retryBtn = (id) => `[data-retry="${id}"]`;
  /** "Reply" under an answered comment: opens a box for a follow-up. */
  const replyTo = (id) => `[data-reply="${id}"]`;
  const bulkBtn = '[data-bulk] [data-action="bulk"]';
  /** Every AI draft on the open post is written ("Writing AI drafts… n of N" is gone). */
  const draftsReady = (T) => T.until(() => !L.$("[data-status] .lk-typing") && !L.$(".lk-rb__writing"), 15000);
  /** One box's AI draft is written and its Post (or Send) button is on. */
  const draftReady = (id) => (T) => T.until(() => { const b = L.$(postBtn(id)); return !!b && !b.disabled && !L.$(`[data-rb="${id}"] .lk-rb__writing`); }, 8000);
  const openPost = (id) => async (T) => { await T.click(railPost(id)); await draftsReady(T); };
  /** A post deep link, once its drafts are written. */
  const scenePost = async (T, id) => { await T.scene("maya", `#/app/comments?post=${id}`); await draftsReady(T); };
  // A busy post for "Show 20 more".
  const BUSY_PEOPLE = ["noa.clay", "felix_m", "harper.j", "kai.studio", "luz.makes", "otto.k"];
  const BUSY_TEXTS = ["Is this still available?", "How much is it?", "Do you ship to the UK?", "That glaze 😍", "When's the next drop?", "Love this!"];
  // The Prototype panel stands in for Instagram: it delivers comments the way the webhook would.
  const openReview = async (T) => { if (!L.$("#lk-review")) await T.click('[data-r="toggle"]'); };
  const closeReview = async (T) => { if (L.$("#lk-review")) await T.click('[data-r="toggle"]'); };
  const simulate = (from, post, text) => async (T) => {
    await openReview(T);
    await T.set('[data-sim="from"]', from);
    if (post) await T.set('[data-sim="post"]', post);
    await T.type('[data-sim="text"]', text);
    await T.click('[data-sim-form] [type="submit"]');
  };

  // ── Landing ─────────────────────────────────────────────────────────────
  A({
    id: "landing-hero", group: "landing", scene: "Visitor", title: "One promise, one button",
    summary: "“One link. All of you.”, a single Go to your page button, and real Linkee pages beside it.",
    what: ["Nothing competes with the one action: no feature grid, pricing table or second form.", "One live page in the centre with two more tucked behind it, at real phone proportions, drawn by the same renderer as My Page — what visitors see is what they'll get."],
    states: ["Example auto-advances", "Paused on hover or focus", "Reduced motion: no typing, no auto-advance"],
    ui: "Button primary lg, draggable example pages, dots (tablist)", prod: "app/page.tsx",
    outcome: "Go to your page opens Sign up.",
    setup: (T) => T.scene("new", "#/"),
    steps: [
      S("The top bar is the logo and one button: Log in (My Page once you're logged in).", ".lk-mkt-nav"),
      S("Real pages: the live one in the centre, two more behind it. The address above has a green dot because these pages are live.", ".lk-stage__phones"),
      S("Drag the pages sideways with the mouse (or swipe), or tap a dot; the address types itself.", ".lk-stage__dots", (T) => T.click('.lk-stage__dot[data-demo="1"]'), { cta: "Show another page" }),
      S("The address now reads linkee.bio/socalfoodie.", ".lk-stage__url"),
      S("One button starts everything.", ".lk-hero__cta", (T) => T.click(".lk-hero__cta"), { cta: "Go to your page" }),
      S("Sign up opens with Continue with Google and Continue with Instagram first, then email.", "[data-providers]"),
    ],
    try: { text: "Drag the pages sideways to see another example, then press Go to your page.", target: ".lk-hero__cta", done: () => location.hash.startsWith("#/signup") },
  });
  A({
    id: "landing-faq", group: "landing", scene: "Visitor", title: "Questions, answered",
    summary: "Four plain questions under the hero; plans and data deletion are answered here, with short legal pages in the footer.",
    what: ["Pricing is one sentence in “Who is Linkee.bio for?”: your page, Comments and Analytics are free; Pro adds AI drafts, Auto-reply, Automations and New post.", "Privacy and Delete your data are real pages — Meta requires both before an app can go Live."],
    states: ["First answer open", "Expand / collapse", "Legal page"],
    ui: "Disclosure (details/summary), footer links", prod: "app/page.tsx · app/privacy · app/data-deletion",
    outcome: "The data deletion page explains disconnecting and full account deletion.",
    setup: (T) => T.scene("new", "#/"),
    steps: [
      S("Four questions; the first is already open.", ".lk-faq"),
      S("“How do I delete my data?” answers in place.", '[data-faq="delete"]', (T) => T.click('[data-faq="delete"] summary'), { cta: "Open it" }),
      S("The footer links to Contact, Terms, Privacy, Delete your data and Instagram.", ".lk-footer__links", (T) => T.click('.lk-footer__links a[href="#/data-deletion"]'), { cta: "Delete your data" }),
      S("A short page: disconnecting, deleting the account, and removing the app from Instagram or Facebook.", ".lk-legal"),
    ],
  });

  // ── Sign up & log in ─────────────────────────────────────────────────────
  A({
    id: "signup-google", group: "auth", scene: "Visitor", title: "Sign up with Google",
    summary: "Continue with Google, pick an account, and setup opens with your name filled in and a username suggested.",
    what: ["Google and Instagram come first: one tap, no password to invent.", "The username is suggested from your Google account and stays editable in the Profile step."],
    states: ["Google account chooser (simulated)", "Profile with Name filled in"],
    ui: "Button outline ×2, divider, simulated provider screen", prod: "app/signup · auth provider config",
    outcome: "The account exists and setup opened at Step 1 of 2 with the name from Google.",
    setup: (T) => T.scene("new", "#/signup"),
    steps: [
      S("Continue with Google and Continue with Instagram sit above the email form.", "[data-providers]"),
      S("Continue with Google opens Google's account chooser (simulated).", '[data-action="google"]', async (T) => { await T.click('[data-action="google"]'); await T.$('[data-google="alex@example.com"]', 3000); }, { cta: "Continue with Google" }),
      S("Pick an account that has no Linkee page yet.", '[data-google="alex@example.com"]', async (T) => { await T.click('[data-google="alex@example.com"]'); await T.$(".lk-onb .lk-rowlist", 4000); }, { cta: "Alex Kim" }),
      S("Step 1 of 2: Name comes from Google and a username is already suggested and available.", ".lk-onb .lk-rowlist"),
    ],
  });
  A({
    id: "signup-instagram", group: "auth", scene: "Visitor", title: "Sign up with Instagram",
    summary: "One consent screen creates the account, connects Instagram and fills in your profile.",
    what: ["Instagram is both the sign-up and the connection, so comments arrive in Comments right away.", "Photo, name, bio and a username suggestion come from Instagram; a small note says so, and everything stays editable."],
    states: ["Instagram consent (simulated)", "“Creating your account and connecting @handle…”", "Profile filled in from Instagram"],
    ui: "Button outline, simulated provider screen, status line", prod: "app/api/social/instagram/callback/route.ts (sign-in)",
    outcome: "The account exists, @alex.cooks is connected, and Profile is filled in from Instagram.",
    setup: (T) => T.scene("new", "#/signup"),
    steps: [
      S("Continue with Instagram.", '[data-action="instagram"]', async (T) => { await T.click('[data-action="instagram"]'); await T.$('.lk-consent-dialog [data-consent="allow"]', 3000); }, { cta: "Continue with Instagram" }),
      S("Instagram's own screen (simulated). Linkee never sees the password.", ".lk-consent-dialog", async (T) => { await T.click('.lk-consent-dialog [data-consent="allow"]'); await T.$("[data-handoff]", 3000); }, { cta: "Allow" }),
      S("One line says what happens: the account is created and @alex.cooks is connected.", "[data-handoff]", (T) => T.$(".lk-onb", 4000)),
      S("Profile is filled in from Instagram: photo, name, bio and a username suggestion.", "[data-from-ig]"),
      S("The phone already looks like you.", ".lk-onb__aside .lk-phone"),
    ],
  });
  A({
    id: "signup-instagram-personal", group: "auth", scene: "Visitor", title: "Instagram personal account",
    summary: "Personal Instagram accounts can't sign in to Linkee; the toast says what to use instead.",
    ui: "Toast (danger)", prod: "app/api/social/instagram/callback/route.ts",
    outcome: "“…is a personal account. Use Google or email, or switch to a Professional account.” Nothing was created.",
    setup: (T) => T.scene("new", "#/signup"),
    steps: [
      S("Continue with Instagram.", '[data-action="instagram"]', async (T) => { await T.click('[data-action="instagram"]'); await T.$('.lk-consent-dialog [data-consent="switch"]', 3000); }, { cta: "Continue with Instagram" }),
      S("Switch to a personal account on Instagram's screen.", '.lk-consent-dialog [data-consent="switch"]', (T) => T.click('.lk-consent-dialog [data-consent="switch"]'), { cta: "Switch account" }),
      S("Allow…", '.lk-consent-dialog [data-consent="allow"]', async (T) => { await T.click('.lk-consent-dialog [data-consent="allow"]'); await T.$(".lk-toasts .toast", 3000); }, { cta: "Allow" }),
      S("…and the toast explains: use Google or email, or switch to a Professional account.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "claim-taken", group: "auth", scene: "Visitor", title: "Username taken → suggestion",
    summary: "A taken name explains itself and offers a one-click alternative.",
    what: ["Dead ends on the very first field kill conversion; a suggestion keeps momentum."],
    states: ["Taken", "Suggestion", "Available"],
    ui: "Filled field (label inside), error line, inline text button", prod: "lib/bio.ts (username rules) · app/signup",
    outcome: "The suggestion replaced the taken name and is available.",
    setup: (T) => T.scene("new", "#/signup"),
    steps: [
      S("Someone types a name that's already in use…", "#slug", (T) => T.type("#slug", "maya"), { cta: "Type “maya”" }),
      S("…and sees why, plus a suggested alternative right under the field.", '[data-field="slug"]', (T) => T.click("[data-suggest]"), { cta: "Use suggestion" }),
      S("One click later the field holds an available name.", '[data-field="slug"]'),
    ],
  });
  A({
    id: "claim-invalid", group: "auth", scene: "Visitor", title: "Reserved and invalid usernames",
    summary: "Reserved words and bad characters each get a specific message as you type.",
    states: ["Reserved", "Invalid characters", "Available"],
    ui: "Filled field validation", prod: "lib/bio.ts RESERVED_SLUGS + username schema",
    outcome: "Every bad input explains exactly what to change.",
    setup: (T) => T.scene("new", "#/signup"),
    steps: [
      S("Product words like “settings” are reserved so they never collide with app routes.", "#slug", (T) => T.type("#slug", "settings"), { cta: "Type “settings”" }),
      S("Only letters, numbers, dots, dashes and underscores are allowed (3–30 characters).", '[data-field="slug"]', (T) => T.type("#slug", "-maya-"), { cta: "Type “-maya-”" }),
      S("A valid, free name turns green.", '[data-field="slug"]', (T) => T.type("#slug", "alex.k"), { cta: "Type “alex.k”" }),
    ],
  });

  A({
    id: "signup-errors", group: "auth", scene: "Visitor", title: "Sign up with missing fields",
    summary: "Inline errors under each field; focus jumps to the first problem.",
    what: ["Errors sit right under the field they belong to, never in a banner far away."],
    states: ["Field errors", "Availability kept", "Focus on first error"],
    ui: "Filled fields + error lines, Button pending", prod: "app/signup/signup-form.tsx",
    outcome: "Name, email and password show what's missing; the username stays confirmed.",
    setup: (T) => T.scene("new", "#/signup?u=alex.k"),
    steps: [
      S("The username is already filled in and confirmed available.", '[data-field="slug"]'),
      S("Submitting with empty fields…", ".lk-auth [data-form] button[type=submit]", (T) => T.click(".lk-auth [data-form] button[type=submit]"), { cta: "Sign up" }),
      S("…shows a specific message under each field and moves focus to Name.", ".lk-auth [data-form] .lk-stack"),
    ],
    try: { text: "The form opens with sample data. Clear the Email field and press “Sign up”.", target: '[data-field="email"]', done: () => !!document.querySelector(".lk-auth .field-error") },
  });
  A({
    id: "signup-existing", group: "auth", scene: "Visitor", title: "Email already has an account",
    summary: "The email field explains it, and a toast offers Log in instead.",
    states: ["Pending", "Email error", "Toast with action"],
    ui: "Error line, Toast with action", prod: "app/signup/signup-form.tsx",
    outcome: "Instead of a dead end, the person is one click from logging in.",
    setup: (T) => T.scene("new", "#/signup?u=alex.k"),
    steps: [
      S("Someone signs up with an email that already has a Linkee account.", ".lk-auth [data-form]", async (T) => { await T.type("#name", "Maya Rivers"); await T.type("#email", "maya@mayarivers.studio"); await T.type("#password", "Ceramics2026"); }, { cta: "Fill the form" }),
      S("Sign up shows a pending state while it checks.", ".lk-auth [data-form] button[type=submit]", (T) => T.click(".lk-auth [data-form] button[type=submit]"), { cta: "Sign up" }),
      S("The email field says what happened, and the toast offers Log in.", '[data-field="email"]', async (T) => { await T.$(".lk-toasts .toast__action", 3000); }),
      S("“Log in” in the toast is a direct way out.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "signup-existing-provider", group: "auth", scene: "Visitor", title: "Google account that already has a page",
    summary: "Continue with Google on Sign up with an account that already exists simply logs you in.",
    what: ["No “account already exists” error for Google or Instagram: the provider already proved who you are."],
    ui: "Button outline, simulated provider screen, Toast", prod: "auth provider account linking",
    outcome: "My Page opened with “Welcome back, Maya”.",
    setup: (T) => T.scene("new", "#/signup"),
    steps: [
      S("Continue with Google.", '[data-action="google"]', async (T) => { await T.click('[data-action="google"]'); await T.$('[data-google="maya@mayarivers.studio"]', 3000); }, { cta: "Continue with Google" }),
      S("Pick Maya's account, which already has a Linkee page.", '[data-google="maya@mayarivers.studio"]', async (T) => { await T.click('[data-google="maya@mayarivers.studio"]'); await T.$("[data-canvas]", 4000); }, { cta: "Maya Rivers" }),
      S("Logged in, on My Page: “Welcome back”.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "signup-success", group: "auth", scene: "Visitor", title: "Sign up with email",
    summary: "Username, name, email and password, then the two-step setup: Profile → Design.",
    what: ["No password-strength meter: the 8-character rule is stated once under the field and only shown as an error if it's broken.", "The username field shows live availability and nothing else."],
    ui: "Filled fields (label inside), password show/hide (Button icon-only), Button pending", prod: "app/signup/signup-form.tsx → /welcome",
    outcome: "The account exists and setup opened at Step 1 of 2.",
    setup: (T) => T.scene("new", "#/signup?u=alex.k"),
    steps: [
      S("Below “or”: username (prefilled and confirmed available), name, email, password.", ".lk-auth [data-form]", async (T) => { await T.type("#name", "Alex Kim"); await T.type("#email", "alex@example.com"); await T.type("#password", "Pottery-2026"); }, { cta: "Fill the form" }),
      S("The eye button shows what you typed — handy on phones.", '[data-pw-toggle="password"]', (T) => T.click('[data-pw-toggle="password"]'), { cta: "Show password" }),
      S("Sign up.", ".lk-auth [data-form] button[type=submit]", async (T) => { await T.click(".lk-auth [data-form] button[type=submit]"); await T.$(".lk-onb", 4000); }, { cta: "Sign up" }),
      S("Setup starts at Step 1 of 2, your profile, with the live page on the right.", ".lk-onb__form"),
    ],
  });
  A({
    id: "login-error", group: "auth", scene: "Visitor", title: "Log in with the wrong password",
    summary: "One clear alert above the form; the password is selected so retyping is instant.",
    ui: "Alert (danger), filled fields", prod: "app/login/login-form.tsx",
    outcome: "The alert doesn't say which field was wrong (for security), and the password is ready to retype.",
    setup: (T) => T.scene("new", "#/login"),
    steps: [
      S("Email is remembered; the password is wrong.", "#password", (T) => T.type("#password", "wrong"), { cta: "Type a wrong password" }),
      S("Log in…", ".lk-auth [data-form] button[type=submit]", (T) => T.click(".lk-auth [data-form] button[type=submit]"), { cta: "Log in" }),
      S("…shows a single alert. It doesn't reveal whether the email exists.", "[data-form-error]", (T) => T.$("[data-form-error] .alert", 3000)),
    ],
    try: { text: "Type “wrong” as the password and log in.", target: "#password", done: () => !!document.querySelector("[data-form-error] .alert") },
  });
  A({
    id: "login-success", group: "auth", scene: "Visitor", title: "Log in as a returning creator",
    summary: "Google, Instagram or email; lands on My Page with a welcome-back note.",
    ui: "Button outline ×2, form, Toast", prod: "app/login/login-form.tsx → /dashboard/my-page",
    outcome: "My Page opened, and the Comments badge shows what's waiting.",
    setup: (T) => T.scene("new", "#/login"),
    steps: [
      S("Same layout as Sign up: Continue with Google, Continue with Instagram, or email.", "[data-providers]"),
      S("Password in, Log in.", ".lk-auth [data-form]", async (T) => { await T.type("#password", "ceramics"); await T.click(".lk-auth [data-form] button[type=submit]"); await T.$("[data-canvas]", 4000); }, { cta: "Log in" }),
      S("My Page is home. The toast says what's new since last time.", ".lk-toasts .toast"),
      S("The Comments badge counts comments waiting for you.", ".lk-nav [data-comments-badge]"),
    ],
  });

  // ── Onboarding ───────────────────────────────────────────────────────────
  A({
    id: "onb-profile", group: "onboarding", scene: "Just signed up", title: "Step 1 of 2 — your profile",
    summary: "Photo, name, username and bio as label-left rows, with the live page beside them.",
    what: ["One indicator only: “Step 1 of 2”. No progress bar repeating it.", "Rows like Instagram's Edit profile: label left, value right, one line each.", "Signed up with Instagram? The rows arrive filled in, with a note saying where they came from."],
    states: ["Photo added", "Username taken → suggestion", "Bio counter"],
    ui: "Record rows (label left), Avatar, inline inputs", prod: "components/bio/editor/profile-section.tsx",
    outcome: "Profile filled in; Design (Step 2 of 2) opened.",
    setup: (T) => T.scene("newUser", "#/welcome"),
    steps: [
      S("One line says where you are: Step 1 of 2.", "[data-step]"),
      S("Your profile as rows: Photo, Name, Username, Bio.", ".lk-onb .lk-rowlist"),
      S("Add a photo (the upload is simulated); the page on the right shows it.", '[data-action="photo"]', (T) => T.click('[data-action="photo"]'), { cta: "Add photo" }),
      S("The username shows availability as you type…", "#ob-slug", (T) => T.type("#ob-slug", "maya"), { cta: "Type “maya”" }),
      S("…and a taken one offers a free alternative.", '[data-field="ob-slug"]', (T) => T.click('[data-field="ob-slug"] [data-suggest]'), { cta: "Use suggestion" }),
      S("Write a bio; the page follows along.", "#ob-bio", (T) => T.type("#ob-bio", "Plant-based recipes & weekly meal plans."), { cta: "Write a bio" }),
      S("Continue to Design.", ".lk-onb__form button[type=submit]", async (T) => { await T.click(".lk-onb__form button[type=submit]"); await T.$('[data-look-group="template"]', 3000); }, { cta: "Continue" }),
    ],
  });
  A({
    id: "onb-design", group: "onboarding", scene: "Just signed up", title: "Step 2 of 2 — Design, then My Page",
    summary: "Real templates drawn as miniature pages, your name in each font, then Create my page.",
    what: ["Choices are shown, not described: every template is a real miniature page and every font sample is your own name.", "No first-link step: My Page's welcome line says to add your first link, right where links live."],
    states: ["Template picked", "Font picked", "My Page with the welcome line"],
    ui: "Radio cards (template, font), phone preview, Button primary", prod: "components/bio/editor/appearance-section.tsx",
    outcome: "My Page opened with the chosen template and font, and “Your page is live. Add your first link…”.",
    setup: async (T) => { await T.scene("newUser", "#/welcome"); await T.click(".lk-onb__form button[type=submit]"); await T.$('[data-look-group="template"]', 3000); },
    steps: [
      S("Templates are real pages in miniature, with your name.", '[data-look-group="template"]', (T) => T.click('[data-look="template"][data-value="midnight"]'), { cta: "Pick Midnight" }),
      S("Each font sample is your name in that font.", '[data-look-group="font"]', (T) => T.click('[data-look="font"][data-value="serif"]'), { cta: "Pick Serif" }),
      S("The phone shows exactly what visitors will see.", ".lk-onb__aside .lk-phone"),
      S("Create my page.", ".lk-onb__form button[type=submit]", async (T) => { await T.click(".lk-onb__form button[type=submit]"); await T.$("[data-welcome]", 3000); }, { cta: "Create my page" }),
      S("My Page: your page is live — add your first link, then copy your link into your Instagram bio.", "[data-welcome]"),
    ],
  });
  A({
    id: "onb-skip", group: "onboarding", scene: "Just signed up", title: "Skip for now",
    summary: "Skipping lands on My Page with whatever is filled in; the page shows what to add next.",
    what: ["Nothing blocks reaching My Page. The page is already live, and its empty spots (“Add a short bio”, “+ Add”) work as the to-do list."],
    ui: "Button ghost", prod: "New in prototype",
    outcome: "My Page opened with the welcome line.",
    setup: (T) => T.scene("newUser", "#/welcome"),
    steps: [
      S("“Skip for now” is always in the corner.", '[data-action="skip"]', async (T) => { await T.click('[data-action="skip"]'); await T.$("[data-canvas]", 3000); }, { cta: "Skip" }),
      S("The page itself shows what's missing. Click any part to fill it in.", "[data-canvas]"),
    ],
  });

  // ── Public page ──────────────────────────────────────────────────────────
  A({
    id: "public-click", group: "public", scene: "Visitor on Maya's page", title: "A visitor taps a link",
    summary: "The tap goes through /go/<id>, the click is counted, then a 302 redirect.",
    what: ["Counting happens on the server redirect, so it works without cookies or scripts on the page."],
    states: ["Counting", "Recorded +1", "Redirect", "Destination"],
    ui: "Page renderer (same as My Page)", prod: "app/[slug]/page.tsx · app/go/[linkId]/route.ts",
    outcome: "The click was counted — it shows in Analytics.",
    setup: (T) => T.scene("maya", "#/maya"),
    steps: [
      S("This is linkee.bio/maya as visitors see it.", ".lk-bio__inner"),
      S("A visitor taps “Shop the spring collection”.", '[data-bio-link="l1"]', (T) => T.click('[data-bio-link="l1"]'), { cta: "Tap the link" }),
      S("The redirect counts the click, then sends them to the creator's site.", ".lk-redirect", (T) => T.wait(1500)),
      S("Outside Linkee now. The creator sees the click in Analytics.", ".lk-redirect__site"),
    ],
    try: { text: "Tap any link on the page.", target: ".lk-bio__links", done: () => !!document.querySelector(".lk-redirect") },
  });
  A({
    id: "public-referral", group: "public", scene: "Visitor on Maya's page", title: "“Get yours like Maya”",
    summary: "The footer of every page invites visitors to sign up; Sign up says who invited them.",
    what: ["Every page is an invitation. Sign-ups through it are Maya's referrals: she earns 20% of every payment they make, for up to 24 months."],
    ui: "Page footer link, Sign up note", prod: "app/[slug]/page.tsx · app/signup (ref)",
    outcome: "Sign up opened with “Invited by Maya Rivers”.",
    setup: (T) => T.scene("maya", "#/maya", (s) => { s.signedIn = false; }),
    steps: [
      S("At the bottom of the page: “Get yours like Maya Rivers”.", "[data-bio-badge]", async (T) => { await T.click("[data-bio-badge]"); await T.$("[data-invited]", 3000); }, { cta: "Get yours" }),
      S("Sign up shows a quiet “Invited by Maya Rivers”.", "[data-invited]"),
    ],
  });
  A({
    id: "public-owner", group: "public", scene: "Pro creator", title: "Owner viewing their own page",
    summary: "Logged-in owners get an Edit page shortcut; visitors don't.",
    ui: "Button tertiary sm", prod: "app/[slug]/page.tsx",
    outcome: "One click back to My Page.",
    setup: (T) => T.scene("maya", "#/maya"),
    steps: [
      S("Only the owner sees Edit page in the corner.", '.lk-public a[href="#/app/page"]', async (T) => { await T.click('.lk-public a[href="#/app/page"]'); await T.$("[data-canvas]", 3000); }, { cta: "Edit page" }),
      S("Back on My Page, where the page itself is the editor.", "[data-canvas]"),
    ],
  });
  A({
    id: "public-unclaimed", group: "public", scene: "Visitor", title: "Visit an unclaimed username",
    summary: "An empty address becomes a sign-up opportunity, with one primary Claim button.",
    ui: "Empty state, Button primary", prod: "app/[slug]/not-found.tsx",
    outcome: "Sign up opened with the visited name as the username.",
    setup: (T) => T.scene("new", "#/newcreator"),
    steps: [
      S("linkee.bio/newcreator doesn't exist yet — and says it could be yours.", ".lk-notfound .lk-empty"),
      S("Claim it goes to Sign up with the username filled in.", ".lk-notfound a.button", async (T) => { await T.click(".lk-notfound a.button"); await T.$("#slug", 3000); }, { cta: "Claim it" }),
      S("Username prefilled and available.", '[data-field="slug"]'),
    ],
  });
  A({
    id: "public-hidden", group: "public", scene: "Visitor, page hidden", title: "Visit a hidden page",
    summary: "When the creator hides their page, visitors see “This page isn't available”.",
    ui: "Empty state", prod: "Published toggle (components/bio/editor/settings-section.tsx)",
    outcome: "Nothing about the creator leaks while the page is hidden.",
    setup: (T) => T.scene("maya", "#/maya", (s) => { s.user.published = false; s.signedIn = false; }),
    steps: [S("Same address, but the creator turned the page off in Settings.", ".lk-notfound .lk-empty")],
  });

  // ── My Page ──────────────────────────────────────────────────────────────
  A({
    id: "page-welcome", group: "page", scene: "Just finished setup", title: "“Your page is live”",
    summary: "One line after setup: the page is live, add your first link, copy your link into your Instagram bio.",
    what: ["Replaces the old setup checklist and the first-link step of onboarding: links are added here, where they live.", "Copying the link is the one next step that matters, so it's the only button."],
    states: ["Notice", "Copied → notice gone"],
    ui: "Inline status row, Button primary sm, Button icon-only", prod: "New in prototype",
    outcome: "Link copied and the notice went away.",
    setup: (T) => T.scene("newUser", "#/app/page", (s) => { s.setup.welcome = true; }),
    steps: [
      S("Right after setup, one line says the page is live and what to do next.", "[data-welcome]"),
      S("Copy link puts linkee.bio/<username> on the clipboard and clears the notice.", '[data-welcome] [data-action="copy"]', (T) => T.click('[data-welcome] [data-action="copy"]'), { cta: "Copy link" }),
      S("The address stays above the page, with its own Copy button.", ".lk-address"),
    ],
  });
  A({
    id: "page-canvas", group: "page", scene: "Pro creator", title: "Your page at real phone size",
    summary: "My Page shows your page in a phone with a real phone's proportions; it scrolls inside, like on a phone.",
    what: ["The page is laid out at a real 375px phone width and scaled to fit, so titles break exactly where visitors' phones break them.", "Traffic numbers aren't here: Views and Clicks live on Analytics. The line under the page only says how to edit."],
    ui: "Phone frame (product-only), bio page renderer in edit mode", prod: "components/bio/phone-frame.tsx",
    outcome: "The whole page, phone-shaped, with every part editable.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Your page, phone-shaped. Scroll inside it to reach the bottom.", "[data-canvas]"),
      S("Under the page: Publish, and one hint — tap anything to edit it, drag links to reorder.", "[data-note]"),
    ],
  });
  A({
    id: "page-copy", group: "page", scene: "Pro creator", title: "Open or copy your page link",
    summary: "The address above the page opens it; the button next to it copies it.",
    what: ["One home for the link instead of a URL pill on every screen. The top bar only navigates."],
    ui: "Link, Button icon-only, Toast", prod: "components/bio/copy-link-button.tsx",
    outcome: "Copied, with the address in the toast.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Your address sits right above your page. Clicking it opens the public page.", ".lk-address__link"),
      S("Copy puts linkee.bio/maya on the clipboard.", '.lk-address [data-action="copy"]', (T) => T.click('.lk-address [data-action="copy"]'), { cta: "Copy" }),
      S("Copied.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "page-add-link", group: "page", scene: "Pro creator", title: "Add a link",
    summary: "Tap the dashed “+ Add” under your links: it turns into a “Paste a link” field. Paste, Enter — the link is on the page with its title filled in.",
    what: ["No dialog and no second field: the title fills itself in from the address, and you can retype it right on the page.", "New links land at the bottom, right above “+ Add”, with a brief highlight. Nothing is live until Publish, right under the page.", "Tapping away with an address also adds it; tapping away from an empty field just closes it."],
    states: ["Field", "Added + highlight", "Unpublished changes", "Live"],
    ui: "Inline URL field in the dashed button, Toast", prod: "components/bio/editor/links-section.tsx",
    outcome: "The link is on the page; Publish puts it live.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("“+ Add” sits under your links. Tap it.", '[data-edit="add"]', (T) => T.click('[data-edit="add"]'), { cta: "Add" }),
      S("It's now a field. Paste the address, press Enter.", "#add-url", async (T) => { await T.type("#add-url", "etsy.com/shop/mayarivers"); await T.key("Enter", { target: "#add-url" }); await T.$(draftState, 3000); }, { cta: "Paste + Enter" }),
      S("It's on the page as “Etsy shop”. Under the page: “Unpublished changes” and Publish.", "[data-publish]", async (T) => { await T.click(publishBtn); await published(T); }, { cta: "Publish", doing: "Publishing…" }),
      S("Live — the toast links to your page.", ".lk-toasts .toast"),
    ],
    try: { text: "Tap “+ Add”, paste any web address, press Enter, then Publish.", target: '[data-edit="add"]', done: () => L.state.saved.links.length > 5 },
  });
  A({
    id: "page-add-invalid", group: "page", scene: "Pro creator", title: "Add a link with a bad URL",
    summary: "Text that isn't an address shows an error right under the field, and the field stays open; the error clears as you fix it.",
    ui: "Inline URL field + error", prod: "lib/bio.ts normalizeUrl",
    outcome: "Esc closed the field and nothing was added.",
    setup: async (T) => { await T.scene("maya", "#/app/page"); await T.click('[data-edit="add"]'); },
    steps: [
      S("Text that isn't an address can't be added. The field stays open and says why.", "[data-add-editor]", async (T) => { await T.type("#add-url", "my shop"); await T.key("Enter", { target: "#add-url" }); await T.$("#add-err:not(:empty)", 2000); }, { cta: "Type “my shop” + Enter" }),
      S("Fixing it clears the error immediately.", "[data-add-editor]", (T) => T.type("#add-url", "mayarivers.studio/gift-cards"), { cta: "Fix it" }),
      S("Changed your mind? Empty it and tap elsewhere (or press Esc): it closes and nothing is added.", "[data-add-editor]", async (T) => { await T.type("#add-url", ""); await T.click("#bio-name"); await T.until(() => !L.$("[data-add-editor]"), 2000); }, { cta: "Empty + tap away" }),
      S("The page is as it was.", '[data-edit="add"]'),
    ],
  });
  A({
    id: "page-edit-link", group: "page", scene: "Pro creator", title: "Edit a link",
    summary: "Tap a link: it turns into its own editor in place — Title as the button text, URL under it, with Show on page and Delete beside it.",
    what: ["No dialog: you edit the link where it sits on the page, in the page's own font.", "Every keystroke is in the draft. Enter, Esc or tapping elsewhere closes it; Esc also puts the link back as it was.", "Click counts are on Analytics, not here."],
    states: ["Link", "Editing", "Bad URL", "Unpublished changes"],
    ui: "Inline editor in the link button: text fields, icon toggle, icon Button", prod: "components/bio/editor/links-section.tsx",
    outcome: "The new title is on the page, waiting for Publish.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Tap a link.", '[data-edit-link="l2"]', (T) => T.click('[data-edit-link="l2"]'), { cta: "Tap the link" }),
      S("It opens in place: Title on top, URL under it. Rename it.", "#le-title", (T) => T.type("#le-title", "Studio notes — read the latest issue"), { cta: "Rename it" }),
      S("Something that isn't an address shows an error and the editor stays open.", "#le-url", async (T) => { await T.type("#le-url", "studio notes"); await T.key("Enter", { target: "#le-url" }); await T.$("#le-err:not(:empty)", 2000); }, { cta: "Break the URL" }),
      S("Fix it, then Enter closes the editor.", "#le-url", async (T) => { await T.type("#le-url", "mayarivers.substack.com"); await T.key("Enter", { target: "#le-url" }); await T.until(() => !L.$("[data-link-editor]"), 2000); }, { cta: "Fix + Enter" }),
      S("Renamed, and marked as an unpublished change.", '[data-edit-link="l2"]'),
    ],
  });
  A({
    id: "page-hide-link", group: "page", scene: "Pro creator", title: "Hide or show a link",
    summary: "Hidden links stay on your page, dimmed; the eye in the link's editor shows or hides it.",
    what: ["Seasonal links (a market, a sale) get turned on and off more often than they get deleted."],
    ui: "Inline link editor, icon toggle (eye)", prod: "components/bio/editor/links-section.tsx",
    outcome: "“Holiday market” is visible on your page.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("“Holiday market” is hidden: dimmed with an eye icon here, absent for visitors. Tap it.", '[data-edit-link="l5"]', (T) => T.click('[data-edit-link="l5"]'), { cta: "Tap it" }),
      S("Under the URL, the eye is Show on page. Turn it on.", '[data-le="visible"]', (T) => T.click('[data-le="visible"]'), { cta: "Show it" }),
      S("Tap anywhere else to close it, then Publish.", publishBtn, async (T) => { await T.click(publishBtn); await published(T); }, { cta: "Publish", doing: "Publishing…" }),
      S("It's no longer dimmed, and visitors see it.", '[data-edit-link="l5"]'),
    ],
  });
  A({
    id: "page-reorder", group: "page", scene: "Pro creator", title: "Reorder links",
    summary: "Drag a link on the page (press and hold on phones), or focus it and press Alt+↑/↓.",
    what: ["Every move offers Undo in a toast, so there's nothing to confirm. Keyboard moves are announced to screen readers."],
    states: ["Dragging", "Moved + Undo", "Keyboard move"],
    ui: "Draggable buttons, Toast with action, live region", prod: "components/bio/editor/links-section.tsx",
    outcome: "“Book a wheel class” moved up, back, then up one with the keyboard.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Drag a link to move it. “Book a wheel class” goes up two places.", '[data-edit-link="l4"]', (T) => T.drag('[data-edit-link="l4"]', '[data-edit-link="l2"]'), { cta: "Drag it up", doing: "Dragging…" }),
      S("The toast offers Undo.", toastUndo, (T) => T.click(toastUndo), { cta: "Undo" }),
      S("Back where it was. From the keyboard: focus a link and press Alt+↑.", '[data-edit-link="l4"]', async (T) => { (await T.$('[data-edit-link="l4"]')).focus(); await T.key("ArrowUp", { alt: true, target: '[data-edit-link="l4"]' }); }, { cta: "Press Alt+↑" }),
      S("Moved up one, with Undo. Screen readers hear “Moved to position 3 of 5.”", '[data-edit-link="l4"]'),
    ],
    try: { text: "Drag any link up or down on the page (on a phone, press and hold first).", target: '[data-edit-link="l4"]', done: () => L.state.page.links.map((l) => l.id).join() !== "l1,l2,l3,l4,l5" },
  });
  A({
    id: "page-delete-undo", group: "page", scene: "Pro creator", title: "Delete a link, then undo",
    summary: "The trash in a link's editor removes it at once; the toast offers Undo instead of a confirm dialog.",
    what: ["Reversible actions shouldn't interrupt. Undo is faster and safer than “Are you sure?”"],
    ui: "Inline link editor, icon Button, Toast with action", prod: "components/bio/editor/links-section.tsx",
    outcome: "The link came back in its original position.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Tap the link…", '[data-edit-link="l3"]', (T) => T.click('[data-edit-link="l3"]'), { cta: "Tap it" }),
      S("…the trash under its URL deletes it.", '[data-le="delete"]', (T) => T.click('[data-le="delete"]'), { cta: "Delete" }),
      S("Gone from the page — and the toast offers Undo.", toastUndo, (T) => T.click(toastUndo), { cta: "Undo" }),
      S("Back where it was.", '[data-edit-link="l3"]'),
    ],
  });
  A({
    id: "page-profile", group: "page", scene: "Pro creator", title: "Change photo, name or bio",
    summary: "Name and bio are typed right on the page. Tapping the photo opens the file picker; the × on it removes it, with Undo.",
    what: ["No dialog: the name and bio on the page are the fields, in the page's own font. Enter in the name moves to the bio; Esc puts a field back.", "One tap on the photo, one pick, done. A counter shows up only near the length limit.", "Everything lands in the draft as you go; Publish puts it live."],
    states: ["Photo changed", "Photo removed + Undo", "Typing", "Unpublished changes"],
    ui: "Avatar button with camera badge, file picker, × icon Button, inline text fields, Toast with action", prod: "components/bio/editor/profile-section.tsx",
    outcome: "A new photo and bio on the page, waiting for Publish.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Tap the photo: your file picker opens.", '[data-edit="photo"]', (T) => T.click('[data-edit="photo"]'), { cta: "Tap the photo" }),
      S("Pick one and it's your photo.", '.lk-picker [data-file="f4"]', (T) => T.click('.lk-picker [data-file="f4"]'), { cta: "Pick a photo" }),
      S("The × on the photo removes it, with Undo in the toast.", '[data-edit="photo-remove"]', async (T) => { await T.click('[data-edit="photo-remove"]'); await T.click(toastBtn("Undo")); }, { cta: "Remove + Undo" }),
      S("Tap the bio and type — it's the text on your page.", "#bio-bio", (T) => T.type("#bio-bio", "Ceramics & slow mornings. Spring drop is live — first Fridays, 10am PT."), { cta: "Edit bio" }),
      S("Already in the draft: Publish is waiting under the page.", draftState),
    ],
  });
  A({
    id: "page-cancel", group: "page", scene: "Pro creator", title: "Discard puts it back",
    summary: "Discard under the page drops every unpublished change — typing, links, Design. Esc in a field or a link's editor puts just that one back.",
    what: ["One page-wide draft, like production: try things freely, publish once.", "Discard has Undo, so it doesn't need a confirmation."],
    states: ["Unpublished changes", "Discarded + Undo"],
    ui: "Inline fields, Button ghost, Toast with action", prod: "components/bio/editor/bio-editor.tsx",
    outcome: "The page is back to what visitors see.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Retype your name — it's in the draft as you type.", "#bio-name", (T) => T.type("#bio-name", "Maya R."), { cta: "Type a name" }),
      S("Try a new template: Design applies as you pick. × closes it.", '[data-action="design"]', async (T) => { await T.click('[data-action="design"]'); await T.click('[data-look="template"][data-value="midnight"]'); await T.click(".lk-sheet--design [data-modal-close]"); await T.$(draftState, 3000); }, { cta: "Pick Midnight" }),
      S("Discard drops every unpublished change.", '[data-publish] [data-action="discard"]', (T) => T.click('[data-publish] [data-action="discard"]'), { cta: "Discard" }),
      S("Back to the live page; the toast offers Undo.", "[data-canvas]"),
    ],
  });
  A({
    id: "page-socials", group: "page", scene: "Pro creator", title: "Social icons",
    summary: "Tap the icons under your links: a list opens right there — each icon with its address and ×, and a button for every network left.",
    what: ["No dialog: the list opens under the icons and the icons update as you type.", "The networks you can still add are all visible as buttons, not a menu. Removing one offers Undo.", "Tapping elsewhere or Esc closes it."],
    states: ["Closed", "Open", "Added", "Removed + Undo"],
    ui: "Inline list: icon, text field, × icon Button; icon Buttons to add; Toast with action", prod: "components/bio/editor/social-section.tsx",
    outcome: "An X icon now sits under the links; TikTok is gone.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Tap the icons under your links.", '[data-edit="socials"]', (T) => T.click('[data-edit="socials"]'), { cta: "Tap the icons" }),
      S("Every network you haven't added is a button. Pick X.", '[data-soc-add="x"]', (T) => T.click('[data-soc-add="x"]'), { cta: "Add X" }),
      S("Paste the profile address; the icon appears as you type.", "#soc-x", (T) => T.type("#soc-x", "x.com/mayamakes"), { cta: "Paste address" }),
      S("× removes one, with Undo in the toast.", '[data-soc-remove="tiktok"]', (T) => T.click('[data-soc-remove="tiktok"]'), { cta: "Remove TikTok" }),
      S("Tap anywhere else (or press Esc) to close the list.", "[data-soc-editor]", async (T) => { await T.click("#bio-name"); await T.until(() => !L.$("[data-soc-editor]"), 2000); }, { cta: "Tap away" }),
      S("Already in the draft, waiting for Publish.", draftState),
    ],
  });
  A({
    id: "page-appearance", group: "page", scene: "Pro creator", title: "Design: Template, Font, Corners, Button style",
    summary: "Design opens one sheet where every choice is drawn: real miniature pages for templates, your name in each font, button outlines for Corners, real buttons for Button style. Every pick applies at once.",
    what: ["Choices are shown, not described: templates are your own page (name, photo, links) rendered by the same renderer as the public page.", "A template is a complete look — background art, colors, font, corners and button style — and each part can be changed after.", "No Save: picks go straight into the draft. Close with ×, Esc or a tap outside; Discard under the page puts it all back."],
    ui: "Modal (sheet), radio groups with visual samples (Template grid, Font cards, Corners, Button style), swatches", prod: "components/bio/editor/appearance-section.tsx",
    outcome: "A completely different look, already in the draft.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Design is one button above the page.", '[data-action="design"]', (T) => T.click('[data-action="design"]'), { cta: "Design" }),
      S("Templates are real miniature pages in your name. Pick Pop — the page behind changes at once.", '[data-look="template"][data-value="pop"]', (T) => T.click('[data-look="template"][data-value="pop"]'), { cta: "Pop" }),
      S("Each font writes your name. Pick Rounded.", '[data-look="font"][data-value="rounded"]', (T) => T.click('[data-look="font"][data-value="rounded"]'), { cta: "Rounded" }),
      S("Corners are drawn as buttons. Pick Pill, then the Outline button style.", '[data-look-group="corners"]', async (T) => { await T.click('[data-look="corners"][data-value="pill"]'); await T.click('[data-look="buttonStyle"][data-value="outline"]'); }, { cta: "Pill + Outline" }),
      S("Nothing to save: × closes it, and the new look is in the draft.", ".lk-sheet--design [data-modal-close]", async (T) => { await T.click(".lk-sheet--design [data-modal-close]"); await T.$(draftState, 3000); }, { cta: "Close" }),
    ],
  });
  A({
    id: "page-colors", group: "page", scene: "Pro creator", title: "Background color or gradient",
    summary: "Solid and Gradient swatches sit right in Design, plus “Template default” and a custom color.",
    what: ["Text and buttons pick a readable color for the background automatically."],
    ui: "Tabs (segmented), swatch Buttons, color input", prod: "components/bio/editor/appearance-section.tsx",
    outcome: "A gradient background, then back to the template's own.",
    setup: async (T) => { await T.scene("maya", "#/app/page"); await T.click('[data-action="design"]'); },
    steps: [
      S("Switch the swatches to Gradient.", '[data-seg="bgMode"][data-value="gradient"]', (T) => T.click('[data-seg="bgMode"][data-value="gradient"]'), { cta: "Gradient" }),
      S("Pick the night gradient; text turns light by itself.", ".lk-swatches", (T) => T.click('.lk-swatch[data-bg^="linear-gradient(180deg, #0b1020"]'), { cta: "Pick it" }),
      S("“Template default” (dashed) goes back to the template's own background.", ".lk-swatch--default", (T) => T.click(".lk-swatch--default"), { cta: "Template default" }),
      S("Done: × closes Design.", ".lk-sheet--design [data-modal-close]", async (T) => { await T.click(".lk-sheet--design [data-modal-close]"); await T.until(() => !L.$(".lk-sheet--design"), 2000); }, { cta: "Close" }),
    ],
  });
  A({
    id: "page-publish", group: "page", scene: "Pro creator", title: "Publish",
    summary: "Publish sits right under the page. Until you press it, visitors keep seeing the last published version.",
    what: ["Every edit on the page is a draft the moment you make it; Publish makes it live.", "On phones Publish floats above the tab bar (and steps aside while you type)."],
    states: ["Everything is live (Publish off)", "Unpublished changes", "Publishing…", "Updated + View"],
    ui: "Button primary (pending), Toast with action", prod: "components/bio/editor/bio-editor.tsx",
    outcome: "Your page shows the new title.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Nothing to publish: “Everything is live”.", "[data-publish]"),
      S("Rename a link…", '[data-edit-link="l1"]', async (T) => { await T.click('[data-edit-link="l1"]'); await T.type("#le-title", "Spring collection — new"); await T.key("Enter", { target: "#le-title" }); await T.$(draftState, 3000); }, { cta: "Rename a link" }),
      S("…Publish lights up.", publishBtn, async (T) => { await T.click(publishBtn); await published(T); }, { cta: "Publish", doing: "Publishing…" }),
      S("Live. View opens your page.", ".lk-toasts .toast", async (T) => { await T.click(toastBtn("View")); await T.$(".lk-public", 3000); }, { cta: "View" }),
      S("Visitors see the new title.", ".lk-public .lk-bio__links"),
    ],
  });

  // ── Comments ─────────────────────────────────────────────────────────────
  A({
    id: "comments-connect", group: "comments", scene: "Just signed up", title: "Connect Instagram",
    summary: "A permission primer, Instagram's own screen, then comments arrive.",
    what: ["The primer explains what Linkee can do before the person leaves the app, which cuts drop-off on the provider screen.", "Linkee never sees the password — the consent screen belongs to Instagram."],
    states: ["Empty state", "Primer", "Provider consent", "Finishing…", "Connected"],
    ui: "Empty state, Modal, Toast", prod: "app/api/social/instagram/connect + callback/route.ts",
    outcome: "Instagram is connected and the first comments are on the Comments page.",
    setup: (T) => T.scene("newUser", "#/app/comments"),
    steps: [
      S("Before connecting, Comments explains what it's for.", '[data-action="connect"]', (T) => T.click('[data-action="connect"]'), { cta: "Connect Instagram" }),
      S("The primer lists exactly what Linkee will be able to do.", ".modal__dialog", (T) => T.click(btn1), { cta: "Continue to Instagram" }),
      S("This is Instagram's screen (simulated): account, permissions, Allow.", ".lk-consent", (T) => T.click('[data-consent="allow"]'), { cta: "Allow" }),
      S("Back in Linkee: a short “Finishing…” then a success toast.", ".lk-toasts", (T) => T.$("[data-comments] [data-cmt]", 5000)),
      S("Your recent post opens on its own: who commented, and a reply box under each comment.", "[data-hub]"),
    ],
  });
  A({
    id: "comments-connect-cancel", group: "comments", scene: "Just signed up", title: "Cancel on Instagram's screen",
    summary: "Backing out on Instagram returns to Linkee with nothing changed.",
    ui: "Toast", prod: "app/api/social/instagram/callback/route.ts (access_denied)",
    outcome: "“Instagram connection was cancelled. Nothing was connected.” — same copy as production.",
    setup: (T) => T.scene("newUser", "#/app/comments"),
    steps: [
      S("Start connecting…", '[data-action="connect"]', async (T) => { await T.click('[data-action="connect"]'); await T.click(btn1); }, { cta: "Connect" }),
      S("…then press Cancel on Instagram.", '[data-consent="cancel"]', (T) => T.click('[data-consent="cancel"]'), { cta: "Cancel" }),
      S("Linkee says nothing was connected, and the empty state is unchanged.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "comments-connect-personal", group: "comments", scene: "Just signed up", title: "Connect a personal account",
    summary: "Personal Instagram accounts can't use the API; the error explains how to switch.",
    ui: "Toast (danger)", prod: "app/api/social/instagram/callback/route.ts",
    outcome: "The message tells the creator exactly what to change in the Instagram app.",
    setup: (T) => T.scene("newUser", "#/app/comments"),
    steps: [
      S("Start connecting…", '[data-action="connect"]', async (T) => { await T.click('[data-action="connect"]'); await T.click(btn1); }, { cta: "Connect" }),
      S("“Not you?” switches to a personal account on Instagram's screen.", '[data-consent="switch"]', (T) => T.click('[data-consent="switch"]'), { cta: "Switch account" }),
      S("Allow with the personal account…", '[data-consent="allow"]', (T) => T.click('[data-consent="allow"]'), { cta: "Allow" }),
      S("…and Linkee explains: switch to a Professional account, then connect again.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "comments-overview", group: "comments", scene: "Pro creator", title: "Your posts and who commented",
    summary: "Posts on the left; the open post shows every comment under it, and each waiting comment already has its reply box with an AI draft.",
    what: ["Post-first: comments only make sense next to the post they're on, so Comments is organized by post.", "No clicking into comments one by one: every waiting comment shows its reply box right under it, the way Instagram nests replies.", "The line at the top counts what's waiting across all posts, so nothing hides behind the one you're looking at."],
    states: ["Post list", "Comments · N waiting", "Reply box per comment", "Post all"],
    ui: "Post list (rail), post header, comment list, inline reply boxes, Button primary (Post all)", prod: "components/comments/comment-card.tsx",
    outcome: "You've seen the moon jar post, every waiting comment with its draft, and Post all — without opening anything.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Your account, how many people are waiting across all your posts, and whether Auto-reply is on.", "[data-total]"),
      S("Your posts. Each says how many people are waiting on it.", "[data-rail]"),
      S("The open post: the photo, the caption and where it's live.", ".lk-posthead"),
      S("“Comments · 4 waiting”, the category tabs, and Post all.", "[data-bar]"),
      S("Every waiting comment has its reply box right under it, already holding an AI draft.", "[data-comments]"),
    ],
  });
  A({
    id: "comments-ai-drafts", group: "comments", scene: "Pro creator", title: "AI drafts for every comment",
    summary: "Open a post and Linkee writes an AI draft into every waiting comment's reply box, one after another. Read down the list, press Post.",
    what: ["The time saver: no clicking each comment and asking for a draft. Drafts are written for the whole post as soon as it opens.", "Each draft streams into its own box with a small “AI draft” label, so the creator stays the author and can edit before posting.", "Posting moves the cursor to the next waiting box."],
    states: ["Writing AI drafts… 2 of 4", "AI draft label", "Posting…", "Replied"],
    ui: "Status line (aria-live), inline TextArea per comment, Button (Post)", prod: "lib/ai/replies.ts · components/comments/comment-card.tsx",
    outcome: "Hannah's reply is posted under her comment, labeled AI draft; the next box is ready.",
    setup: (T) => T.scene("maya", "#/app/comments"),
    steps: [
      S("As the post opens, Linkee writes a draft for each person waiting — the line under the title counts them.", "[data-status]", (T) => draftsReady(T), { doing: "Writing AI drafts…" }),
      S("Every box now holds its own draft, written from that person's comment and the post.", row("k4")),
      S("Hannah's draft is labeled “AI draft”. Add a line…", replyBox("k1"), (T) => T.type(replyBox("k1"), " See you Friday!", { clear: false }), { cta: "Add a line" }),
      S("…and Post.", postBtn("k1"), (T) => T.click(postBtn("k1")), { cta: "Post", doing: "Posting…" }),
      S("Replied — her reply sits under her comment with its “AI draft” label. The next box is ready.", `${row("k1")} .lk-c__sub--you`),
    ],
    try: { text: "Read a draft, adjust it if you like, then press Post under that comment.", target: "[data-comments]", done: () => L.state.convos.some((c) => c.events.some((e) => e.ai && e.age === "now")) },
  });
  A({
    id: "comments-post-all", group: "comments", scene: "Pro creator", title: "Post all",
    summary: "Post all posts every ready draft on this tab at once, after one inline confirm. Each comment shows its own progress.",
    what: ["Busy posts get the same questions many times. Post all turns a page of drafts into replies in one press, and each one still reads as personal.", "Nothing goes out unseen: it posts the drafts you can see on this tab, skips empty boxes, and asks “Post 3 replies?” right in the bar — no dialog.", "Each comment says Posting… then Replied, so you can watch it happen."],
    states: ["Post all N", "Post N replies?", "Posting 2 of 3…", "Replied", "N replies posted"],
    ui: "Button primary, inline confirm (Button ghost + primary), per-row status, Toast", prod: "lib/ai/replies.ts (batch)",
    outcome: "Three replies posted at once; Priya was skipped, so the post is caught up.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Every draft is editable in place. Add a line to Marco's.", replyBox("k4"), (T) => T.type(replyBox("k4"), " Happy to tell you when a big one is ready!", { clear: false }), { cta: "Edit Marco's" }),
      S("Priya doesn't need an answer. Skip her.", skipBtn("k9"), (T) => T.click(skipBtn("k9")), { cta: "Skip" }),
      S("Post all counts the drafts ready to go on this tab.", bulkBtn, (T) => T.click(bulkBtn), { cta: "Post all 3" }),
      S("The confirm sits right in the bar: “Post 3 replies?”", "[data-bulk]", (T) => T.click('[data-action="bulk-post"]'), { cta: "Post", doing: "Posting…" }),
      S("Each comment shows Posting…, then Replied, one after another.", "[data-comments]", (T) => T.until(() => !L.$('[data-bulk] [role="status"]'), 9000), { doing: "Posting…" }),
      S("All caught up on this post; the next post with people waiting is one click away.", ".lk-hub__next"),
    ],
    try: { text: "Press Post all, then Post in the bar.", target: bulkBtn, done: () => L.state.convos.filter((c) => c.events.some((e) => e.type === "REPLY" && e.age === "now")).length >= 2 },
  });
  A({
    id: "comments-post-all-retry", group: "comments", scene: "Pro creator · one reply refused", title: "Post all, one reply fails → Retry",
    summary: "If Instagram refuses one reply, the rest still post; that comment says so with Retry right under it.",
    what: ["One failure never blocks the others, and it's shown on the comment it belongs to, not in a far-away banner.", "Retry sends just that reply again."],
    states: ["Posting…", "Instagram didn't accept this reply · Retry", "N posted, 1 didn't go through", "Replied"],
    ui: "Inline error with text Button, Toast (warning)", prod: "lib/instagram-comments.ts (reply errors)",
    outcome: "Three replies posted at once; Marco's went through on Retry.",
    setup: async (T) => { await T.scene("maya", "#/app/comments", (s) => { s.sim.replyFails = true; }); await draftsReady(T); },
    steps: [
      S("Post all…", bulkBtn, async (T) => { await T.click(bulkBtn); await T.click('[data-action="bulk-post"]'); await T.until(() => !L.$('[data-bulk] [role="status"]'), 9000); }, { cta: "Post all → Post", doing: "Posting…" }),
      S("Instagram refused one. The toast says so, and the comment explains with Retry.", `[data-rb="k4"] [data-post-error]`),
      S("Retry sends just this one.", retryBtn("k4"), async (T) => { await T.click(retryBtn("k4")); await T.$(`${row("k4")} [data-answer="Replied"]`, 4000); }, { cta: "Retry", doing: "Posting…" }),
      S("Replied.", row("k4")),
    ],
  });
  A({
    id: "comments-post-all-cancel", group: "comments", scene: "Pro creator", title: "Post all, then change your mind",
    summary: "Cancel in the bar's confirm posts nothing; every draft stays in its box.",
    what: ["Post all is never a commitment: nothing goes out until Post in the confirm."],
    ui: "Inline confirm, Button ghost", prod: "lib/ai/replies.ts (batch)",
    outcome: "Nothing was posted; all four drafts are still waiting.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Post all asks first.", bulkBtn, (T) => T.click(bulkBtn), { cta: "Post all 4" }),
      S("Cancel sends nothing.", '[data-action="bulk-cancel"]', (T) => T.click('[data-action="bulk-cancel"]'), { cta: "Cancel" }),
      S("Every draft is still in its box, waiting.", "[data-comments]"),
    ],
  });
  A({
    id: "comments-show-more", group: "comments", scene: "Pro creator · busy post", title: "A busy post: 20 at a time",
    summary: "With dozens waiting, the first 20 comments show with their drafts; “Show 20 more” reveals the next ones.",
    what: ["A long post stays readable: 20 reply boxes is a screenful you can scan and post in one go.", "Drafts keep being written down the list while you read the first ones.", "Post all only counts what's on screen, so revealing more is how you decide to include them."],
    states: ["First 20", "Writing AI drafts… n of 30", "Show 10 more", "All 30"],
    ui: "Button tertiary (Show more)", prod: "components/comments/comment-list.tsx",
    outcome: "All 30 waiting comments are on screen.",
    setup: (T) => T.scene("maya", "#/app/comments", (s) => { for (let i = 0; i < 26; i++) s.convos.push(L.makeConvo(`busy${i}`, `${BUSY_PEOPLE[i % BUSY_PEOPLE.length]}${i}`, "p1", [{ type: "COMMENT", text: BUSY_TEXTS[i % BUSY_TEXTS.length], age: `${i + 4}h` }])); }),
    steps: [
      S("30 people are waiting on the moon jar post. Linkee drafts down the list, one after another.", "[data-status]"),
      S("The first 20 are on screen. The rest wait behind one button.", "[data-more]", (T) => T.click('[data-action="show-more"]'), { cta: "Show 10 more" }),
      S("The next ones appear, each with its own reply box.", row("busy25")),
    ],
  });
  A({
    id: "comments-own-reply", group: "comments", scene: "Pro creator", title: "Write your own reply",
    summary: "Type over the AI draft in any box and Post (or ⌘↵). The reply is yours, with no AI label.",
    what: ["Every box is a normal reply field: clear the draft and it's your own words.", "Posting is what answers a comment; it collapses to the comment and your reply, marked Replied."],
    states: ["AI draft", "Your words", "Posting…", "Replied"],
    ui: "Inline TextArea, Button (Post)", prod: "components/comments/comment-card.tsx",
    outcome: "Lucia got your own answer under her comment.",
    setup: (T) => scenePost(T, "p2"),
    steps: [
      S("Lucia asks about shipping. Write your own answer over the draft.", replyBox("k5"), (T) => T.type(replyBox("k5"), "Yes! Canada shipping is at checkout, usually 5–8 business days 🇨🇦"), { cta: "Type a reply" }),
      S("Post (or ⌘↵).", postBtn("k5"), (T) => T.click(postBtn("k5")), { cta: "Post", doing: "Posting…" }),
      S("Replied, right under her comment.", `${row("k5")} .lk-c__sub--you`),
    ],
    try: { text: "Type your own answer in any reply box and press Post.", target: "[data-comments]", done: () => L.state.convos.some((c) => c.events.some((e) => e.type === "REPLY" && e.age === "now" && !e.ai)) },
  });
  A({
    id: "comments-new-draft", group: "comments", scene: "Pro creator", title: "New draft — your words are never overwritten",
    summary: "The circular-arrow button writes a New draft. Once you've typed, it asks before replacing your words.",
    what: ["Never overwrite what a person wrote without asking. The question sits inline in the box, not in a dialog.", "An untouched AI draft is swapped right away."],
    states: ["Your words", "“Replace your words with a new AI draft?”", "Keep mine", "Replace → New draft"],
    ui: "Icon Button (New draft), inline confirm row", prod: "components/comments/comment-card.tsx",
    outcome: "Your words were kept once, then replaced on request.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Type your own answer to Hannah over the draft.", replyBox("k1"), (T) => T.type(replyBox("k1"), "Yes, it's still here!"), { cta: "Type" }),
      S("Now press New draft…", newDraftBtn("k1"), (T) => T.click(newDraftBtn("k1")), { cta: "New draft" }),
      S("…and Linkee asks first. Keep mine leaves your words untouched.", '[data-rb="k1"] .lk-rb__confirm', (T) => T.click('[data-action="keep"][data-for="k1"]'), { cta: "Keep mine" }),
      S("Still your words. Ask again and choose Replace this time.", replyBox("k1"), async (T) => { await T.click(newDraftBtn("k1")); await T.click('[data-action="replace"][data-for="k1"]'); await draftReady("k1")(T); }, { cta: "New draft → Replace", doing: "Writing an AI draft…" }),
      S("A new AI draft. Pressing New draft again now swaps it without asking.", newDraftBtn("k1")),
    ],
    try: { text: "Type something in a reply box, then press New draft next to it.", target: "[data-comments]", done: () => !!document.querySelector(".lk-rb__confirm") },
  });
  A({
    id: "comments-dm", group: "comments", scene: "Pro creator", title: "Reply by DM instead",
    summary: "“Reply by DM” under a reply box switches it to a DM with its own draft; Send delivers it. Your reply draft is kept.",
    what: ["Context stays put: the DM is written for the comment that prompted it, not in a separate messaging tool.", "One link to switch: “Reply by DM” or “Reply publicly”. The button says what happens: Post or Send.", "Switching writes a DM draft once; whatever you typed for the reply is kept."],
    states: ["Post", "Reply by DM", "Send", "Sent as DM"],
    ui: "Text link (switch), Button (Post / Send)", prod: "Instagram private replies API",
    outcome: "Mo got a DM; his comment is marked Sent as DM.",
    setup: (T) => scenePost(T, "p3"),
    steps: [
      S("Mo asks about a birthday class. Start a reply of your own…", replyBox("k7"), (T) => T.type(replyBox("k7"), "Saturday classes still have spots!"), { cta: "Type" }),
      S("…then decide it's better said in a DM.", dmLink("k7"), async (T) => { await T.click(dmLink("k7")); await draftReady("k7")(T); }, { cta: "Reply by DM", doing: "Writing an AI draft…" }),
      S("A DM draft of its own, and the button now says Send. “Reply publicly” switches back: your words are still there.", '[data-replyas="public"][data-for="k7"]', (T) => T.click('[data-replyas="public"][data-for="k7"]'), { cta: "Reply publicly" }),
      S("Back to the DM, and Send.", dmLink("k7"), async (T) => { await T.click(dmLink("k7")); await T.click(postBtn("k7")); await T.$(`${row("k7")} [data-answer="Sent as DM"]`, 4000); }, { cta: "Reply by DM → Send", doing: "Sending…" }),
      S("“Sent as DM”, with the DM under his comment.", `${row("k7")} .lk-c__sub--dm`),
    ],
    try: { text: "Press “Reply by DM” under a reply box and Send.", target: "[data-comments]", done: () => L.state.convos.some((c) => c.events.some((e) => e.type === "DM_OUT" && e.age === "now")) },
  });
  A({
    id: "comments-dm-unavailable", group: "comments", scene: "Pro creator", title: "When a DM isn't allowed",
    summary: "If Instagram won't let you DM someone, their box simply has no “Reply by DM”.",
    what: ["No option that can only fail: the box offers Post and nothing else."],
    states: ["Post only", "Replied"],
    ui: "Reply box without switch link", prod: "Instagram private replies API (eligibility)",
    outcome: "Bea got her answer as a reply.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Bea asks how to order. Her box has Skip, but no “Reply by DM”: Instagram doesn't allow messaging her.", `[data-rb="k6"] .lk-rb__foot`),
      S("Post publicly; the draft already has the price.", postBtn("k6"), (T) => T.click(postBtn("k6")), { cta: "Post", doing: "Posting…" }),
      S("Answered under her comment.", `${row("k6")} .lk-c__sub--you`),
    ],
  });
  A({
    id: "comments-ai-fail", group: "comments", scene: "Pro creator · AI down", title: "AI draft fails",
    summary: "The box says it couldn't write an AI draft; you can still write your own.",
    ui: "Inline error text", prod: "lib/ai/openrouter.ts error mapping",
    outcome: "The failure never blocks replying by hand.",
    setup: (T) => T.scene("maya", "#/app/comments", (s) => { s.sim.aiFails = true; }),
    steps: [
      S("Linkee starts drafting as soon as the post opens. The AI service is down in this scenario.", row("k1"), (T) => T.$("[data-ai-error]", 5000), { doing: "Writing AI drafts…" }),
      S("“Couldn't write an AI draft. Write your own, or try New draft.”", "[data-ai-error]"),
      S("Every box still works by hand.", replyBox("k1"), (T) => T.type(replyBox("k1"), "Yes! It's still available 🤍"), { cta: "Type a reply" }),
    ],
  });
  A({
    id: "comments-free", group: "comments", scene: "Free creator", title: "Comments on the Free plan",
    summary: "Every waiting comment has an empty “Write a reply…” box with Post. New draft and Post all carry a lock and open one upgrade dialog.",
    what: ["Free creators answer by hand in the same boxes; nothing is hidden, the Pro parts just say they're Pro."],
    ui: "Inline TextArea, icon Button with lock, Button with lock, Modal", prod: "lib/plans.ts UPGRADE_MESSAGE",
    outcome: "The dialog lists what Pro adds and how to get it — no fake checkout.",
    setup: (T) => T.scene("free", "#/app/comments"),
    steps: [
      S("Each waiting comment has an empty box: “Write a reply…”, then Post.", replyBox("k1")),
      S("Post all carries a lock…", '[data-bulk] [data-action="upgrade-bulk"]'),
      S("…and so does New draft in each box.", '[data-rb="k1"] [data-action="upgrade-ai"]', (T) => T.click('[data-rb="k1"] [data-action="upgrade-ai"]'), { cta: "Click it" }),
      S("One upgrade dialog everywhere: what Pro adds, and that upgrading is by contacting Linkee.", ".modal__dialog"),
    ],
  });
  A({
    id: "comments-categories", group: "comments", scene: "Pro creator", title: "Filter by intent, fix a category",
    summary: "Each comment is sorted into Interested, Questions, Feedback or Other; tabs filter, the label under a comment corrects it.",
    what: ["Tabs and labels use the same words, so a label tells you which tab it's in.", "Tapping the label shows all four in place, so fixing a wrong one is one more tap; Undo covers a slip.", "Post all follows the tab: on Interested it posts only the Interested drafts."],
    states: ["All", "Interested", "Moved to Questions + Undo"],
    ui: "Text tabs (filter, with counts), inline category picker, Toast with action", prod: "New in prototype",
    outcome: "Marco's comment is back under Interested after Undo, and the filter is cleared.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Tabs above the comments count each category on this post.", "[data-cats]"),
      S("Interested: people ready to buy. Post all now counts only these.", '[data-cats] [data-filter="INTERESTED"]', (T) => T.click('[data-cats] [data-filter="INTERESTED"]'), { cta: "Interested" }),
      S("Marco asked the price, but also about a bigger size. His label is a text action — call it Questions.", '[data-catedit="k4"]', async (T) => { await T.click('[data-catedit="k4"]'); await T.click('[data-setcat="QUESTION"][data-for="k4"]'); }, { cta: "Questions" }),
      S("It left this tab, so a toast says where it went. Undo puts it back.", ".lk-toasts .toast", (T) => T.click(toastBtn("Undo")), { cta: "Undo" }),
      S("Back under Interested. “All” clears the filter.", '[data-cats] [data-filter="ALL"]', (T) => T.click('[data-cats] [data-filter="ALL"]'), { cta: "All" }),
    ],
    try: { text: "Press the category under any comment and pick another.", target: ".lk-c__cat", done: () => L.state.convos.some((c) => c.catBy === "YOU") },
  });
  A({
    id: "comments-skip", group: "comments", scene: "Pro creator", title: "Skip, then undo",
    summary: "“Skip” under any reply box clears that comment without answering; Undo brings it back.",
    what: ["Not every comment needs an answer. Skip sits under every box; the comment stays where it was, marked Skipped.", "Undo in the toast replaces a confirmation dialog."],
    ui: "Text action, Toast with action", prod: "lib/instagram-comments.ts (status)",
    outcome: "Daniel's comment is waiting again, with its draft.",
    setup: (T) => scenePost(T, "p2"),
    steps: [
      S("Daniel just loves a glaze. Nothing to add? Skip, under his box.", skipBtn("k8"), (T) => T.click(skipBtn("k8")), { cta: "Skip" }),
      S("It says “Skipped”, and Undo is in the toast.", ".lk-toasts .toast", (T) => T.click(toastBtn("Undo")), { cta: "Undo" }),
      S("Waiting again, draft and all.", `${row("k8")}[data-todo="true"]`),
    ],
  });
  A({
    id: "comments-answered", group: "comments", scene: "Pro creator", title: "What's already answered",
    summary: "Answered comments collapse to the comment and your reply under it, labeled, with Replied, Sent as DM or Skipped.",
    what: ["Nothing moves to another tab: answered comments stay with their post, after the waiting ones.", "Every sent reply says how it was written: AI draft, Auto-reply or Automation.", "“Reply” opens a box again for a follow-up."],
    states: ["Replied", "Auto-reply label", "Skipped", "Follow-up box"],
    ui: "Comment cards, nested replies, status text, text action", prod: "components/comments/comment-card.tsx",
    outcome: "You've seen a reply, an auto-reply and a skipped spam comment, and opened a follow-up.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Jen asked about shipping: Replied, with your reply right under her comment.", `${row("k2")} .lk-c__sub--you`),
      S("Over on the mugs post…", railPost("p3"), openPost("p3"), { cta: "Open the post", doing: "Writing AI drafts…" }),
      S("…Sam got an Auto-reply, labeled as such.", `${row("k10")} [data-label="Auto-reply"]`),
      S("Spam you skipped says “Skipped”. Reply still works on it.", replyTo("k12"), (T) => T.click(replyTo("k12")), { cta: "Reply" }),
      S("A box opens under it for a follow-up; Cancel closes it.", `[data-rb="k12"]`),
    ],
  });
  A({
    id: "comments-reopen", group: "comments", scene: "Pro creator", title: "Someone comments again",
    summary: "When a person you've answered comments again, their comment is waiting again, with the new words under the old and a fresh draft.",
    what: ["Answered means “nothing waiting”, not “closed forever”. A new comment always needs a look.", "Same person, same post, one card: the history stays together."],
    states: ["Skipped", "New comment", "Waiting + new AI draft"],
    ui: "Comment card (waiting dot), Toast with action", prod: "Instagram comments webhook",
    outcome: "Daniel's comment is waiting again with both his comments and a new draft.",
    setup: (T) => scenePost(T, "p2"),
    steps: [
      S("Daniel just loves a glaze. Skip it.", skipBtn("k8"), (T) => T.click(skipBtn("k8")), { cta: "Skip" }),
      S("Later he comments again. (The Prototype panel stands in for Instagram.)", '[data-r="toggle"]', simulate("danielkim", "p2", "Is this glaze in Friday's drop?"), { cta: "Simulate a comment" }),
      S("He's waiting again, with both comments in one card and a draft for the new one.", `${row("k8")}[data-todo="true"]`),
      S("The toast's Open jumps straight to him.", ".lk-toasts .toast", async (T) => { await T.click(toastBtn("Open")); await closeReview(T); }, { cta: "Open" }),
      S("Ready to answer, right where his first comment was.", activeRow("k8")),
    ],
    try: { text: "Skip a comment, then use Prototype → Simulate a comment from that person.", target: "[data-skip]", done: () => L.state.convos.some((c) => c.events.filter((e) => e.type === "COMMENT").length > 1 && c.status === "TODO") },
  });
  A({
    id: "comments-next-post", group: "comments", scene: "Pro creator", title: "Finish a post, move to the next",
    summary: "When nobody is waiting on this post, one button takes you to the next post that needs you.",
    what: ["The next post is one click away, right where the comments were.", "No list to scan for what's left: the button says how many are waiting there."],
    ui: "Inline status with Button", prod: "New in prototype",
    outcome: "The mugs post is caught up and the moon jar post is open, its drafts being written.",
    setup: (T) => scenePost(T, "p3"),
    steps: [
      S("On the mugs post only Mo is waiting, with his draft ready.", postBtn("k7"), (T) => T.click(postBtn("k7")), { cta: "Post", doing: "Posting…" }),
      S("All caught up on this post. The next post with people waiting is one click away.", ".lk-hub__next", (T) => T.click(".lk-hub__nextbtn"), { cta: "Next post" }),
      S("The next post opens, and its drafts start writing.", "[data-comments]"),
    ],
  });
  A({
    id: "comments-refresh", group: "comments", scene: "Pro creator", title: "Refresh for new comments",
    summary: "The icon button at the top pulls new comments; it says so when there's nothing new.",
    what: ["The top line is status, not a title: “@handle · N waiting across your posts · Auto-reply on”, and Refresh is a single icon."],
    ui: "Button icon-only (pending), Toast with action", prod: "lib/social/instagram.ts sync",
    outcome: "A new comment arrived on another post and opened from the toast; refreshing again says you're up to date.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("Which account this is, how many are waiting, and whether Auto-reply is on (it links to Automations).", "[data-total]"),
      S("The circular-arrow icon checks Instagram now.", '[data-action="refresh"]', (T) => T.click('[data-action="refresh"]'), { cta: "Refresh", doing: "Refreshing…" }),
      S("A new comment on the spring collection post. Open goes straight to it.", ".lk-toasts .toast", (T) => T.click(toastBtn("Open")), { cta: "Open" }),
      S("Rosa's comment is on top, its draft on the way.", '[data-comments] [data-active="true"]', (T) => T.click('[data-action="refresh"]'), { cta: "Refresh again" }),
      S("Nothing new — and the toast says so instead of doing nothing visibly.", ".lk-toasts"),
    ],
  });
  A({
    id: "comments-keyboard", group: "comments", scene: "Pro creator", title: "Keyboard: J / K, ⌘↵",
    summary: "J and K move between reply boxes, Enter types in one, Esc steps back out, ⌘↵ (Ctrl+Enter) posts it.",
    what: ["A whole post can be answered without the mouse. The shortcut is in each Post button's tooltip; nobody else sees key hints."],
    ui: "Tooltip on Post", prod: "New in prototype",
    outcome: "Two boxes down, one up, and Marco's reply posted from the keyboard.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("J moves to the next reply box.", "[data-comments]", async (T) => { document.activeElement?.blur(); await T.key("j", { target: null }); await T.key("j"); }, { cta: "Press J twice" }),
      S("K moves back up.", "[data-comments]", (T) => T.key("k"), { cta: "Press K" }),
      S("Enter puts the cursor in that box; ⌘↵ posts it.", activeRow("k4"), async (T) => { await T.key("Enter"); await T.key("Enter", { meta: true }); await T.$(`${row("k4")} [data-answer="Replied"]`, 4000); }, { cta: "Enter, then ⌘↵", doing: "Posting…" }),
    ],
  });
  A({
    id: "comments-open-ig", group: "comments", scene: "Pro creator", title: "See the post on Instagram",
    summary: "The post's photo opens it as it appears on Instagram, with its comments.",
    what: ["The post is context first: its photo, caption and status sit above the comments. Instagram is one click away when you need it."],
    ui: "Image button, viewer", prod: "Link to the Instagram permalink",
    outcome: "The post as it appears on Instagram, with its comments.",
    setup: async (T) => { await T.scene("maya", "#/app/comments"); await draftsReady(T); },
    steps: [
      S("The photo at the top is the post these comments are on. It opens on Instagram.", '.lk-posthead [data-action="pub-view"]', (T) => T.click('.lk-posthead [data-action="pub-view"]'), { cta: "Open" }),
      S("Instagram's post view (simulated), with its comments.", ".lk-igpost"),
    ],
  });
  A({
    id: "comments-reconnect", group: "comments", scene: "Connection expired", title: "Reconnect an expired account",
    summary: "A banner explains it, replying is paused, Reconnect fixes it in two clicks.",
    what: ["Tokens expire when passwords change; the banner says that in plain words and promises nothing is lost."],
    states: ["Banner", "Reply boxes paused", "Reconnected", "AI drafts written"],
    ui: "Alert (warning) with action, Modal", prod: "lib/social/tokens.ts (NEEDS_RECONNECT)",
    outcome: "Connected again; the reply boxes work and fill with drafts.",
    setup: (T) => T.scene("reconnect", "#/app/comments"),
    steps: [
      S("Instagram stopped accepting the connection. Every reply box is paused until you reconnect.", ".alert--warning"),
      S("Reconnect → primer → Allow.", '.alert--warning [data-action="reconnect"]', async (T) => { await T.click('.alert--warning [data-action="reconnect"]'); await T.click(btn1); await T.click('[data-consent="allow"]'); await T.until(() => !L.$(".alert--warning")); }, { cta: "Reconnect", doing: "Reconnecting…" }),
      S("The banner is gone, the boxes work again and drafts are being written.", "[data-comments]"),
    ],
  });

  // ── New post (its own screen; the post it creates opens in Comments with its status) ──
  const NEW_POST = "#/app/comments/new";
  const POST = (id) => `#/app/comments?post=${id}`;
  /** New post. Nothing else runs behind it, so typing starts right away. */
  const sceneNew = (T, mutate) => T.scene("maya", NEW_POST, mutate);
  const latest = () => L.state.history[0];
  const settled = (h) => h && h.targets.every((t) => ["PUBLISHED", "FAILED", "UNCONFIRMED"].includes(t.status));
  const addFiles = (...ids) => async (T) => {
    await T.click('[data-action="add-photo"]');
    for (const id of ids) await T.click(`[data-file="${id}"]`);
    await T.click("[data-picker-add]");
    await T.until(() => !L.$(".lk-pved__slide[data-uploading]"), 9000);
  };
  A({
    id: "post-destinations", group: "newpost", scene: "Pro creator", title: "Start a post and choose where it goes",
    summary: "“New post” at the top of Comments opens its own focused screen: the post in the middle, where it goes beside it.",
    what: ["Nothing competes with the post: no post list, no comments, just the post card and where it's going.", "Sensible default: every connected account starts selected, so most posts need no choice at all.", "The button names the outcome: “Publish to Instagram” vs “Publish to 2 places”."],
    ui: "Button primary, Toggle buttons", prod: "components/publishing/destination-picker.tsx",
    outcome: "“Publish to Instagram” vs “Publish to 2 places” — no guessing.",
    setup: (T) => T.scene("maya", "#/app/comments"),
    steps: [
      S("New post sits next to Refresh at the top of Comments.", "[data-new-post]", async (T) => { await T.click("[data-new-post]"); await T.$(".lk-np", 3000); }, { cta: "New post" }),
      S("Its own screen: “New post”, with Comments and × to go back.", ".lk-np__head"),
      S("Every connected account starts selected.", ".lk-np__dest"),
      S("Turn the Facebook Page off…", '[data-dest="fb1"]', (T) => T.click('[data-dest="fb1"]'), { cta: "Turn off Facebook" }),
      S("…and the button now says “Publish to Instagram”.", '[data-action="publish"]', (T) => T.click('[data-dest="fb1"]'), { cta: "Turn it back on" }),
    ],
  });
  A({
    id: "post-close", group: "newpost", scene: "Pro creator", title: "Close New post",
    summary: "× (or “Comments”) goes back to the post you came from; your draft is kept.",
    what: ["Leaving is safe: the draft saves itself, and you land exactly where you were."],
    ui: "Link (back), icon link (×)", prod: "components/publishing/composer.tsx",
    outcome: "The spring collection post is open again.",
    setup: (T) => T.scene("maya", POST("p2")),
    steps: [
      S("From the spring collection post, open New post.", "[data-new-post]", async (T) => { await T.click("[data-new-post]"); await T.$(".lk-np", 3000); }, { cta: "New post" }),
      S("× closes it.", ".lk-np__close", async (T) => { await T.click(".lk-np__close"); await T.$("[data-hub]", 3000); }, { cta: "Close" }),
      S("Back on the post you came from.", `${railPost("p2")}[aria-current="true"]`),
    ],
  });
  A({
    id: "post-upload", group: "newpost", scene: "Pro creator", title: "Add photos (with rejected files)",
    summary: "Click the photo area of the post; valid files upload with progress, invalid ones are listed with the reason.",
    what: ["Photos go straight into the post as it will look, so there's no separate tray and preview to compare.", "Rules match the upload endpoint: JPG/PNG/WEBP up to 8 MB, MP4/MOV up to 100 MB.", "Rejections are listed together beside the post so one bad file doesn't hide the others."],
    states: ["File picker", "Uploading %", "Rejected files"],
    ui: "Drop zone in the post card, ProgressBar, Alert (danger)", prod: "components/publishing/media-tray.tsx · lib/publishing-rules.ts UPLOAD_RULES",
    outcome: "Two photos uploaded; the PDF and the 9.6 MB panorama were rejected with reasons.",
    setup: (T) => sceneNew(T),
    steps: [
      S("The empty photo area of the post is the drop zone. Click it (or drag files onto it).", '[data-action="add-photo"]', (T) => T.click('[data-action="add-photo"]'), { cta: "Open picker" }),
      S("Your device's file picker (simulated). Pick two photos, a PDF and a huge panorama.", ".lk-picker", async (T) => { for (const id of ["f1", "f3", "f9", "f10"]) await T.click(`[data-file="${id}"]`); }, { cta: "Select 4 files" }),
      S("Add.", "[data-picker-add]", (T) => T.click("[data-picker-add]"), { cta: "Add 4 files" }),
      S("Valid photos upload right in the post, with progress; Publish waits for them.", "[data-media-host]", (T) => T.until(() => !L.$(".lk-pved__slide[data-uploading]"), 9000), { doing: "Uploading…" }),
      S("Rejected files are listed with the exact reason.", "[data-upload-errors]"),
    ],
    try: { text: "Click the photo area of the new post, pick some files (try the PDF too) and add them.", target: '[data-action="add-photo"]', done: () => L.state.draft.media.length > 0 },
  });
  A({
    id: "post-ig-rules", group: "newpost", scene: "Pro creator", title: "Instagram photo rules",
    summary: "Too-tall photos are blocked before publishing; mixed shapes get a crop warning.",
    states: ["Error: too tall", "Warning: carousel crop", "Ready"],
    ui: "Inline checks list", prod: "lib/publishing-rules.ts validateInstagram",
    outcome: "Removing the 9:16 screenshot made the post ready.",
    setup: (T) => sceneNew(T),
    steps: [
      S("Add a square photo, a 4:5 photo and a 9:16 screenshot.", '[data-action="add-photo"]', addFiles("f1", "f2", "f7"), { cta: "Add 3 files", doing: "Uploading…" }),
      S("Beside the post: the screenshot is too tall for the feed (allowed 4:5 to 1.91:1), and mixed shapes will be cropped.", "[data-checks]"),
      S("Remove the screenshot (third photo) with its ×.", '.lk-pved__slide:nth-child(3) [data-action="media-remove"]', (T) => T.click('.lk-pved__slide:nth-child(3) [data-action="media-remove"]'), { cta: "Remove it" }),
      S("Only the crop warning remains — Publish is enabled.", "[data-checks]"),
    ],
  });
  A({
    id: "post-fb-mix", group: "newpost", scene: "Pro creator", title: "Photos + video on Facebook",
    summary: "Facebook can't mix them; a single video becomes an Instagram Reel.",
    ui: "Inline checks list", prod: "lib/publishing-rules.ts validateFacebook",
    outcome: "With just the video, Facebook is fine and Instagram notes it'll be a Reel.",
    setup: (T) => sceneNew(T),
    steps: [
      S("Add a photo and a video.", '[data-action="add-photo"]', addFiles("f1", "f6"), { cta: "Add photo + video", doing: "Uploading…" }),
      S("Facebook can't mix photos and video in one post.", "[data-checks]"),
      S("Remove the photo.", '.lk-pved__slide:nth-child(1) [data-action="media-remove"]', (T) => T.click('.lk-pved__slide:nth-child(1) [data-action="media-remove"]'), { cta: "Remove photo" }),
      S("One video: Facebook is happy and Instagram will publish it as a Reel.", "[data-checks]"),
    ],
  });
  A({
    id: "post-media-order", group: "newpost", scene: "Pro creator", title: "Reorder and remove media",
    summary: "Each photo in the post has its own tools: move earlier, remove with Undo.",
    what: ["Order is changed on the post itself, so the first photo you see is the cover people will see."],
    ui: "Icon buttons on carousel slides, Toast with action", prod: "components/publishing/media-tray.tsx",
    outcome: "The cover photo changed and a removed photo came back.",
    setup: async (T) => { await sceneNew(T); await addFiles("f1", "f3", "f5")(T); },
    steps: [
      S("The first photo is the cover. Move the third one earlier…", '.lk-pved__slide:nth-child(3) [data-action="media-left"]', async (T) => { await T.click('.lk-pved__slide:nth-child(3) [data-action="media-left"]'); await T.click('.lk-pved__slide:nth-child(2) [data-action="media-left"]'); }, { cta: "Move to front" }),
      S("…it's now the cover of the post.", ".lk-pved__slide:nth-child(1)"),
      S("Remove one — Undo is in the toast.", '.lk-pved__slide:nth-child(2) [data-action="media-remove"]', async (T) => { await T.click('.lk-pved__slide:nth-child(2) [data-action="media-remove"]'); await T.click(toastBtn("Undo")); }, { cta: "Remove + Undo" }),
    ],
  });
  A({
    id: "post-preview", group: "newpost", scene: "Pro creator", title: "Write on the post itself",
    summary: "The preview is the editor: type the caption inside the post card; switch between the Instagram and Facebook look.",
    what: ["No form next to a preview. You write on the post as it will appear, so there's nothing to compare and nothing to keep in sync.", "With both networks selected, one switch shows the same post in each network's layout. The caption counter follows the strictest network."],
    ui: "Post card with inline TextArea + counter, Tabs (segmented)", prod: "components/publishing/post-preview.tsx",
    outcome: "The same caption, shown in Facebook's layout.",
    setup: async (T) => { await sceneNew(T); await addFiles("f2")(T); },
    steps: [
      S("Type right under the photo, where the caption will be. The counter shows Instagram's 2,200 limit.", "#caption", (T) => T.type("#caption", "Spring drop is live 🌱 Six new glazes, speckled stoneware and the moon jar you've all been asking about. Shop link in bio. #ceramics #handmade @portlandmakers", { delay: 10 }), { cta: "Type caption" }),
      S("Show the Facebook look.", '[data-seg="pv"][data-value="FACEBOOK"]', (T) => T.click('[data-seg="pv"][data-value="FACEBOOK"]'), { cta: "Show Facebook" }),
      S("Same post, Facebook's layout: text above the photo, still editable.", "[data-editor-host] .lk-pved"),
    ],
  });
  A({
    id: "post-publish", group: "newpost", scene: "Pro creator", title: "Publish to Instagram + Facebook",
    summary: "Publish opens the new post in Comments right away, first in your post list; each network reports its status in the post's header.",
    what: ["No results screen: the new post opens where every other post lives, with its status and, soon, its comments.", "Each network reports separately, so one problem never hides the other result."],
    states: ["Waiting", "Publishing…", "Published"],
    ui: "Post header, status per network, Spinner", prod: "lib/publishing.ts handlePublishTarget",
    outcome: "Live on both, at the top of your posts, viewed on Instagram.",
    setup: async (T) => { await sceneNew(T); await addFiles("f2")(T); await T.type("#caption", "Spring drop is live 🌱 #ceramics", { delay: 8 }); },
    steps: [
      S("No problems are listed, so the button just says where it goes.", '[data-action="publish"]'),
      S("Publish to 2 places.", '[data-action="publish"]', async (T) => { await T.click('[data-action="publish"]'); await T.$(".lk-posthead", 3000); }, { cta: "Publish" }),
      S("Comments opens on the new post, first in your list. Each network goes waiting → publishing… → ✓.", ".lk-posthead", (T) => T.until(() => settled(latest()), 9000), { doing: "Publishing…" }),
      S("Live on both. The photo opens it on Instagram.", '.lk-posthead [data-action="pub-view"]', (T) => T.click('.lk-posthead [data-action="pub-view"]'), { cta: "View on Instagram" }),
      S("The live Instagram post (simulated).", ".lk-igpost"),
    ],
  });
  A({
    id: "post-retry", group: "newpost", scene: "Pro creator · Facebook limited", title: "One destination fails → retry",
    summary: "Instagram succeeds, Facebook is rate-limited; retry just Facebook, right in the post's header.",
    what: ["Retrying only the failed destination avoids posting twice on the one that worked.", "The Retry button sits in the post's header, next to the problem."],
    states: ["Failed (rate limited)", "Retry", "Published"],
    ui: "Chip (danger), Button ghost", prod: "lib/publishing.ts (MetaApiError.isRateLimited)",
    outcome: "Both destinations show Published.",
    setup: async (T) => { await sceneNew(T, (s) => { s.sim.publishFails = true; }); await addFiles("f1")(T); await T.type("#caption", "Kiln opening Sunday!", { delay: 8 }); },
    steps: [
      S("Facebook is rate-limiting this Page right now.", '[data-action="publish"]', async (T) => { await T.click('[data-action="publish"]'); await T.until(() => settled(latest()), 9000); }, { cta: "Publish", doing: "Publishing…" }),
      S("Facebook failed (the reason is on hover); Instagram is unaffected.", '.lk-posthead [data-action="retry-hist"]', async (T) => { L.state.sim.publishFails = false; await T.click('.lk-posthead [data-action="retry-hist"]'); await T.until(() => latest().targets.every((t) => t.status === "PUBLISHED"), 6000); }, { cta: "Retry Facebook", doing: "Retrying…" }),
      S("Both destinations are published.", ".lk-posthead"),
    ],
  });
  A({
    id: "post-history-retry", group: "newpost", scene: "Pro creator", title: "Find a post that needs a look",
    summary: "Your post list says “Facebook needs a look” on a post with a problem; Retry is in its header.",
    what: ["Each post in the list has one line of status, so problems stand out without opening anything.", "The fix is on the post itself, on the same screen as its comments."],
    ui: "Post list, chip, Button ghost", prod: "components/publishing/history-actions.tsx",
    outcome: "The kiln-opening post is now on Facebook too.",
    setup: (T) => T.scene("maya", "#/app/comments"),
    steps: [
      S("Last week's kiln post says “Facebook needs a look”.", railPost("h2"), (T) => T.click(railPost("h2")), { cta: "Open it" }),
      S("The problem is in the header, with Retry.", '.lk-posthead [data-action="retry-hist"]', async (T) => { await T.click('.lk-posthead [data-action="retry-hist"]'); await T.until(() => L.state.history.find((h) => h.id === "h2").targets.every((t) => t.status === "PUBLISHED"), 6000); }, { cta: "Retry", doing: "Retrying…" }),
      S("Published on both.", ".lk-posthead"),
    ],
  });
  A({
    id: "post-unconfirmed", group: "newpost", scene: "Pro creator", title: "Unconfirmed post: check before retrying",
    summary: "When Instagram doesn't confirm, Linkee asks you to check instead of risking a duplicate.",
    what: ["A blind retry could post twice. Check profile, “It's there” and “Publish again” are three visible buttons in the post's header, so the safe order is obvious without opening a menu."],
    states: ["Check first", "Profile view", "Marked as published"],
    ui: "Chip (warning), Button ghost ×3, Modal", prod: "lib/publishing.ts (unconfirmed result)",
    outcome: "The post was there, so it's marked published — no duplicate.",
    setup: (T) => T.scene("maya", POST("h3")),
    steps: [
      S("“Instagram: check first” — Instagram didn't confirm. Every option is a button.", ".lk-posthead .lk-target-issue"),
      S("Check profile opens Instagram to look.", '[data-action="unc-check"]', (T) => T.click('[data-action="unc-check"]'), { cta: "Check profile" }),
      S("It's there (highlighted). Mark it as published from here.", ".lk-iggrid", (T) => T.click(btn1), { cta: "Mark as published" }),
      S("Resolved with no duplicate post.", ".lk-posthead"),
    ],
  });
  A({
    id: "post-publish-again", group: "newpost", scene: "Pro creator", title: "Unconfirmed post: publish again",
    summary: "If it really isn't there, publish again — after a warning.",
    ui: "Modal (warning)", prod: "lib/publishing.ts",
    outcome: "Published once more, with an explicit confirmation.",
    setup: (T) => T.scene("maya", POST("h3")),
    steps: [
      S("“Publish again” sits next to “It's there”.", '[data-action="unc-again"]', (T) => T.click('[data-action="unc-again"]'), { cta: "Publish again" }),
      S("The warning explains the risk of a duplicate.", ".modal__dialog", async (T) => { await T.click(btn1); await T.wait(1400); }, { cta: "Confirm", doing: "Publishing…" }),
      S("Published.", ".lk-posthead"),
    ],
  });
  A({
    id: "post-draft", group: "newpost", scene: "Pro creator", title: "Drafts save themselves",
    summary: "Stop typing and “Draft saved” appears in the bottom bar; there's no Save draft button.",
    what: ["Autosave removes a decision: nothing to remember, nothing lost when you close New post to answer a comment and come back.", "The status is a quiet line next to Publish, so the one button stays the main action."],
    states: ["Typing", "Draft saved"],
    ui: "Status text (aria-live)", prod: "components/publishing/composer.tsx",
    outcome: "“Draft saved” next to Publish, without pressing anything.",
    setup: (T) => sceneNew(T),
    steps: [
      S("Start a caption…", "#caption", (T) => T.type("#caption", "Glaze test results coming soon…"), { cta: "Type" }),
      S("…pause, and the draft saves itself.", "[data-saved]", (T) => T.until(() => /Draft saved/.test(L.$("[data-saved]")?.textContent || ""), 3000), { cta: "Wait a moment" }),
      S("“Draft saved”. Adding or removing photos saves it too.", "[data-saved]"),
    ],
  });
  A({
    id: "post-free", group: "newpost", scene: "Free creator", title: "New post on the Free plan",
    summary: "New post shows a lock and opens the same upgrade dialog as everywhere else.",
    what: ["The button stays in the same place on every plan, so it's findable; on Free it explains Pro instead of hiding."],
    ui: "Button with lock icon, Modal", prod: "lib/plans.ts UPGRADE_MESSAGE",
    outcome: "The upgrade dialog opened.",
    setup: (T) => T.scene("free", "#/app/comments"),
    steps: [
      S("Free plans see New post with a lock.", '[data-action="upgrade-post"]', (T) => T.click('[data-action="upgrade-post"]'), { cta: "New post" }),
      S("Same dialog as everywhere else: what Pro adds, and how to get it.", ".modal__dialog"),
    ],
  });

  // ── Automations ──────────────────────────────────────────────────────────
  // A nav item, whichever bar is visible (top bar on desktop, tab bar on phones). Resolved lazily.
  const navTo = (href) => () => L.$$(`.lk-nav a[href="${href}"], .lk-tabbar a[href="${href}"]`).find((el) => el.offsetParent !== null);
  const autoRow = (id) => `[data-auto="${id}"]`;
  A({
    id: "auto-overview", group: "automations", scene: "Pro creator", title: "Your automations at a glance",
    summary: "Comment to DM lists each automation with its keywords, posts, an On/Off switch and what it did: Triggered · DMs sent · Clicks.",
    what: ["Like ManyChat's comment-to-DM: you say “Comment PRICE to get the link” in your caption, and everyone who does gets a reply and a DM with the link.", "The rules are said once in plain words under the list: one DM per comment, within 7 days, needs Instagram connected."],
    states: ["On, with numbers", "Off", "Rules line"],
    ui: "List rows, Switch, keyword chips", prod: "New in prototype (Instagram private replies API)",
    outcome: "You've seen PRICE (on, with results) and CLASS (off).",
    setup: (T) => T.scene("maya", "#/app/automations"),
    steps: [
      S("“Moon jar price”: comments with PRICE on the moon jar post get a reply and a DM.", autoRow("a1")),
      S("What it did so far: Triggered, DMs sent, Clicks on the link in the DM.", `${autoRow("a1")} .lk-autorow__stats`),
      S("“Wheel classes” is ready but off.", `${autoRow("a2")} [data-action="toggle"]`),
      S("The rules, in one line.", "#comment-to-dm .lk-auto__note"),
    ],
  });
  A({
    id: "auto-new", group: "automations", scene: "Pro creator", title: "Create a Comment to DM automation",
    summary: "New automation opens one sheet: keywords, posts, public reply, the DM and its link — with a live Instagram preview beside it.",
    what: ["The preview shows exactly what followers will see: your caption line, their comment, your public reply and the DM with its link button.", "Keywords match any case and whole words only, so PRICE also catches “price?” but never “priceless”.", "Several public reply versions are picked at random, so replies don't look copied."],
    states: ["Empty sheet", "Keyword chip", "Specific posts", "Live preview", "Saved + on"],
    ui: "Modal (sheet), boxFields, chips, Tabs (segmented), toggle cards, Switch", prod: "New in prototype",
    outcome: "“Spring drop link” is on: comments with LINK on the spring post get a reply and a DM.",
    setup: (T) => T.scene("maya", "#/app/automations"),
    steps: [
      S("New automation.", '[data-action="new"]', (T) => T.click('[data-action="new"]'), { cta: "New automation" }),
      S("Give it a name you'll recognize.", "#au-name", (T) => T.type("#au-name", "Spring drop link"), { cta: "Type a name" }),
      S("Keywords: type a word and press Enter. It becomes a chip.", "#au-kw", async (T) => { await T.type("#au-kw", "link"); await T.key("Enter", { target: "#au-kw" }); }, { cta: "Add LINK" }),
      S("Posts: any post, or only the ones you pick.", '[data-seg="au-posts"][data-value="SOME"]', async (T) => { await T.click('[data-seg="au-posts"][data-value="SOME"]'); await T.click('[data-au-post="p2"]'); }, { cta: "Pick the spring post" }),
      S("The public reply under their comment (optional).", "#au-reply-0", (T) => T.type("#au-reply-0", "Sent! 💌 Check your DMs"), { cta: "Write the reply" }),
      S("The DM, with your link as a button.", "#au-dm", async (T) => { await T.type("#au-dm", "Hi! The spring collection drops Friday at 10am PT. Shop it here:"); await T.type("#au-link-title", "Shop the drop"); await T.type("#au-link-url", "mayarivers.studio/shop"); }, { cta: "Write the DM" }),
      S("The preview is the Instagram thread your followers will see.", "[data-au-preview]"),
      S("Save. It's on right away.", shDone, async (T) => { await T.click(shDone); await T.$(autoRow(L.state.automations[0].id), 3000); }, { cta: "Save" }),
      S("It's first in the list.", "[data-autos] .lk-autorow"),
    ],
  });
  A({
    id: "auto-errors", group: "automations", scene: "Pro creator", title: "Save with something missing",
    summary: "Save keeps the sheet open and says what's missing next to each field.",
    what: ["A keyword another automation already uses is caught too, so two automations never answer the same comment."],
    states: ["Missing keyword", "Missing reply", "Missing DM", "Keyword already used"],
    ui: "boxField errors", prod: "New in prototype",
    outcome: "Each problem is named next to its field.",
    setup: (T) => T.scene("maya", "#/app/automations"),
    steps: [
      S("Open an empty sheet and press Save.", '[data-action="new"]', async (T) => { await T.click('[data-action="new"]'); await T.click(shDone); }, { cta: "New, then Save" }),
      S("No keyword yet.", '[data-field="au-kw"]'),
      S("The public reply is on but empty; the DM is empty.", '[data-field="au-dm"]'),
      S("PRICE is taken by “Moon jar price”.", '[data-field="au-kw"]', async (T) => { await T.type("#au-kw", "price"); await T.key("Enter", { target: "#au-kw" }); }, { cta: "Try PRICE" }),
    ],
  });
  A({
    id: "auto-match", group: "automations", scene: "Pro creator", title: "Someone comments the keyword",
    summary: "A comment with PRICE on the moon jar post gets the public reply and the DM; in Comments it shows as answered, labeled Automation.",
    what: ["An automation keyword wins over Auto-reply, so a comment is never answered twice.", "Each comment gets one DM at most."],
    states: ["Comment arrives", "Answered · Automation", "Triggered +1"],
    ui: "Prototype panel (stands in for Instagram), list stats", prod: "Instagram webhooks + private replies",
    outcome: "Triggered and DMs sent went up by one.",
    setup: (T) => T.scene("maya", "#/app/automations"),
    steps: [
      S("Triggered and DMs sent, before.", `${autoRow("a1")} .lk-autorow__stats`),
      S("A follower comments “price?” on the moon jar post (simulated).", null, async (T) => { await simulate("new", "p1", "price?")(T); await closeReview(T); await T.wait(300); }, { cta: "Simulate the comment" }),
      S("Answered at once: one more Triggered, one more DM sent.", `${autoRow("a1")} .lk-autorow__stats`, async (T) => { L.render(); await T.wait(200); }),
      S("Open it in Comments: the reply and the DM are labeled Automation.", ".lk-toasts .toast", (T) => T.click(toastBtn("Open")), { cta: "Open" }),
    ],
  });
  A({
    id: "auto-toggle", group: "automations", scene: "Pro creator", title: "Turn an automation on or off",
    summary: "The switch on each row. Off means comments with its keywords wait for you in Comments.",
    ui: "Switch, Toast", prod: "New in prototype",
    outcome: "“Wheel classes” is on.",
    setup: (T) => T.scene("maya", "#/app/automations"),
    steps: [
      S("Turn on “Wheel classes”.", `${autoRow("a2")} [data-action="toggle"]`, (T) => T.click(`${autoRow("a2")} [data-action="toggle"]`), { cta: "Turn on" }),
      S("New comments with CLASS get the class link by DM.", ".lk-toasts .toast"),
    ],
  });
  A({
    id: "auto-delete", group: "automations", scene: "Pro creator", title: "Delete an automation, then undo",
    summary: "Delete automation sits at the bottom of its sheet; the toast offers Undo instead of a confirm dialog.",
    ui: "Modal (sheet), Button ghost (danger), Toast with action", prod: "New in prototype",
    outcome: "Deleted, then back in its place.",
    setup: (T) => T.scene("maya", "#/app/automations"),
    steps: [
      S("Open “Wheel classes”.", `${autoRow("a2")} [data-action="edit"]`, (T) => T.click(`${autoRow("a2")} [data-action="edit"]`), { cta: "Open" }),
      S("Delete automation.", "[data-au-delete]", (T) => T.click("[data-au-delete]"), { cta: "Delete" }),
      S("Undo puts it back.", toastUndo, (T) => T.click(toastUndo), { cta: "Undo" }),
      S("Back, with its numbers.", autoRow("a2")),
    ],
  });
  A({
    id: "auto-reconnect", group: "automations", scene: "Connection expired", title: "Instagram needs reconnecting",
    summary: "A banner says automations and Auto-reply are paused, with Reconnect right in it.",
    what: ["Nothing is lost while paused; the banner says so in plain words."],
    states: ["Banner", "Reconnected"],
    ui: "Alert (warning), Button", prod: "lib/social/instagram.ts token refresh",
    outcome: "Reconnected; the banner is gone.",
    setup: (T) => T.scene("reconnect", "#/app/automations"),
    steps: [
      S("Paused until you reconnect.", "#comment-to-dm .alert--warning"),
      S("Reconnect → primer → Allow.", '#comment-to-dm [data-action="reconnect"]', async (T) => { await T.click('#comment-to-dm [data-action="reconnect"]'); await T.click(btn1); await T.click('[data-consent="allow"]'); await T.until(() => !L.$("#comment-to-dm .alert--warning"), 5000); }, { cta: "Reconnect", doing: "Reconnecting…" }),
      S("Running again.", "[data-autos]"),
    ],
  });
  A({
    id: "auto-reply-on", group: "automations", scene: "Pro creator, Auto-reply off", title: "Turn on Auto-reply",
    summary: "Off by default. Turning it on shows exactly what it never answers.",
    what: ["Auto-reply speaks for you in public, so opting in is deliberate and fully informed.", "Today's use sits right under the switch: AI drafts and Auto-replies against the daily limits."],
    states: ["Off", "Confirm dialog", "On"],
    ui: "Switch, Modal, meters", prod: "lib/ai/auto-reply.ts (guards)",
    outcome: "Auto-reply is on; Comments shows it in its header.",
    setup: (T) => T.scene("maya", "#/app/automations?section=auto-reply", (s) => { s.ai.autoReply = false; }),
    steps: [
      S("Off: nothing is posted unless you press Post.", '#auto-reply [data-action="auto"]', (T) => T.click('#auto-reply [data-action="auto"]'), { cta: "Turn on" }),
      S("The dialog lists what it always leaves for you (from the production guards).", ".modal__dialog", (T) => T.click(btn1), { cta: "Turn on" }),
      S("On, with “AI drafts today” and “Auto-replies today” right below.", "#auto-reply .lk-card--flush"),
      S("An automation keyword wins over Auto-reply — said in one line.", "#auto-reply .lk-auto__note"),
    ],
  });
  A({
    id: "auto-reply-off", group: "automations", scene: "Pro creator", title: "Turn off Auto-reply",
    summary: "One click, no dialog — stopping is always easy.",
    ui: "Switch, Toast", prod: "lib/ai/auto-reply.ts",
    outcome: "Off immediately.",
    setup: (T) => T.scene("maya", "#/app/automations?section=auto-reply"),
    steps: [S("Turning it off needs no confirmation.", '#auto-reply [data-action="auto"]', (T) => T.click('#auto-reply [data-action="auto"]'), { cta: "Turn off" }), S("Off.", ".lk-toasts")],
  });
  A({
    id: "auto-reply-style", group: "automations", scene: "Pro creator", title: "Set your Reply style",
    summary: "Tone, language, About you and words to skip — used by AI drafts and Auto-reply.",
    what: ["“About you” is where facts live, so AI drafts can answer “when's the next drop?” correctly.", "Tone is a compact segmented control with one line describing the selected tone."],
    ui: "Tabs (segmented), boxField select, boxField textarea, chips, Button", prod: "app/dashboard/settings/ai-preferences-form.tsx",
    outcome: "Saved — the next AI draft uses the new Reply style.",
    setup: (T) => T.scene("maya", "#/app/automations?section=reply-style"),
    steps: [
      S("Pick a tone. The line below describes it.", '[data-seg="tone"][data-value="PLAYFUL"]', (T) => T.click('[data-seg="tone"][data-value="PLAYFUL"]'), { cta: "Playful" }),
      S("Language (default: match the commenter).", "#ai-lang", (T) => T.set("#ai-lang", "vi"), { cta: "Vietnamese" }),
      S("Words to skip: Auto-reply leaves comments with them for you.", "#ai-skip", async (T) => { await T.type("#ai-skip", "wholesale"); await T.key("Enter", { target: "#ai-skip" }); }, { cta: "Add “wholesale”" }),
      S("Save turns on only when something changed.", "[data-style-save]", (T) => T.click("[data-style-save]"), { cta: "Save" }),
    ],
  });
  A({
    id: "auto-free", group: "automations", scene: "Free creator", title: "Automations on the Free plan",
    summary: "The page explains Comment to DM, Auto-reply and Reply style, locked, with one Upgrade to Pro.",
    what: ["The nav item stays on every plan so it's findable; on Free it explains what you'd get instead of hiding."],
    ui: "Locked card, Button primary, Modal", prod: "lib/plans.ts UPGRADE_MESSAGE",
    outcome: "The one upgrade dialog opened.",
    setup: (T) => T.scene("free", "#/app/automations"),
    steps: [
      S("Three things, each in one line, locked.", ".lk-auto__locked"),
      S("One way forward.", '.lk-auto__locked [data-action="upgrade"]', (T) => T.click('.lk-auto__locked [data-action="upgrade"]'), { cta: "Upgrade to Pro" }),
      S("The same upgrade dialog as everywhere else.", ".modal__dialog"),
    ],
  });

  // ── Analytics ────────────────────────────────────────────────────────────
  A({
    id: "analytics-overview", group: "analytics", scene: "Pro creator", title: "Views, Clicks and Click rate",
    summary: "A range, three numbers with their change, one daily chart and your top links.",
    what: ["Traffic numbers live only here, so My Page stays an editor.", "Each number compares with the previous period of the same length.", "The chart has a table version for screen readers and exact numbers."],
    states: ["Last 30 days", "Last 7 days", "Table", "Top links (hidden marked)"],
    ui: "Tabs (segmented), stat cards, SVG chart + table, table", prod: "New in prototype (link clicks from /go/<id>)",
    outcome: "You've switched the range and read each link's clicks.",
    setup: (T) => T.scene("maya", "#/app/analytics"),
    steps: [
      S("Views, Clicks and Click rate, with the change vs the previous 30 days.", ".lk-stats"),
      S("Switch to the last 7 days.", '[data-seg="range"][data-value="7"]', (T) => T.click('[data-seg="range"][data-value="7"]'), { cta: "7 days" }),
      S("Views and clicks per day: views behind, clicks in front.", ".lk-chart__plot"),
      S("The same numbers as a table.", ".lk-chart__table summary", (T) => T.click(".lk-chart__table summary"), { cta: "Show as a table" }),
      S("Top links: Clicks and Click rate per link. Hidden links are marked.", ".lk-toplinks"),
    ],
  });
  A({
    id: "analytics-empty", group: "analytics", scene: "Just signed up", title: "Analytics before anyone visits",
    summary: "One line says there are no views yet and offers Copy link.",
    ui: "Empty state, Button", prod: "New in prototype",
    outcome: "The page link is copied, ready for your Instagram bio.",
    setup: (T) => T.scene("newUser", "#/app/analytics"),
    steps: [
      S("No views yet — share your page to start.", ".lk-analytics .lk-empty"),
      S("Copy link.", '.lk-analytics [data-action="copy"]', (T) => T.click('.lk-analytics [data-action="copy"]'), { cta: "Copy link" }),
    ],
  });

  // ── Referrals ────────────────────────────────────────────────────────────
  A({
    id: "referrals-overview", group: "referrals", scene: "Pro creator", title: "Share Linkee, earn 20% for 24 months",
    summary: "The rule in one line, your referral link with Copy, Sign-ups · Paying customers · Earned, and the people you referred.",
    what: ["You earn 20% of every payment from people you refer, for up to 24 months. Free sign-ups earn nothing — said up front.", "Honest about money: payouts start when online payments launch; what you earn is kept until then.", "Your page's “Get yours like …” badge counts as a referral link too."],
    states: ["Notice", "Link copied", "Stats", "Referred people (names shortened)"],
    ui: "Alert, boxField (read-only) + Button, stat cards, table", prod: "New in prototype",
    outcome: "Referral link copied.",
    setup: (T) => T.scene("maya", "#/app/referrals"),
    steps: [
      S("The offer and the rule.", ".lk-referrals .lk-pagehead"),
      S("No payouts yet, and it says so.", ".lk-referrals .alert"),
      S("Your referral link. Copy it.", '.lk-referrals [data-action="copy"]', (T) => T.click('.lk-referrals [data-action="copy"]'), { cta: "Copy" }),
      S("Sign-ups, Paying customers, Earned.", ".lk-referrals .lk-stats"),
      S("Who joined, when, on which plan, and what you earned. Names are shortened.", ".lk-reftable"),
    ],
  });
  A({
    id: "referrals-empty", group: "referrals", scene: "Just signed up", title: "Referrals before anyone joins",
    summary: "Same page, zeros, and one line: share your referral link to start.",
    ui: "Stat cards, empty line", prod: "New in prototype",
    outcome: "You know where your link is and what it pays.",
    setup: (T) => T.scene("newUser", "#/app/referrals"),
    steps: [
      S("Your link is ready on day one.", "#ref-link"),
      S("Nothing yet.", ".lk-referrals .lk-stats"),
    ],
  });

  // ── Settings ─────────────────────────────────────────────────────────────
  A({
    id: "settings-username", group: "settings", scene: "Pro creator", title: "Change your username",
    summary: "Tap the Username row; one field checks availability as you type; a warning says the old link stops working.",
    what: ["Settings is one short column: Account, Connections, Plan. Account reads like Instagram's Edit profile: label left, value right, one line each.", "The old link breaking is said before anything changes, in the confirmation."],
    states: ["Row", "Taken", "Available", "Confirm", "Changed"],
    ui: "rowList, Modal (sheet) with boxField, AlertDialog (warning)", prod: "components/bio/editor/settings-section.tsx (username)",
    outcome: "The page moved to linkee.bio/maya.studio — My Page shows the new address.",
    setup: (T) => T.scene("maya", "#/app/settings"),
    steps: [
      S("Username: linkee.bio/maya. Tap it.", '[data-action="username"]', (T) => T.click('[data-action="username"]'), { cta: "Edit username" }),
      S("A taken name says so at once.", "#acc-slug", (T) => T.type("#acc-slug", "studio"), { cta: "Type “studio”" }),
      S("A free one turns green.", "#acc-slug", (T) => T.type("#acc-slug", "maya.studio"), { cta: "Type “maya.studio”" }),
      S("Save…", shDone, (T) => T.click(shDone), { cta: "Save" }),
      S("…asks first: linkee.bio/maya stops working right away.", ".modal__dialog", async (T) => { await T.click(btn1); await T.wait(800); }, { cta: "Change username", doing: "Saving…" }),
      S("Done. My Page shows the new address, ready to copy.", ".lk-toasts .toast", async (T) => { await T.click(navTo("#/app/page")); await T.$("[data-canvas]", 3000); }, { cta: "Go to My Page" }),
      S("linkee.bio/maya.studio, with Copy right next to it.", ".lk-address"),
    ],
  });
  A({
    id: "settings-hide", group: "settings", scene: "Pro creator", title: "Hide your page",
    summary: "The Public page switch takes your page offline without deleting anything.",
    ui: "rowList, Switch", prod: "components/bio/editor/settings-section.tsx (Published)",
    outcome: "My Page shows a “Hidden” chip; visitors see “This page isn't available”.",
    setup: (T) => T.scene("maya", "#/app/settings"),
    steps: [
      S("Public page is on: anyone with your link can see it.", '[data-action="published"]', (T) => T.click('[data-action="published"]'), { cta: "Hide it" }),
      S("Now hidden — your links and Analytics are kept.", "#account"),
      S("My Page reminds you with a chip.", null, async (T) => { await T.click(navTo("#/app/page")); await T.$("[data-canvas]", 3000); }, { cta: "Go to My Page" }),
      S("“Hidden” sits next to the address and links back to this setting.", ".lk-address__chip"),
    ],
  });
  A({
    id: "settings-fb-pages", group: "settings", scene: "Pro creator", title: "Connect more Facebook Pages",
    summary: "“Facebook Page” sits next to “Instagram” in the Connections header; pick Pages on Facebook's screen; each becomes its own connection.",
    what: ["Both networks are visible buttons in the Connections header instead of a Connect menu, so the choice is made before anything opens."],
    ui: "Button ×2, Modal, toggle list", prod: "app/api/social/facebook/callback/route.ts",
    outcome: "“Studio Classes PDX” is a new connection and a new place for New post.",
    setup: (T) => T.scene("maya", "#/app/settings?section=connections"),
    steps: [
      S("Connect buttons for Instagram and a Facebook Page sit in the section header.", '#connections [data-action="connect-fb"]', async (T) => { await T.click('#connections [data-action="connect-fb"]'); await T.click(btn1); }, { cta: "Facebook Page" }),
      S("Facebook's screen (simulated): choose which Pages Linkee may post to.", '[data-page="p2"]', (T) => T.click('[data-page="p2"]'), { cta: "Select a 2nd Page" }),
      S("Continue.", '[data-consent="allow"]', async (T) => { await T.click('[data-consent="allow"]'); await T.until(() => L.state.accounts.length > 2, 4000); }, { cta: "Continue", doing: "Connecting…" }),
      S("Each Page is its own connection.", "#connections"),
    ],
  });
  A({
    id: "settings-disconnect", group: "settings", scene: "Pro creator", title: "Disconnect an account",
    summary: "A dialog spells out what stops working and what's kept.",
    ui: "Button ghost, AlertDialog (danger)", prod: "components/social/connected-accounts.tsx",
    outcome: "The Facebook Page is gone from Connections and from New post.",
    setup: (T) => T.scene("maya", "#/app/settings?section=connections"),
    steps: [
      S("Each account has its own Disconnect button — no row menu to open.", '[data-acct="fb1"] [data-action="disconnect"]', (T) => T.click('[data-acct="fb1"] [data-action="disconnect"]'), { cta: "Disconnect" }),
      S("The dialog says exactly what changes.", ".modal__dialog", async (T) => { await T.click(btn1); await T.wait(900); }, { cta: "Confirm", doing: "Disconnecting…" }),
      S("Removed.", "#connections"),
    ],
  });
  A({
    id: "settings-limit", group: "settings", scene: "Free creator, 3 connections", title: "Connection limit reached",
    summary: "Free allows 3 connections; at the limit, Connect explains why before you leave for Instagram.",
    what: ["The connect buttons stay in the same place at every count, so they're always findable; at the limit they explain the limit instead of quietly disappearing."],
    ui: "Button, Modal (warning)", prod: "lib/plans.ts maxSocialAccounts",
    outcome: "The limit and the two ways out (disconnect one, or upgrade) are explained before leaving Linkee.",
    setup: (T) => T.scene("free", "#/app/settings?section=connections", (s) => { s.accounts.push({ id: "fb2", provider: "FACEBOOK", name: "Studio Classes PDX", handle: "Facebook Page", status: "CONNECTED", connectedAt: "Connected Oct 9" }); }),
    steps: [
      S("3 of 3 connections on Free.", "#connections > p"),
      S("Try to add another.", '#connections [data-action="connect-fb"]', async (T) => { await T.click('#connections [data-action="connect-fb"]'); await T.$(".modal__dialog", 3000); }, { cta: "Facebook Page" }),
      S("The dialog explains the limit: disconnect one, or upgrade for more.", ".modal__dialog", (T) => T.click('.modal__footer [data-modal-btn="0"]'), { cta: "OK" }),
      S("Nothing changed; you're back on Connections.", "#connections"),
    ],
  });
  A({
    id: "settings-plan", group: "settings", scene: "Free creator", title: "See your plan and upgrade",
    summary: "One row: your plan, what Pro adds, and Upgrade to Pro.",
    what: ["A single row replaces the Free-vs-Pro table; the landing page already compares plans."],
    ui: "Settings row, Button primary", prod: "lib/plans.ts",
    outcome: "The upgrade dialog copies the contact address.",
    setup: (T) => T.scene("free", "#/app/settings?section=plan"),
    steps: [
      S("Linkee Free, and in one line what Pro adds. (Pro creators see Contact support here.)", "#plan .lk-setrow"),
      S("Upgrade to Pro.", '#plan [data-action="upgrade"]', (T) => T.click('#plan [data-action="upgrade"]'), { cta: "Upgrade to Pro" }),
      S("“Contact us to upgrade” copies the address — no fake checkout.", btn1, (T) => T.click(btn1), { cta: "Contact us" }),
    ],
  });

  // ── Navigation & account ─────────────────────────────────────────────────
  // The visible nav: top bar on desktop, bottom tab bar on phones.
  const navBar = () => L.$$(".lk-nav, .lk-tabbar").find((el) => el.offsetParent !== null);
  const navLink = (href) => () => navBar()?.querySelector(`a[href="${href}"]`);
  A({
    id: "nav-tabs", group: "global", scene: "Pro creator", title: "Move between the four areas",
    summary: "My Page, Comments (with the waiting badge), Automations, Analytics — nothing deeper.",
    what: ["Four destinations, one word each. New post lives in Comments, next to the comments it will bring in, so it highlights Comments.", "On phones the same four move to a bottom tab bar; the top bar keeps the logo and your avatar."],
    ui: "Navbar / bottom tab bar", prod: "components/layout/app-shell.tsx",
    outcome: "Every area is one click from every other.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("Four destinations. On phones they move to a bottom tab bar.", navBar),
      S("Comments — the badge counts comments waiting for you. New post starts here too.", navLink("#/app/comments"), (T) => T.click(navLink("#/app/comments")), { cta: "Comments" }),
      S("Automations — Comment to DM, Auto-reply and your Reply style.", navLink("#/app/automations"), (T) => T.click(navLink("#/app/automations")), { cta: "Automations" }),
      S("Analytics — Views, Clicks and Click rate.", navLink("#/app/analytics"), (T) => T.click(navLink("#/app/analytics")), { cta: "Analytics" }),
    ],
  });
  A({
    id: "nav-menu", group: "global", scene: "Pro creator", title: "Account menu: Referrals, Settings, Log out",
    summary: "The avatar shows who's signed in (name, email, plan) and holds Referrals, Settings and Log out — on phones too.",
    what: ["Things you visit now and then live behind your avatar, so the main nav stays four words.", "While you're on Referrals or Settings, the avatar carries the highlight ring instead of a nav item."],
    ui: "Dropdown (Avatar trigger), Menu", prod: "components/layout/app-shell.tsx UserMenu",
    outcome: "Settings opened from the menu; then logged out, back on the landing page.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("The avatar opens your name, email and plan, then Referrals, Settings and Log out.", "[data-shell=menu]", (T) => T.click("[data-shell=menu]"), { cta: "Open menu" }),
      S("Settings.", T0Text("Settings"), (T) => T.click(T0Text("Settings")), { cta: "Settings" }),
      S("No nav item lights up here; the avatar shows where you are.", "[data-shell=menu]", (T) => T.click("[data-shell=menu]"), { cta: "Open menu" }),
      S("Log out.", T0Text("Log out"), (T) => T.click(T0Text("Log out")), { cta: "Log out" }),
      S("Back on the landing page; the top bar offers Log in again.", ".lk-mkt-nav"),
    ],
  });
  A({
    id: "nav-old-links", group: "global", scene: "Pro creator", title: "Old Inbox links still work",
    summary: "Bookmarks to the old Inbox open Comments; the old New post address opens New post.",
    what: ["Inbox is now called Comments everywhere. Saved links keep working, including a link to one post."],
    ui: "Router redirect", prod: "New in prototype",
    outcome: "#/app/inbox?post=p2 opened Comments on that post.",
    setup: (T) => T.scene("maya", "#/app/page"),
    steps: [
      S("An old link to one post in the Inbox opens that post in Comments.", navLink("#/app/comments"), async (T) => { location.hash = "#/app/inbox?post=p2"; await T.wait(400); }, { cta: "Open old link" }),
      S("Comments is highlighted, on the same post.", navLink("#/app/comments")),
    ],
  });

  // Menu item by label (targets resolve lazily, once a menu is open).
  function T0Text(label) { return () => L.T.byText(".lk-pop .menu-item", label)(); }
})();
