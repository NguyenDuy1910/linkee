/* Linkee UX preview — product constants (mirroring lib/bio.ts, lib/plans.ts, lib/ai/preferences.ts,
   lib/publishing-rules.ts) and local mock data. Everything is simulated in memory. */
(function () {
  const L = (window.L = window.L || {});

  // ── Product constants (source: production code) ────────────────────────────
  // Templates (Design → Template). Each one is a complete look, like a real product: colors, generated
  // background art, and its own Font, Corners and Button style (applied when it's picked; changeable after).
  // btnBorder / btnShadow are button details that hold while the template's own colors are in use.
  const tplArt = (body, defs = "") => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 375 812" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`);
  const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const glow = (id, cx, cy, r, color, o) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${color}" stop-opacity="${o}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  const flower = (x, y, r, c) => `${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + Math.cos((a * Math.PI) / 180) * r * 0.9).toFixed(1)}" cy="${(y + Math.sin((a * Math.PI) / 180) * r * 0.9).toFixed(1)}" r="${(r * 0.62).toFixed(1)}" fill="${c}"/>`).join("")}<circle cx="${x}" cy="${y}" r="${(r * 0.45).toFixed(1)}" fill="#ffd166"/>`;
  const ART = {
    midnight: () => { const r = rand(7); return tplArt(`<rect width="375" height="812" fill="url(#a)"/><rect width="375" height="812" fill="url(#b)"/>${[...Array(46)].map(() => `<circle cx="${(r() * 375).toFixed(1)}" cy="${(r() * 812).toFixed(1)}" r="${(0.5 + r() * 1.3).toFixed(2)}" fill="#fff" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`).join("")}<circle cx="306" cy="92" r="24" fill="#f4f5fb" opacity=".92"/><circle cx="317" cy="84" r="22" fill="#0d1226"/>`, glow("a", 0.85, 0.06, 0.6, "#7c6cff", 0.55) + glow("b", 0.08, 0.95, 0.6, "#22d3ee", 0.28)); },
    sunset: () => tplArt(`<ellipse cx="78" cy="118" rx="72" ry="13" fill="#fff" opacity=".32"/><ellipse cx="300" cy="176" rx="58" ry="10" fill="#fff" opacity=".26"/><circle cx="187" cy="770" r="168" fill="url(#s)" mask="url(#m)" opacity=".92"/><path d="M0 812V704l64-34 58 26 82-66 70 48 101-38v172z" fill="#b84a78" opacity=".5"/>`, `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset="1" stop-color="#ff9f6b"/></linearGradient><mask id="m"><rect width="375" height="812" fill="#fff"/>${[[668, 5], [690, 7], [712, 9], [736, 11]].map(([y, h]) => `<rect y="${y}" width="375" height="${h}" fill="#000"/>`).join("")}</mask>`),
    forest: () => { const r = rand(11); return tplArt(`<g fill="#21463c"><ellipse cx="338" cy="36" rx="78" ry="22" transform="rotate(-32 338 36)"/><ellipse cx="300" cy="-6" rx="60" ry="18" transform="rotate(-12 300 -6)"/><ellipse cx="18" cy="96" rx="62" ry="17" transform="rotate(38 18 96)"/></g><path d="M0 688c90-48 170-30 240 10s110 20 135-8V812H0z" fill="#1f4038"/><path d="M0 742c100-40 200 20 375-12V812H0z" fill="#29513f"/>${[...Array(14)].map(() => `<circle cx="${(r() * 375).toFixed(1)}" cy="${(160 + r() * 480).toFixed(1)}" r="${(1 + r() * 1.6).toFixed(2)}" fill="#e8f5c8" opacity="${(0.2 + r() * 0.4).toFixed(2)}"/>`).join("")}`); },
    lavender: () => tplArt(`<rect width="375" height="812" fill="url(#a)"/><rect width="375" height="812" fill="url(#b)"/><rect width="375" height="812" fill="url(#c)"/>`, glow("a", 0.05, 0.12, 0.55, "#ffbfe0", 0.75) + glow("b", 0.95, 0.88, 0.6, "#b4ceff", 0.8) + glow("c", 0.92, 0.08, 0.4, "#c8b4ff", 0.6)),
    sand: () => tplArt(`<circle cx="298" cy="118" r="58" fill="#e9c69c" opacity=".55"/><path d="M-24 812V646a112 112 0 0 1 224 0v166z" fill="#e8dbc8"/><path d="M252 812V706a68 68 0 0 1 136 0v106" fill="none" stroke="#d6c2a6" stroke-width="3"/><path d="M0 768q190-62 375 0v44H0z" fill="#e2d1b9"/>`),
    ocean: () => tplArt(`<rect width="375" height="812" fill="url(#a)"/>${[...Array(9)].map((_, i) => `<path d="M-20 ${560 + i * 30}q47-16 94 0t94 0t94 0t94 0t94 0" fill="none" stroke="#fff" stroke-width="2" opacity="${(0.06 + i * 0.02).toFixed(2)}"/>`).join("")}${[[48, 140, 9], [70, 176, 5], [318, 250, 7], [300, 286, 4]].map(([x, y, rr]) => `<circle cx="${x}" cy="${y}" r="${rr}" fill="none" stroke="#fff" stroke-width="1.5" opacity=".3"/>`).join("")}`, glow("a", 0.5, 0, 0.7, "#7fdcff", 0.35)),
    pop: () => tplArt(`${[...Array(64)].map((_, i) => { const c = i % 8, row = Math.floor(i / 8); const rr = Math.max(0.6, 4.2 - (c + row) * 0.3); return `<circle cx="${375 - 14 - c * 16}" cy="${18 + row * 16}" r="${rr.toFixed(2)}" fill="#111"/>`; }).join("")}<path d="M44 92l9 19 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3z" fill="#ff5ca8" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/><path d="M-10 752q25-30 50 0t50 0t50 0t50 0" fill="none" stroke="#ff5ca8" stroke-width="10" stroke-linecap="round"/><circle cx="332" cy="764" r="42" fill="#4d7cff" stroke="#111" stroke-width="3"/>`),
    bloom: () => tplArt(`<g fill="#8cc49a" opacity=".8"><ellipse cx="86" cy="104" rx="20" ry="8" transform="rotate(-30 86 104)"/><ellipse cx="262" cy="760" rx="22" ry="9" transform="rotate(25 262 760)"/><ellipse cx="96" cy="748" rx="18" ry="7" transform="rotate(-40 96 748)"/></g>${flower(42, 70, 26, "#ff9fbe")}${flower(330, 128, 18, "#ffb3c9")}${flower(302, 742, 34, "#ff8fb3")}${flower(58, 776, 20, "#ffc2d4")}${flower(352, 34, 12, "#ff8fb3")}`),
    terrazzo: () => { const r = rand(23); const C = ["#e07a5f", "#81b29a", "#f2cc8f", "#3d405b", "#c9ada7"]; return tplArt([...Array(80)].map(() => { const x = r() * 375, y = r() * 812, s = 3 + r() * 8; const pts = [0, 1, 2, 3].map((k) => { const a = k * 1.57 + r() * 1.2; const d = s * (0.6 + r() * 0.6); return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`; }).join(" "); return `<polygon points="${pts}" fill="${C[Math.floor(r() * C.length)]}" opacity=".75"/>`; }).join("")); },
  };
  L.THEMES = [
    { id: "minimal", label: "Minimal", background: "#fafafa", base: "#fafafa", text: "#18181b", muted: "#52525b", accent: "#18181b", accentText: "#ffffff", font: "sans", shape: "rounded", fill: "solid" },
    { id: "midnight", label: "Midnight", background: "linear-gradient(180deg, #0b1020 0%, #151b33 100%)", base: "#10152a", text: "#f4f5fb", muted: "#a7adc6", accent: "#f4f5fb", accentText: "#10152a", font: "display", shape: "pill", fill: "outline" },
    { id: "sunset", label: "Sunset", background: "linear-gradient(160deg, #ffb88c 0%, #ff8a7a 45%, #de6fa1 100%)", base: "#ff8a7a", text: "#2a0f1c", muted: "#5b2a3d", accent: "#2a0f1c", accentText: "#fff4ef", font: "display", shape: "pill", fill: "solid" },
    { id: "forest", label: "Forest", background: "#16302b", base: "#16302b", text: "#eef5ef", muted: "#a9c2b4", accent: "#d9ead3", accentText: "#16302b", font: "serif", shape: "rounded", fill: "soft" },
    { id: "lavender", label: "Lavender", background: "linear-gradient(180deg, #f3efff 0%, #e6defc 100%)", base: "#ece6fe", text: "#2b2045", muted: "#5f5480", accent: "#5b45c9", accentText: "#ffffff", font: "rounded", shape: "pill", fill: "solid" },
    { id: "sand", label: "Sand", background: "#f3ece1", base: "#f3ece1", text: "#3b2f24", muted: "#6e5e4e", accent: "#3b2f24", accentText: "#f8f3ea", font: "serif", shape: "pill", fill: "solid" },
    { id: "ocean", label: "Ocean", background: "linear-gradient(180deg, #063a5b 0%, #0a7ea4 100%)", base: "#0b5c80", text: "#f0f9ff", muted: "#b5dcef", accent: "#ffffff", accentText: "#063a5b", font: "sans", shape: "rounded", fill: "solid" },
    { id: "pop", label: "Pop", background: "#ffd84d", base: "#ffd84d", text: "#111111", muted: "#3d3a2a", accent: "#ffffff", accentText: "#111111", btnBorder: "#111111", btnShadow: "4px 4px 0 #111111", font: "display", shape: "square", fill: "solid" },
    { id: "bloom", label: "Bloom", background: "linear-gradient(180deg, #ffeef3 0%, #ffd3df 100%)", base: "#ffe4ec", text: "#4a1530", muted: "#7d4560", accent: "#d63f7a", accentText: "#ffffff", font: "script", shape: "pill", fill: "solid" },
    { id: "terrazzo", label: "Terrazzo", background: "#f6f1ea", base: "#f6f1ea", text: "#2d2a26", muted: "#6b645b", accent: "#2d2a26", accentText: "#f6f1ea", btnShadow: "3px 3px 0 #e07a5f", font: "mono", shape: "square", fill: "outline" },
  ].map((t) => (ART[t.id] ? { ...t, art: ART[t.id]() } : t));
  /** A template's complete look, as stored in page.theme. */
  L.lookTheme = (id) => {
    const t = L.THEMES.find((x) => x.id === id) || L.THEMES[0];
    return { preset: t.id, font: t.font, buttonShape: t.shape, buttonFill: t.fill, background: null, text: null, accent: null };
  };
  // Creator page fonts (Design → Font), real web fonts so samples look the same on every OS. `scale`
  // evens out optical size (Caveat runs small). Separate from the product font (Geologica).
  L.FONTS = [
    { id: "sans", label: "Sans", stack: '"Inter", ui-sans-serif, system-ui, sans-serif' },
    { id: "serif", label: "Serif", stack: '"Fraunces", ui-serif, Georgia, serif' },
    { id: "mono", label: "Mono", stack: '"Space Mono", ui-monospace, Menlo, monospace', scale: 0.92 },
    { id: "rounded", label: "Rounded", stack: '"Nunito", ui-rounded, system-ui, sans-serif' },
    { id: "display", label: "Display", stack: '"Bricolage Grotesque", system-ui, sans-serif' },
    { id: "script", label: "Script", stack: '"Caveat", "Segoe Script", cursive', scale: 1.3 },
  ];
  // Corners (stored as theme.buttonShape) and Button style (theme.buttonFill), in display order.
  L.SHAPES = [
    { id: "square", label: "Square", radius: "4px" },
    { id: "rounded", label: "Rounded", radius: "14px" },
    { id: "pill", label: "Pill", radius: "9999px" },
  ];
  L.FILLS = [
    { id: "solid", label: "Solid" },
    { id: "outline", label: "Outline" },
    { id: "soft", label: "Soft" },
  ];
  L.SOCIALS = [
    { id: "instagram", label: "Instagram", icon: "logo-instagram", placeholder: "instagram.com/yourname" },
    { id: "tiktok", label: "TikTok", icon: "logo-tiktok", placeholder: "tiktok.com/@yourname" },
    { id: "youtube", label: "YouTube", icon: "logo-youtube", placeholder: "youtube.com/@yourname" },
    { id: "x", label: "X", icon: "logo-x", placeholder: "x.com/yourname" },
    { id: "threads", label: "Threads", icon: "logo-threads", placeholder: "threads.net/@yourname" },
    { id: "facebook", label: "Facebook", icon: "logo-facebook", placeholder: "facebook.com/yourpage" },
    { id: "linkedin", label: "LinkedIn", icon: "logo-linkedin", placeholder: "linkedin.com/in/yourname" },
    { id: "github", label: "GitHub", icon: "logo-github", placeholder: "github.com/yourname" },
    { id: "telegram", label: "Telegram", icon: "logo-telegram", placeholder: "t.me/yourname" },
    { id: "email", label: "Email", icon: "envelope", placeholder: "you@example.com" },
    { id: "website", label: "Website", icon: "globe", placeholder: "yourwebsite.com" },
  ];
  L.TONES = [
    { id: "FRIENDLY", label: "Friendly", description: "Warm and approachable, like talking to a regular." },
    { id: "PROFESSIONAL", label: "Professional", description: "Polished and courteous. Good for brands and services." },
    { id: "PLAYFUL", label: "Playful", description: "Light and fun, with the occasional emoji." },
  ];
  L.LANGUAGES = [
    ["auto", "Match the commenter's language"], ["en", "English"], ["es", "Spanish"], ["pt-BR", "Portuguese (Brazil)"],
    ["fr", "French"], ["de", "German"], ["it", "Italian"], ["nl", "Dutch"], ["vi", "Vietnamese"], ["id", "Indonesian"],
    ["ja", "Japanese"], ["ko", "Korean"], ["zh-Hans", "Chinese (Simplified)"], ["hi", "Hindi"],
  ];
  L.PLANS = {
    FREE: { label: "Free", ai: false, publishing: false, suggestionsPerDay: 0, autoRepliesPerDay: 0, maxAccounts: 3 },
    PRO: { label: "Pro", ai: true, publishing: true, suggestionsPerDay: 200, autoRepliesPerDay: 100, maxAccounts: 10 },
  };
  L.LIMITS = { slugMax: 30, nameMax: 60, bioMax: 160, linkTitleMax: 80, maxLinks: 50, maxSocials: 12, brandMax: 500, captionIG: 2200, captionFB: 63206, maxMedia: 10 };
  L.RESERVED = ["admin", "api", "app", "dashboard", "login", "signup", "settings", "go", "media", "help", "about", "pricing", "linkee", "terms", "privacy", "data-deletion"];
  L.TAKEN = ["maya", "jordan", "alex", "studio", "shop", "sam"];

  // ── Generated artwork (offline, no stock photos) ──────────────────────────
  const svgUri = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  L.art = function (kind) {
    const A = {
      jar: ["#e9e1d4", "#d8cbb6", `<ellipse cx="200" cy="215" rx="112" ry="118" fill="#f6f1e8"/><ellipse cx="200" cy="112" rx="40" ry="10" fill="#e5dccd"/><path d="M168 330c20 8 44 8 64 0" stroke="#d8cbb6" stroke-width="6" fill="none"/><path d="M226 150l8 30-6 22" stroke="#b9a68b" stroke-width="2" fill="none"/>`],
      plates: ["#d9e3e1", "#b8cbc6", `<circle cx="160" cy="190" r="110" fill="#f3f1ea"/><circle cx="160" cy="190" r="80" fill="#e8e4d8"/><circle cx="270" cy="250" r="90" fill="#9fb8c4"/><circle cx="270" cy="250" r="62" fill="#b6cbd4"/>${[...Array(26)].map((_, i) => `<circle cx="${100 + ((i * 53) % 220)}" cy="${120 + ((i * 37) % 160)}" r="2.2" fill="#6b5f50" opacity=".55"/>`).join("")}`],
      mugs: ["#efe6dc", "#dccab6", `<rect x="90" y="150" width="110" height="130" rx="18" fill="#c57b57"/><path d="M200 180c40 0 40 70 0 70" stroke="#c57b57" stroke-width="16" fill="none"/><rect x="225" y="170" width="95" height="110" rx="16" fill="#f4efe6"/><path d="M320 195c32 0 32 58 0 58" stroke="#f4efe6" stroke-width="14" fill="none"/><rect x="90" y="150" width="110" height="26" rx="10" fill="#a9603f"/>`],
      kiln: ["#2a2622", "#3d342c", `<rect x="80" y="80" width="240" height="240" rx="24" fill="#4a3f35"/><rect x="104" y="104" width="192" height="192" rx="14" fill="#f2a65a" opacity=".85"/><circle cx="160" cy="230" r="34" fill="#e8d9c3"/><rect x="210" y="180" width="54" height="84" rx="14" fill="#8fa9a3"/>`],
      tiles: ["#f1ede6", "#e2dbcf", [..."012345678"].map((n, i) => `<rect x="${70 + (i % 3) * 90}" y="${70 + Math.floor(i / 3) * 90}" width="78" height="78" rx="10" fill="${["#8fa9a3", "#c57b57", "#e8dcc4", "#5b6f8c", "#d9b26f", "#a3b18a", "#b07d90", "#f4efe6", "#6d8a7e"][i]}"/>`).join("")],
      studio: ["#e8e3da", "#d5ccbf", `<rect x="0" y="250" width="400" height="150" fill="#cdbfa9"/><circle cx="200" cy="245" r="96" fill="#9c8f7d"/><ellipse cx="200" cy="200" rx="54" ry="40" fill="#bfa58a"/><rect x="176" y="150" width="48" height="56" rx="20" fill="#cdb497"/>`],
      vase: ["#dfe6ee", "#c6d2df", `<path d="M170 90h60c0 40 50 60 50 140s-50 100-80 100-80-20-80-100 50-100 50-140z" fill="#5b6f8c"/><path d="M170 90h60" stroke="#46566e" stroke-width="10"/>`],
      bowl: ["#f4ead9", "#e8d6b9", `<path d="M90 190h220c0 80-50 120-110 120S90 270 90 190z" fill="#a3b18a"/><ellipse cx="200" cy="190" rx="110" ry="22" fill="#c4cfae"/>`],
    };
    const [bg1, bg2, body] = A[kind] || A.jar;
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/>${body}</svg>`);
  };
  L.LIBRARY = ["jar", "plates", "mugs", "vase", "bowl", "studio", "kiln", "tiles"]; // "camera roll" for uploads
  L.AVATAR_MAYA = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#d9c7ae"/><circle cx="100" cy="82" r="38" fill="#7a5b44"/><circle cx="100" cy="88" r="30" fill="#e7c9a9"/><path d="M62 78c4-30 30-44 52-38 22 6 30 26 26 42-10-14-30-20-44-18-14 2-26 8-34 14z" fill="#5a3f2e"/><path d="M40 200c6-46 34-68 60-68s54 22 60 68z" fill="#8a9a7b"/></svg>`);

  // ── Persona fixtures ──────────────────────────────────────────────────────
  const mayaPage = () => ({
    displayName: "Maya Rivers",
    bio: "Ceramics, slow mornings & studio notes. New pieces every first Friday.",
    avatar: L.AVATAR_MAYA,
    theme: { preset: "sand", font: "serif", buttonShape: "pill", buttonFill: "solid", background: null, text: null, accent: null },
    socials: [
      { platform: "instagram", url: "instagram.com/maya.makes" },
      { platform: "tiktok", url: "tiktok.com/@mayamakes" },
      { platform: "youtube", url: "youtube.com/@mayarivers" },
      { platform: "email", url: "hello@mayarivers.studio" },
    ],
    links: [
      { id: "l1", title: "Shop the spring collection", url: "mayarivers.studio/shop", visible: true, clicks: 1284 },
      { id: "l2", title: "Studio notes — monthly newsletter", url: "mayarivers.substack.com", visible: true, clicks: 412 },
      { id: "l3", title: "Watch: throwing a moon jar (12 min)", url: "youtube.com/watch?v=moonjar7", visible: true, clicks: 236 },
      { id: "l4", title: "Book a wheel class in Portland", url: "mayarivers.studio/classes", visible: true, clicks: 97 },
      { id: "l5", title: "Holiday market — Dec 14", url: "mayarivers.studio/market", visible: false, clicks: 0 },
    ],
  });
  const emptyPage = (name) => ({
    displayName: name || "",
    bio: "",
    avatar: null,
    theme: { preset: "minimal", font: "sans", buttonShape: "rounded", buttonFill: "solid", background: null, text: null, accent: null },
    socials: [],
    links: [],
  });
  const mayaAccounts = (igStatus) => [
    { id: "ig1", provider: "INSTAGRAM", name: "Maya Rivers", handle: "maya.makes", status: igStatus, connectedAt: "Connected Oct 2" },
    { id: "fb1", provider: "FACEBOOK", name: "Maya Rivers Ceramics", handle: "Facebook Page", status: "CONNECTED", connectedAt: "Connected Oct 2" },
  ];
  // ── Engagement model ──────────────────────────────────────────────────────
  // Three ideas stay separate in data, even though Comments shows them as one thread under a post:
  //   event type   what happened           events[].type  COMMENT · DM_IN · REPLY · DM_OUT · AUTO_REPLY
  //   intent       what the person wants   convo.cat      INTERESTED · QUESTION · FEEDBACK · OTHER
  //   attention    does the creator act    convo.status   TODO · DONE
  // A conversation is one person on one post. Comments on different posts never merge.
  L.CATS = [
    { id: "INTERESTED", label: "Interested", one: "Interested" },
    { id: "QUESTION", label: "Questions", one: "Questions" },
    { id: "FEEDBACK", label: "Feedback", one: "Feedback" },
    { id: "OTHER", label: "Other", one: "Other" },
  ];
  L.LIMITS.privateMessageMax = 1000; // Instagram private replies allow 1,000 characters
  const norm = (t) => String(t || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  // Rule-based stand-in for the AI classifier. Order matters: buying intent beats "it's a question".
  const INTEREST = /\b(price|prices|pricing|how much|cost|buy|purchase|order|available|in stock|sold out|where can i (get|buy)|i want (one|it|this))\b/;
  L.classify = (text) => {
    const t = norm(text);
    if (INTEREST.test(t)) return "INTERESTED";
    if (/\?/.test(t) || /^(what|when|where|why|who|how|do|does|did|is|are|can|could|will|would|should)\b/.test(t)) return "QUESTION";
    if (/(love|beautiful|gorgeous|perfect|amazing|stunning|obsessed|great|thank|😍|🤍|❤|✨|🔥)/u.test(t)) return "FEEDBACK";
    return "OTHER";
  };

  // Posts published through Linkee. Every comment belongs to one post.
  const mayaPosts = () => [
    { id: "p1", art: "jar", caption: "Moon jar no. 7 — fourteen hours on the wheel, three firings, one tiny crack I've decided to love. $45, link in bio.", when: "Today, 8:05 AM",
      targets: [{ account: "ig1", status: "PUBLISHED" }, { account: "fb1", status: "PUBLISHED" }] },
    { id: "p2", art: "plates", caption: "Spring collection drops Friday at 10am PT. Speckled stoneware, six new glazes. #ceramics #stoneware", when: "Yesterday, 9:12 AM",
      targets: [{ account: "ig1", status: "PUBLISHED" }, { account: "fb1", status: "PUBLISHED" }] },
    { id: "p3", art: "mugs", caption: "Studio morning. Trimming feet on the new mugs.", when: "Nov 1, 7:30 AM",
      targets: [{ account: "ig1", status: "PUBLISHED" }] },
    { id: "h2", art: "kiln", caption: "Kiln opening this Sunday! Come say hi at the studio, 2–5pm.", when: "Oct 30, 6:40 PM",
      targets: [{ account: "ig1", status: "PUBLISHED" }, { account: "fb1", status: "FAILED", error: "Facebook is limiting how often this Page can post. Try again in a few minutes." }] },
    { id: "h3", art: "tiles", caption: "Glaze test tiles, round two. Which one should make the cut?", when: "Oct 24, 11:05 AM",
      targets: [{ account: "ig1", status: "UNCONFIRMED", error: "Instagram didn't confirm this post. Check your profile before retrying so it isn't posted twice." }, { account: "fb1", status: "PUBLISHED" }] },
  ];
  let seq = 0;
  L.eid = () => "e" + ++seq + Math.random().toString(36).slice(2, 6);
  /** Builds a conversation; intent comes from the classifier, exactly as for live comments. */
  L.makeConvo = (id, user, post, events, extra = {}) => {
    const first = events.find((e) => e.type === "COMMENT" || e.type === "DM_IN");
    return { id, user, post, cat: L.classify(first?.text), catBy: "AUTO", status: "TODO", unread: false, dm: true, events: events.map((e) => ({ id: L.eid(), ...e })), ...extra };
  };
  const cm = (text, age) => ({ type: "COMMENT", text, age });
  const mayaConvos = () => [
    L.makeConvo("k1", "hannah.makes", "p1", [cm("Is the moon jar still available?? I've been dreaming about it since last week", "4m")], { unread: true }),
    L.makeConvo("k2", "jen.okafor", "p1", [cm("How much is shipping to Austin?", "9m"), { type: "REPLY", text: "Flat $8 anywhere in the US, Jen 🤍", age: "6m" }], { status: "DONE" }),
    L.makeConvo("k3", "theo_clay", "p2", [cm("What clay body do you use for these? The speckle is gorgeous", "18m")], { unread: true }),
    L.makeConvo("k4", "marco.design", "p1", [cm("price please! also do you make these in a bigger size?", "25m")], { unread: true }),
    L.makeConvo("k5", "lucia.r", "p2", [cm("Do you ship to Canada? 🇨🇦", "42m")], { unread: true }),
    L.makeConvo("k6", "bea.studio", "p1", [cm("Need this in my life. How do I order?", "1h")], { dm: false }),
    L.makeConvo("k7", "mo.bakes", "p3", [cm("When's the next wheel class? My sister wants to join for her birthday", "1h")]),
    L.makeConvo("k8", "danielkim", "p2", [cm("this glaze 😍😍", "2h")]),
    L.makeConvo("k9", "priya.designs", "p1", [cm("The crack makes it more beautiful honestly. Kintsugi next?", "3h")]),
    L.makeConvo("k10", "sam.ortiz", "p3", [cm("Got my mug yesterday and it's perfect. Coffee tastes better already", "5h"), { type: "AUTO_REPLY", text: "So happy it found a good home, Sam! Enjoy every cup ☕️", age: "5h" }], { status: "DONE" }),
    L.makeConvo("k11", "ella.w", "p2", [cm("Will there be more of the blue glaze?", "1d"), { type: "REPLY", text: "Yes! A small batch of the blue is in Friday's drop 💙", age: "1d" }], { status: "DONE" }),
    L.makeConvo("k12", "growth.boost.official", "p3", [cm("Get 10K real followers fast 👉 boostgram.io 🚀🚀", "1d")], { status: "DONE" }),
  ];
  // Mock AI drafts: written from the comment, the post and About you.
  L.SUGGESTIONS = {
    k1: { public: "It is! Moon Jar No. 7 is $45 and you can order it from the link in my bio 🤍", private: "Hi Hannah! Moon Jar No. 7 is still available — it's $45 and ships within 3–5 days. You can order it directly from my page: linkee.bio/maya 🤍" },
    k3: { public: "Thank you! It's a speckled buff stoneware fired to cone 6. The speckle comes from the iron in the clay.", private: "Hi Theo! Thanks for asking — it's a speckled buff stoneware fired to cone 6. The speckle comes from the iron in the clay." },
    k4: { public: "Thanks Marco! Each moon jar is one of a kind, so sizes vary a little. I don't take custom orders, but larger jars show up in my monthly drops.", private: "Hi Marco! Each moon jar is one of a kind, so sizes vary a little. I don't take custom orders, but larger jars come up in my drops on the first Friday of each month." },
    k5: { public: "We do! Canada shipping is available at checkout, usually 5–8 business days 🇨🇦", private: "Hi Lucia! Yes, I ship to Canada — choose it at checkout. It usually arrives in 5–8 business days." },
    k6: { public: "Thank you, Bea! It's $45 — the order link is in my bio 🤍", private: "Hi Bea! Moon Jar No. 7 is $45. You can order it directly from my page: linkee.bio/maya" },
    k7: { public: "Love that! Wheel classes book through the link in my bio — Saturday mornings still have a few spots.", private: "Hi Mo! Wheel classes book through linkee.bio/maya — Saturday mornings still have a few spots. Happy early birthday to your sister!" },
    k8: { public: "Thank you! That one's called Oat Milk — it's in Friday's spring drop 🤍", private: "Hi Daniel! That glaze is Oat Milk — it's in Friday's spring drop at 10am PT." },
    k9: { public: "Funny you ask — kintsugi is on my list for winter. Stay tuned!", private: "Hi Priya! Kintsugi is on my list for winter — I'll share it as soon as it's ready." },
  };
  /** Draft for a conversation. `attempt` > 0 ("New draft") moves past the scripted draft to a different one. */
  L.suggestFor = (s, c, mode, attempt = 0) => {
    const scripted = L.SUGGESTIONS[c.id];
    const lastIn = [...c.events].reverse().find((e) => e.type === "COMMENT" || e.type === "DM_IN");
    if (scripted && attempt % 2 === 0 && lastIn === c.events.find((e) => e.type === "COMMENT")) return scripted[mode];
    const n = (c.user.split(/[._\d]/)[0] || "there").replace(/^./, (x) => x.toUpperCase());
    const hi = mode === "private" ? `Hi ${n}! ` : "";
    const cat = L.classify(lastIn?.text);
    if (cat === "INTERESTED") return `${hi || "Thank you! "}You can find it through the link in my bio 🤍`;
    if (cat === "QUESTION") return `${hi || "Great question! "}Drops open at 10am PT on the first Friday of the month, and everything is on the link in my bio.`;
    if (cat === "FEEDBACK") return `${hi}Thank you so much${mode === "private" ? "" : `, ${n}`}! That means a lot 🤍`;
    return `${hi || `Thanks, ${n}! `}🤍`;
  };

  L.PERSONAS = {
    maya: { label: "Returning creator · Pro", hint: "Maya, busy page, Instagram + Facebook" },
    free: { label: "Returning creator · Free", hint: "Same page; AI drafts, Automations and New post locked" },
    reconnect: { label: "Connection expired", hint: "Instagram needs reconnecting" },
    new: { label: "Brand-new visitor", hint: "Starts at the landing page" },
  };
  // Feature files register seeds: L.SEEDS.<key> = (persona, base) => value; L.makeState stores it at base[key].
  L.SEEDS = {};

  // ── Prefilled sample data ────────────────────────────────────────────────
  // Reviewers click instead of type: forms open with realistic values. Action Explorer demos turn
  // this off while they play (they show validation on empty forms) and back on afterwards.
  L.prefill = true;
  L.SAMPLES = {
    signup: { slug: "alex.k", name: "Alex Kim", email: "alex@example.com", password: "Pottery-2026" },
    login: { email: "maya@mayarivers.studio", password: "ceramics-2026" },
    onboarding: { bio: "Plant-based recipes & weekly meal plans.", url: "youtube.com/@alexcooks", title: "YouTube" },
    links: [
      { url: "etsy.com/shop/mayarivers", title: "Etsy shop" },
      { url: "mayarivers.studio/gift-cards", title: "Gift cards for the holidays" },
      { url: "open.spotify.com/playlist/studio-mornings", title: "Studio mornings playlist" },
      { url: "patreon.com/mayarivers", title: "Support the studio on Patreon" },
    ],
    socials: { instagram: "instagram.com/maya.makes", tiktok: "tiktok.com/@mayamakes", youtube: "youtube.com/@mayarivers", x: "x.com/mayamakes", threads: "threads.net/@maya.makes", facebook: "facebook.com/mayariversceramics", linkedin: "linkedin.com/in/mayarivers", github: "github.com/mayarivers", telegram: "t.me/mayamakes", email: "hello@mayarivers.studio", website: "mayarivers.studio" },
    drafts: [
      { media: [["plates", "spring-plates.jpg"], ["jar", "moon-jar.jpg"]], caption: "Spring drop is live 🌱 Six new glazes, speckled stoneware and the moon jar you've all been asking about. Shop link in bio.\n\n#ceramics #handmade #portlandmakers" },
      { media: [["mugs", "mugs-morning.jpg"]], caption: "Studio mornings ☕️ Trimming feet on the new mugs before the kiln fills up again. Which glaze should go in first?\n\n#pottery #studiolife" },
      { media: [["bowl", "bowl-detail.webp"], ["vase", "blue-vase.png"], ["tiles", "glaze-tests.jpg"]], caption: "Glaze tests, round three. Swipe for the blue that finally worked 💙 #glazetest #ceramics" },
    ],
  };
  /** A ready-to-publish draft (uploads already finished) for the connected destinations. */
  L.sampleDraft = (s, n = 0) => {
    const d = L.SAMPLES.drafts[n % L.SAMPLES.drafts.length];
    return {
      destinations: s.accounts.filter((a) => a.status === "CONNECTED").map((a) => a.id),
      media: d.media.map(([art, name]) => ({ id: L.uid ? L.uid() : Math.random().toString(36).slice(2, 9), art, kind: "IMAGE", name, w: 1080, h: 1350, progress: 100 })),
      caption: d.caption,
      sample: n,
    };
  };

  L.makeState = function (persona) {
    const posts = mayaPosts();
    const base = {
      persona,
      signedIn: persona !== "new",
      user: { name: "Maya Rivers", email: "maya@mayarivers.studio", slug: "maya", plan: "PRO" },
      page: mayaPage(),
      accounts: mayaAccounts("CONNECTED"),
      convos: mayaConvos(),
      ai: { tone: "FRIENDLY", language: "auto", brandContext: "I'm Maya, a ceramicist in Portland. Shop drops are first Fridays at 10am PT. Classes book through the link in bio. Never promise custom orders.", skipWords: ["giveaway", "price?", "collab"], autoReply: true, usage: { suggestions: 34, autoReplies: 12 } },
      history: posts,
      draft: { destinations: ["ig1", "fb1"], media: [], caption: "" },
      linkSample: 0,
      setup: { welcome: false }, // true once, right after onboarding: "Your page is live" on My Page
      comments: { post: "p1", cat: "ALL", active: "k1" },
      sim: { aiFails: false, publishFails: false },
    };
    if (persona === "free") {
      base.user.plan = "FREE";
      base.ai.autoReply = false;
      base.ai.usage = { suggestions: 0, autoReplies: 0 };
    }
    if (persona === "reconnect") base.accounts = mayaAccounts("NEEDS_RECONNECT");
    if (persona === "new") {
      base.user = { name: "", email: "", slug: "", plan: "FREE" };
      base.page = emptyPage("");
      base.accounts = [];
      base.convos = [];
      base.history = [];
      base.ai = { tone: "FRIENDLY", language: "auto", brandContext: "", skipWords: [], autoReply: false, usage: { suggestions: 0, autoReplies: 0 } };
      base.draft = { destinations: [], media: [], caption: "" };
      base.setup = { welcome: false };
      base.comments = { post: null, cat: "ALL", active: null };
    }
    if (L.prefill !== false && base.accounts.length) base.draft = L.sampleDraft(base, 0);
    base.saved = JSON.parse(JSON.stringify(base.page));
    for (const [key, seed] of Object.entries(L.SEEDS)) base[key] = seed(persona, base);
    return base;
  };
})();
