# Linkee — UX review

## Opening the preview

- **Live:** https://linkee-preview.bodangdiet.org (homelab, behind Cloudflare Access). See *Deploy* below.
- **Local:** open `ux-preview.html` directly in a browser (double-click works; no server, build or install).
- Geologica loads from Google Fonts when online; offline it falls back to the system font.
- The preview opens as **Maya, a Pro creator with a busy account**, and every form is **prefilled with
  sample data** (sign up, log in, onboarding, new social icons, a draft in New post, a new
  automation, preselected files in the file picker). Clicking is enough to see every result; typing is
  optional.
- **Prototype** (one dashed button, bottom left) is the only prototype tooling, styled to look different
  from the product. Its panel switches scenarios, jumps to any screen, simulates errors and resets, and
  holds **Explore all actions**, which opens the **Action Explorer** (also `?` anywhere): every action in
  the product, grouped by screen and searchable. Each action has a detail page (what happens, why it's
  designed that way, states, HeroUI components, production file) and can be:
  - **Played as a demo** — the scenario is set up, each step is spotlighted with a caption, and the demo
    clicks/types for you. Auto-play, pause, next step, restart; **Play all** per screen or everything.
  - **Tried yourself** — same setup, spotlight on where to start, and it notices when you've done it.
- State lasts for the browser session (sessionStorage, `linkee-ux-preview-v7`). **Prototype → Reset**
  starts over.

| Scenario | What it shows |
|---|---|
| Returning creator · Pro (default) | Busy page; Comments on posts with people waiting (comments, DMs, one person who can't get a DM, spam marked Skipped, one answered by Auto-reply); two automations (one on, one off); Instagram + Facebook connected; a ready New post draft; posts incl. a failed and an unconfirmed one; 180 days of Analytics; 5 Referrals sign-ups |
| Returning creator · Free | Same data; AI drafts, Post all, New post and the Automations page are locked and open the upgrade dialog |
| Connection expired | Instagram needs reconnecting: banners on Comments and Automations, replies disabled, Reconnect flow |
| Brand-new visitor | Landing → Sign up (email, Google or Instagram) → 2-step onboarding (Profile → Design) → My Page with the one-time welcome notice; empty Analytics and Referrals |

Error toggles: **AI draft fails**, **Facebook publish fails**. Typing `wrong` as the password on Log in
shows the credentials error. **Simulate a comment** (From: new person / new person with messages off / an
existing one · Post · Text) drops a comment into Comments (an automation keyword is answered by that
automation) and shows a "New comment from X" toast with Open.

### Simulated outside world

Everything that happens outside Linkee is mocked in detail and labeled **Simulated** (with a fake
browser address bar), so reviewers never mistake it for Linkee UI:

| Moment | What you see |
|---|---|
| Continue with Google (Sign up / Log in) | Google's account chooser (two accounts, "Use another account", Cancel). Cancel: "Google sign-in was cancelled. Nothing was created." |
| Continue with Instagram (Sign up / Log in) | Instagram's consent screen (account, permissions, Allow / Cancel, "Not you?"). Allow creates the Linkee account **and** connects that Instagram account ("Creating your account and connecting @handle…"); a personal account is refused with "Use Google or email, or switch to a Professional account." |
| Connect / reconnect Instagram | Linkee's permission primer → Instagram's consent screen → "Finishing…" → connected. Cancel and personal-account errors use production's exact copy. |
| Connect Facebook Pages | Facebook's Page chooser; each selected Page becomes its own connection and destination |
| Visitor taps a link | `/go/<id>` counts the click, 302 to the creator's site |
| Open a post on Instagram (image in the post head) | The post with its comments and replies in place |
| View a published post | Instagram post or Facebook Page post as published |
| Unconfirmed Instagram post | The profile grid with the post highlighted → mark as published |
| Add photos or a video | The device file picker with valid files, a 9:16 screenshot (too tall for the feed), a 1.2 GB video and a PDF (rejected at upload with production's rules) |

## Deploy

The preview ships on its own, with no environment and no backend:

| Piece | Where |
|---|---|
| Image | `ux_preview/Dockerfile`: `nginxinc/nginx-unprivileged` (non-root, port 8080, `/healthz`), static files only |
| CI/CD | `.github/workflows/ux-preview.yml`: on `ux_preview/**` changes to `main` → `ghcr.io/nguyenduy1910/linkee-ux-preview:sha-<7>` → homelab `bump-image` (stack `linkee-preview`) |
| Homelab | `homelab/stacks/linkee-preview/compose.yaml`: Traefik `linkee-preview.<BASE_DOMAIN>`, read-only filesystem, no env |

App releases (`release.yml`) ignore `ux_preview/**`, so preview changes never rebuild or redeploy the app.
Local: `docker build -t linkee-ux-preview ux_preview && docker run -p 8080:8080 linkee-ux-preview`.

## Files

| File | Purpose |
|---|---|
| `ux-preview.html` | Entry point |
| `styles/heroui.css` | HeroUI v3 component CSS compiled from the app's own `@heroui/styles` (generated) |
| `styles/app.css` | Linkee brand tokens + Geologica, layouts and product-only pieces (page card, fields, Comments hub, Automations, Analytics, Referrals) |
| `scripts/icons.js` | SVG sprite: `@gravity-ui/icons` (HeroUI's icon set, used by the app) + the app's brand marks (generated) |
| `scripts/ui.js` | Helpers that emit HeroUI markup (Button, Chip, Tabs, Switch, Alert, Modal, Dropdown, Toast), the two field patterns `L.boxField` / `L.rowList`, `L.sheetFooter`, the page card and the page renderer |
| `scripts/data.js` | Product constants mirrored from production code, plans, mock personas, `L.SEEDS` registry |
| `scripts/views-public.js` | Landing, Sign up, Log in, Onboarding, legal pages, public and unclaimed page |
| `scripts/views-page.js` | My Page (edited in place: inline editors for name, bio, photo, links, + Add and social icons), the Design sheet and the look pickers (`L.look.*`) shared with onboarding |
| `scripts/views-comments.js`, `scripts/views-post.js` | Comments (posts rail, selected post, AI drafts, Post all) and New post |
| `scripts/views-automations.js`, `views-analytics.js`, `views-referrals.js`, `views-settings.js` | Automations, Analytics, Referrals, Settings (each registers its own seed) |
| `scripts/app.js` | Router (incl. redirects), app shell, account menu, upgrade dialog, Prototype panel |
| `scripts/build-assets.mjs` | `node ux_preview/scripts/build-assets.mjs` regenerates both generated files |
| `scripts/mocks.js` | Simulated Google / Meta consent screens, Instagram/Facebook views, link redirect, file picker |
| `scripts/tour.js`, `scripts/tour-catalog.js` | Action Explorer: player (spotlight, captions, autoplay) and the catalog of scripted actions |

Icons: the brief suggested Lucide, but the production app uses `@gravity-ui/icons`, which is also
HeroUI's own icon set, so the preview uses it too. That keeps the design and the code consistent.

## Screen inventory

| # | Screen | Route | Key states shown |
|---|---|---|---|
| 1 | Landing | `#/` | One promise, Go to your page; showcase of three creator pages with no panel behind them (centre page live, side pages tucked behind; drag the pages sideways with the mouse, swipe, scroll sideways with two fingers on a trackpad, tap a side page, use the dots or ←/→ to bring another forward; auto-advance pauses on hover/focus, off with reduced motion); FAQ; signed-in CTA "My Page" |
| 2 | Sign up | `#/signup` (`?u=` prefills the Username, `?ref=` shows "Invited by …") | Continue with Google / Continue with Instagram, then email form (Username with `linkee.bio/` prefix, Name, Email, Password); live Username availability (taken → one-click alternative); inline errors; pending; "An account with this email already exists." |
| 3 | Log in | `#/login` | Continue with Google / Instagram; missing fields, wrong credentials alert, pending; "Welcome back, Maya" |
| 4 | Onboarding | `#/welcome` | "Step N of 2": **Profile** (rows: Photo, Name, Username, Bio; "Filled in from Instagram @handle" after Instagram sign-up) → **Design** (Template and Font pickers drawn as real pages / your name in each font); live page card; Skip for now; Back; Create my page lands on My Page |
| 5 | My Page | `#/app/page` | The page is the editor, edited in place with no dialogs for content: Name and Bio typed on the page; photo → file picker (× removes, Undo); a link turns into its inline editor (Title, URL, eye = Show on page, trash = Delete with Undo); "+ Add" → "Paste a link" field; social icons → inline list under them. Design (Template · Font · Corners · Button style · Background) is the only sheet and applies live. Helper line "Tap anything to edit it · drag links to reorder". Edits are a draft: "Unpublished changes" · Discard (Undo) · Publish / "Everything is live". Welcome notice, hidden links dimmed, drag / Alt+↑/↓ reorder with Undo, 50-link limit, Hidden chip. No traffic numbers here |
| 6 | Comments | `#/app/comments` (`?post=<id>` selects a post) | Page head "@handle · N waiting across your posts · Auto-reply on/off" (links to Automations), Check for new comments, New post (Free: locked). Not connected → "Your posts and their comments, together". Posts rail (phones: thumbnail strip). Selected post head with ✓ per network and inline fixes. "Comments · N waiting", **Post all N**, intent chips; each waiting comment holds its own reply box with an **AI draft** (Pro), New draft, Post / Send, "Reply by DM" / "Reply publicly", Skip; Replied / Sent as DM / Skipped; labels AI draft · Auto-reply · Automation; "All caught up on this post" → next post |
| 6b | New post | `#/app/comments/new` | Focused page (no posts rail): header "‹ Comments" · "New post" · ×; Post to toggles; the Instagram/Facebook card is the editor (carousel, caption in place, Show as Instagram / Facebook); live checks; "Draft saved"; Publish to N places → Comments with the new post selected. Free or nothing connected → back to Comments (Free also gets the upgrade dialog) |
| 7 | Automations | `#/app/automations` (`?section=comment-to-dm` / `auto-reply` / `reply-style`) | Pro: **Comment to DM** list (name, keywords, posts, Triggered · DMs sent · Clicks, on/off switch), New automation / Edit automation sheet with live Instagram preview, Delete + Undo; **Auto-reply** switch + confirm dialog, meters "AI drafts today 34 / 200" and "Auto-replies today 12 / 100"; **Reply style** (Tone, Language, About you, Words to skip, Save). Connect / Reconnect banners. Free: one locked card + Upgrade to Pro |
| 8 | Analytics | `#/app/analytics` | Range Last 7 / 30 / 90 days; Views, Clicks, Click rate with change vs the previous period; "Views and clicks per day" bars + "Show as a table"; Top links (Clicks, Click rate, hidden links marked). Empty: "No views yet" + Copy link. Free and Pro |
| 9 | Referrals | `#/app/referrals` | Visible H1. "Share Linkee. Earn 20% for 24 months."; "Payouts start when online payments launch."; referral link (`linkee.bio/join/<username>`) + Copy; Sign-ups · Paying customers · Earned; "People you referred" with shortened names. Empty: "No sign-ups yet." |
| 10 | Settings | `#/app/settings` (`?section=account` / `connections` / `plan`) | Visible H1. Account rows (Email, Username → Change username sheet + confirm, Public page switch); Connections (Instagram / Facebook Page buttons, Needs reconnecting + Reconnect, Disconnect + confirm, "N of M connections on Pro", limit dialog); Plan row (Upgrade to Pro / Contact support) |
| 11 | Legal pages | `#/terms`, `#/privacy`, `#/data-deletion` | Short plain text (Terms include Referrals: 20% for 24 months) |
| 12 | Public page | `#/<username>` | Template rendering, Share button (copies the link), link click counted, owner "Edit page", hidden page (owner chip / visitor "not available") |
| 13 | Unclaimed page | `#/<unknown>` | "linkee.bio/x isn't taken yet" → Claim it, or "not available" for taken/reserved |
| — | Redirects | `#/app/inbox[?post=x]` → `#/app/comments[?post=x]`; `#/app/inbox?new=1` and `#/app/post` → `#/app/comments/new`; any other `#/app/<x>` → My Page | Old shared addresses keep working |
| — | Overlays | — | Connect/Reconnect primer, Upgrade, Disconnect, Change username, Turn on Auto-reply?, Publish again, Connection limit reached, account menu (modals only for confirmations and outside-world handoffs) |

## Navigation structure

- **Top bar (≥768px):** logo · **My Page · Comments** (badge = comments waiting) **· Automations ·
  Analytics**, then the avatar (account) menu: identity header (name, email, plan) · **Referrals** ·
  **Settings** · Log out. The avatar shows as current on Referrals and Settings. Copying the page link
  lives on My Page (and the Share button on the public page).
- **Bottom tab bar (<768px):** the same four destinations with icons and labels.
- New post belongs to Comments (Comments stays highlighted) and is reached from the Comments page head.
- No dashboard and no nesting deeper than one level. Settings and Automations are single-column pages;
  `?section=` scrolls to a section.
- Each screen has one primary action: Go to your page / Sign up / Continue / Create my page / Publish (My
  Page) / Post or Send (each reply box) / Publish to N places / New automation / Save / Copy (Referrals).
  Every editing sheet ends with Cancel · Save; My Page has no editing sheets except Design, which
  applies live and has none.

## Screen-by-screen decisions

**Landing.** One promise ("One link. All of you."), one button (Go to your page → Sign up) and a top bar
with only the logo and Log in (My Page when signed in). Beside it, three real creator pages rendered by
the product's own renderer as page cards, with no panel behind them: the centre page is live, the side
pages are tucked behind it, and the address above types itself. Another page comes forward when you drag
the pages sideways with the mouse, swipe, scroll sideways with two fingers on a trackpad, tap a side
page, use the dots or press ←/→ — no arrow buttons, no named tabs. Below: "Questions, answered." — four
disclosures. The footer links Contact, Terms, Privacy, Delete your data and Instagram.

**Sign up / Log in.** Continue with Google and Continue with Instagram come first, then "or" and the email
form. Username comes first in the form — it's the product's identity — with `linkee.bio/` inside the box
and availability checked while typing; a taken name offers a one-click alternative. Signing up with
Instagram creates the account and connects that Instagram account in one step (professional accounts
only); an existing account just logs in ("You already have an account, so Google logged you in."). Errors
appear inline and focus moves to the first invalid field. Fields use `L.boxField`; auth forms sit on the
page without a card frame.

**Onboarding.** Two steps, one indicator ("Step 1 of 2"): **Profile** (Photo, Name, Username, Bio as
label-left rows; prefilled from Instagram after Instagram sign-up) → **Design** (Template cards drawn as
real pages, Font cards showing your name in that font). A live page card follows every change. Back,
Skip for now, and **Create my page** lead to My Page, where a one-time welcome notice ("Your page is
live. Add your first link, then copy your link into your Instagram bio.") offers Copy link. The first
link is added on My Page, not in onboarding; Bio belongs to Profile (the link form keeps Title).

**My Page.** The page is the editor, and it's edited in place — no dialogs for content. Above the page:
the address (opens the public page), Copy page link, a "Hidden" chip when the page is hidden, and Design.
There are no edit icons: a dashed outline on hover (a dashed underline under the text on touch) shows
what's editable, and the helper line under the page reads "Tap anything to edit it · drag links to reorder".
Traffic numbers live only on Analytics.

- **Name and Bio** are typed right on the page. Enter in Name moves to Bio; Esc puts the field back as it
  was; a small counter shows up near the limit.
- **Photo:** tapping the avatar opens the file picker directly (one tap picks); no badge on it — on hover
  it dims slightly with a dashed ring. × on the avatar removes it, with Undo.
- **Links:** tapping a link turns it into its own editor in place: a slightly lifted, softer card with
  Title and URL as two aligned fields, then two icons, an eye (Show on page) and a trash (Delete, with
  Undo). Enter, Esc or a click elsewhere closes it; Esc puts the link back as it was; an invalid URL keeps
  it open with an inline error. One editor is open at a time.
- **Share:** the top-right icon on every page is a share icon (connected nodes); on the public page it
  copies the link.
- **+ Add** turns into a "Paste a link" field; Enter adds the link at the bottom with its title filled in
  from the address, with a flash.
- **Social icons:** tapping them opens an inline list under the icons: one row per icon (address · ×,
  with Undo) and an add button for every network not used yet, up to 12.
- **Design** is the only sheet (a centered dialog on desktop, a bottom sheet with a grab handle on
  phones): **Template** (real miniature pages), **Font** (your name in each font), **Corners** (Square ·
  Rounded · Pill, drawn as a button outline), **Button style** (Solid · Outline · Soft, drawn as the
  button), **Background** (Template default, Solid / Gradient swatches, custom color). Every pick applies
  live; there's no Cancel · Save — ×, Esc or a tap outside closes it.

Edits are one page-wide draft: under the page, "Unpublished changes" · Discard (with Undo) · Publish;
with nothing to publish it reads "Everything is live" and Publish is off. Links reorder only by dragging
(press-and-hold on touch) or Alt+↑/↓ (announced); each move offers Undo.

**Visible choices.** Every clickable choice is on screen; menus remain only for the account (avatar) menu.

**Comments (organized around posts).** A rail of posts (thumbnail, caption, one line: "N waiting" /
"Publishing…" / "<network> needs a look" / date) and the selected post; on phones the rail becomes a
horizontal thumbnail strip with count badges. Attention shows per comment and per post, with the total in
the page head and the nav badge. The page head's "Auto-reply on/off" links to Automations.

*The selected post.* Your handle + time, the image (opens the post on Instagram), the caption, then ✓ per
network with inline fixes (Retry; Check profile / It's there / Publish again, which confirms so posts
don't get duplicated).

*Comments list.* A sticky bar: "Comments · N waiting", **Post all N** and intent chips (All · Interested ·
Questions · Feedback · Other, only those present, with counts). Waiting comments come first, 20 at a
time ("Show 20 more"). Each comment: blue dot while Waiting, avatar, **username** text, time · category
(tap to correct inline; "Moved to X" + Undo when the filter hides it) and a status once answered:
**Replied**, **Sent as DM** or **Skipped**. Replies and DMs nest underneath with labels **AI draft**,
**Auto-reply** or **Automation**.

*Replying with inline AI drafts.* Every waiting comment on the open post has its own reply box under it.
For Pro, Linkee writes an **AI draft** into each box, one after another ("Writing AI drafts… X of N");
each draft counts against "AI drafts today". The box: textarea (editable; typing stops the draft and makes
it yours), **New draft** (asks "Replace your words with a new AI draft?" if you typed), **Post** (⌘↵),
the "AI draft" chip, "Reply by DM" / "Reply publicly" (absent when Instagram doesn't allow a DM to that
person; DM button says **Send**), and **Skip** (Undo toast). If AI fails: "Couldn't write an AI draft.
Write your own, or try New draft." Free: empty boxes, New draft shows a lock and opens the upgrade dialog.

*Post all.* **Post all N** posts every reply box that has words in it, on the current chip. It asks first
("Post N replies?" · Cancel · Post), then shows "Posting X of N…"; success "N replies posted", partial
"N posted, M didn't go through" with Retry under each failed comment. Boxes left empty stay Waiting.
Free: locked → upgrade dialog. When a post is cleared: "All caught up on this post." and a button to the
next post with waiting comments.

*New post.* A focused page at `#/app/comments/new` — no posts rail — with a "‹ Comments" back link, a
visible "New post" header and ×. Post to toggles (all connected accounts selected), the Instagram/Facebook
card is the editor (carousel with remove / move earlier / Add another photo, caption typed in the card,
Show as Instagram / Facebook), live checks with production rules, "Draft saved", and **Publish to N
places**, disabled until checks pass. Publishing returns to Comments with the new post selected; each
network updates live and failures get an inline Retry.

**Automations.** One page, three sections. **Comment to DM**: each **automation** listens for keywords
(whole word, any case) on any post or chosen posts, optionally replies publicly (one of up to 5 replies,
picked at random) and sends one **DM** with an optional link button; rows show Triggered · DMs sent ·
Clicks and an on/off switch. The editor sheet (New automation / Edit automation, Cancel · Save) shows a
live Instagram preview of the comment, the reply and the DM. Delete has Undo. **Auto-reply**: a switch;
turning it on confirms what it always leaves for you; meters show AI drafts and Auto-replies used today;
"When a comment matches an automation keyword, the automation answers it, not Auto-reply." **Reply
style**: Tone (Friendly / Professional / Playful), Language, About you, Words to skip, Save — used by AI
drafts and Auto-reply. Free sees one locked card describing the three and Upgrade to Pro.

**Analytics.** The only place with **Views**, **Clicks** and **Click rate**: range Last 7 / 30 / 90 days,
three stat cards with change vs the previous period, a per-day bar chart (with a table alternative) and
Top links. Available on Free.

**Referrals.** From the avatar menu; visible H1. "You get 20% of every payment from people you refer, for
up to 24 months. Free sign-ups don't earn." A notice says payouts start when online payments launch. The
referral link sits in a read-only box with Copy; the "Get yours like <name>" badge on your page counts
too. Sign-ups · Paying customers · Earned, then "People you referred" (Person, Joined, Plan, Earned) with
names shortened for privacy.

**Settings.** From the avatar menu; visible H1. Account, Connections, Plan. Account is a `L.rowList`
(Email, Username → "Change username" sheet with confirm "linkee.bio/old stops working right away", Public
page switch). Connections: direct Instagram / Facebook Page buttons, Disconnect per account (confirmed),
"Needs reconnecting" + Reconnect, "N of M connections". Plan: one row with Upgrade to Pro or Contact
support. Reply style and Auto-reply live on Automations.

## HeroUI component mapping

All markup uses HeroUI v3 class names and state attributes compiled from `@heroui/styles`, so each element
maps one-to-one to a `@heroui/react` component.

| Preview element | HeroUI component (`@heroui/react`) | Notes |
|---|---|---|
| Buttons (primary/tertiary/ghost/danger, sm/md/lg, icon-only, pending) | `Button` (`variant`, `size`, `isIconOnly`, `isPending`, `fullWidth`) | Primary = accent background, white text everywhere (incl. Prototype tooling and the unclaimed-page CTA) |
| Entry fields — `L.boxField` (label inside the filled box, floating; optional `linkee.bio/` prefix; counter on focus) | `TextField` + `Label` + `Input` / `InputGroup` / `TextArea` + `FieldError` | Sign up, Log in, automation editor, Referrals link box, Change username |
| Record rows — `L.rowList` (label left, value/control right, hairline separators) | `ListBox`-style rows or a custom list + `TextField` / `Switch` / `Button` | Onboarding Profile step, Settings Account |
| Sheet footer — `L.sheetFooter` (Cancel · Save, equal width) | `Modal.Footer` + two `Button`s | Automation editor; Change username (heading for screen readers only). Not Design, which applies live |
| My Page inline editors: Name, Bio, link Title + URL, "Paste a link", social icon rows | Unstyled `TextField` / `Input` / `TextArea` drawn as the page text + `FieldError` + `ToggleButton` (eye = Show on page) + icon `Button` (trash = Delete, × = remove) | Dashed outline on hover, dashed underline on touch; Enter / Esc / click elsewhere close; counter near the limit |
| Look pickers — `L.look.templatesHTML` / `fontsHTML` / `cornersHTML` / `buttonStyleHTML` | `RadioGroup` with custom radios | Each option is a visual sample (real page, your name in the font, drawn corner, drawn button); arrow keys, Home/End |
| Tone, Background type, Show as, automation Posts, Analytics range | `Tabs` (segment style) / `ToggleButtonGroup` | ←/→ select |
| Intent chips above the comments; category correction under a comment | `Tabs` / `RadioGroup` styled as chips and text | Only categories present; correction appears inline after a tap |
| Posts rail (desktop list; phone thumbnail strip with count badges) | `ListBox` (single selection) + `Badge` | |
| Selected post head | `Avatar` + text + `Chip` + `Button` (Retry, Check profile, It's there, Publish again) | |
| Reply box under each waiting comment | `TextArea` + icon `Button` (New draft) + `Button` (Post / Send) + `Chip` ("AI draft") + `Link` (Reply by DM / Reply publicly, Skip) | Replace confirm is inline (`role="alert"`), not a modal |
| Post all N, its confirm and progress | `Button` + inline confirm + status text (`aria-live`) | |
| Status on answered comments; labels on sent replies | `Chip` (Replied, Sent as DM, Skipped; AI draft, Auto-reply, Automation) | |
| Automation rows | Custom row + `Chip` (keywords) + `Switch` | Stats Triggered · DMs sent · Clicks |
| Automation editor | `Modal` (lg) + `L.boxField` + keyword chips + `Switch` + segmented Posts + live Instagram preview | Cancel · Save |
| Auto-reply, Public page, automation on/off | `Switch` | |
| Usage meters (AI drafts today, Auto-replies today) | `ProgressBar` / `Meter` | |
| Analytics stat cards, bar chart, table, Top links | `Card` + product-only bar chart + `Table` | Chart has a table alternative |
| Referrals stats and people table | `Card` + `Table` + `Chip` (Free / Pro) | |
| Status labels (Published, Failed, Hidden, Pro…) | `Chip` (`variant="soft"`, `color`) | |
| Banners (reconnect, connect Instagram, payouts notice, login error) | `Alert` | |
| Dialogs (connect, upgrade, confirmations) | `Modal` / `AlertDialog` | Focus trap, Esc, click-outside, focus restore |
| Design sheet on My Page | `Modal` (dialog ≥768px, bottom sheet <768px) | The only sheet on My Page; picks apply live, no footer; ×, Esc or a tap outside closes it |
| Account menu | `Dropdown` + `Menu` + `MenuItem` | Identity header · Referrals · Settings · Log out |
| Toasts with Undo / Open | `Toast` (`toast()` with action) | Max 3 visible |
| Reply language | `Select` | Native `<select>` in the preview |
| Upload progress | `ProgressBar` | |

Product-only components (no HeroUI equivalent): the page card, the page renderer (production
`BioPageView`) with its edit mode (fields typed in place, inline link editor, drag reorder), the look
pickers' samples, the New post card editor (IG/FB look, media carousel), the automation Instagram
preview, the Analytics bar chart, the welcome notice.

## Visual design principles

- **Type:** one product font, **Geologica** (400–700), for all product UI and the Prototype tooling. The
  Font choice in Design styles the creator's page only.
- **Tokens:** HeroUI default light theme. Linkee overrides `--accent` (indigo `oklch(0.52 0.2 277)`) and
  `--radius`. No new hard-coded colors outside creator templates.
- **Primary buttons:** accent background, **white text**, the same component and size rules everywhere.
- **Two field patterns, nothing else:** `L.boxField` (label inside the filled box) for entry forms;
  `L.rowList` (label left, value right, one line each, hairline separators) for records.
- **Page titles:** My Page, Comments, Automations and Analytics have no visible H1 repeating the
  highlighted nav label (a visually hidden H1 + a useful context line). Settings and Referrals show a
  visible H1. New post shows a visible "New post" header with a back link to Comments.
- **Sheets:** Cancel · Save footer; a visible heading only when the sheet holds several kinds of fields
  (Design, automation editor). Design on My Page is the exception to the footer: it applies live.
- **Page card:** every page preview (My Page canvas, onboarding, template thumbnails, landing showcase) is
  a light frosted page card — no device chrome — at the real 375×812 ratio, scaled to fit, content
  scrolling inside, with a Share button top-right on the page (live on the public page: copies the link).
  It renders at a real 375px width, so line breaks match a phone exactly.
- **Choices are shown, not described:** Template, Font, Corners and Button style options draw the result.
- **Hierarchy:** 15–18/600 section titles, 14/400 body, 12–13 muted meta, tabular figures for numbers.
- **Restraint:** one accent; semantic colors only for status. Numbers appear where they drive a decision:
  Analytics (Views, Clicks, Click rate), automation stats, AI usage meters, Referrals.
- **Motion:** 150–320ms ease-out; highlight flash for new links; typing dots while AI drafts are written;
  everything respects `prefers-reduced-motion`.

## Interaction behavior

| Pattern | Behavior |
|---|---|
| Save model | My Page: one page-wide draft; every in-place edit and every Design pick changes it at once (no Save); Esc in a field or link editor puts it back as it was; Publish puts the draft live, Discard drops it (Undo). New post drafts autosave. Reply drafts stay in each comment's box. Reply style and automations save with Save. |
| Reversible actions | Remove link, remove photo, remove social icon, reorder, remove media, Skip, category correction that hides a comment, delete automation, Discard → immediate, with an Undo toast |
| Irreversible / external | Disconnect, change username, Publish again, turn on Auto-reply, Post all → confirm stating the consequence |
| Validation | On submit, plus live where it helps (Username availability, URL, keywords, caption length, network rules). Focus moves to the first error. |
| Async | Pending buttons; typing dots and "Writing AI drafts… X of N"; "Posting X of N…"; per-destination spinners for publishing |
| Focus & keyboard | Skip link; route change focuses the page H1; dialogs trap and restore focus; Enter saves a sheet, Esc reverts; My Page: Enter moves Name → Bio and closes a link editor or "Paste a link" (adding the link), Esc reverts the field or link; account menu arrow keys; segmented controls and pickers ←/→; Alt+↑/↓ moves a link (announced); Landing showcase ←/→; Comments: J/K between comments, Enter opens a reply box, ⌘↵ posts; keywords: Enter / comma / Space add, Backspace removes |
| Connect flow | A primer dialog lists what Linkee can do, then hands off to the network (simulated) |

## Empty, error and success states

| Area | Empty | Error | Success |
|---|---|---|---|
| Links | "+ Add" and "Social icons" on the page; one-time welcome notice | Invalid URL (the link editor or "Paste a link" stays open with an inline error), title too long, 50-link limit | Flash on a new link, "Unpublished changes" + Publish, "Your page is updated" + View, Undo toasts |
| Comments | Not connected → "Your posts and their comments, together" + Connect; "No posts yet" + New post; "No comments yet."; Facebook-only post note; empty chip → Show all; "All caught up on this post." + next post | "Couldn't write an AI draft. Write your own, or try New draft."; "Instagram didn't accept this reply." + Retry; Post all partial "N posted, M didn't go through"; reconnect banner + "Reconnect Instagram to reply." | "Reply posted" / "DM sent" / "N replies posted"; "Skipped" / "Moved to X" + Undo; "1 new comment" + Open / "You're up to date" |
| New post | Free or nothing connected → Comments (Free: upgrade dialog); empty card "Add photos or a video" | Network rule problems; upload rejections; Facebook rate-limited → failed + Retry on the post; unconfirmed Instagram → Check profile / It's there / Publish again | "Draft saved"; "Your post is live" / "Published, with one issue" |
| Automations | "No automations yet. Create one, then ask people in your caption to comment the keyword."; Free locked card; "Connect Instagram to use automations" | Keyword / reply / DM / URL field errors; "Instagram needs reconnecting" (automations and Auto-reply paused) | "Automation is on" / "Automation saved" / "“name” deleted" + Undo; "Auto-reply is on"; "Reply style saved" |
| Analytics | "No views yet" + Copy link; "No links yet. Add one on My Page." | — | — |
| Referrals | "No sign-ups yet. Share your referral link to start." | — | "Referral link copied" |
| Settings | "No connections yet" | Username taken/reserved/invalid; "Connection limit reached" | "Username changed", "Your page is public/hidden", "Instagram disconnected" |
| Public | "Your links will appear here" | Unclaimed / unavailable / hidden page | "Link copied" (Share) |
| Auth | — | Field errors, wrong credentials, existing email, Google/Instagram cancelled, personal Instagram account | "Welcome back"; My Page welcome notice |

## Mobile responsiveness strategy

- **≥1024px:** My Page shows the page card beside its controls; Comments shows the posts rail beside the
  selected post; New post puts Post to and checks in a side column.
- **≤900px:** the posts rail becomes a horizontal thumbnail strip with count badges; the Comments bar
  (title, Post all, chips) sticks under the top bar; reply textareas use 16px text (no iOS zoom).
- **<768px:** bottom tab bar (My Page · Comments · Automations · Analytics) with the Comments badge; sheets
  become bottom sheets with a grab handle; toasts sit above the tab bar; press-and-hold reorders links;
  New post stacks (Post to → card → checks) with the publish bar above the tab bar; the automation editor
  stacks its form above the preview.
- **≤560px:** Analytics and Referrals stat cards stack; Referrals hides the Joined column; row lists
  narrow their label column; Settings connection actions wrap.
- Checked at 1440×900, 820×1180 and 390×844.

## Assumptions requiring validation

1. Pro price on the landing page (**$12/month**) is a placeholder; upgrade is "contact us".
2. Two-step onboarding (Profile → Design) without a first link: measure time to first link and first
   share from My Page's welcome notice.
3. Default-selecting every connected destination in New post may need "remember last selection".
4. Upgrade copy and the support email (`hello@linkee.bio`) are placeholders.
5. Instagram professional-account requirement and Meta permission wording need legal/App Review sign-off.
6. Page-wide draft + Publish: confirm creators don't miss reviewing several changes before they go live.
7. Intent categories (Interested, Questions, Feedback, Other): confirm creators trust them and correct them.
8. No global list of waiting comments: the rail counts, the page-head total, the nav badge and the
   next-post button carry it.
9. **Inline AI drafts are written for every waiting comment on the open post, and each one costs AI
   quota** (200 a day), including drafts never posted. Confirm the value justifies the cost, and that
   creators read drafts rather than using Post all blindly.
10. Post all posts every box with words in it on the current chip, after one confirm: check that's enough
    control.
11. **Automations vs Auto-reply precedence:** a comment matching an automation keyword is answered by the
    automation, never by Auto-reply. Confirm creators expect this, and that one automation per comment
    (the first that matches) is enough.
12. Comment to DM picks one public reply at random from up to 5; check whether creators want control.
13. **Instagram sign-up = account + connection:** Continue with Instagram creates the Linkee account and
    connects that Instagram account at once; personal accounts can't sign up that way. Validate with Meta
    rules and users.
14. **Referral payouts are pending online payments:** Earned is shown now, paid later. Confirm creators
    trust a balance they can't withdraw yet, and the 20% / 24 months terms.
15. Skip is understood as "no reply needed", not "later".

## Prototype-only vs. future backend work

**Implemented in the preview (mocked):**
- Comments, automations, analytics and referrals live in client state (`L.makeState` + `L.SEEDS`),
  persisted in sessionStorage (`linkee-ux-preview-v7`); nothing reaches Instagram.
- Intent comes from a rule-based classifier (`L.classify`) standing in for AI.
- AI drafts are canned text; each counts against "AI drafts today".
- DM eligibility is a per-person flag; "Reply by DM" is absent when it's off.
- Automations match keywords client-side when a comment arrives (Simulate a comment / Check for new
  comments); the Clicks stat is seed data.
- Analytics numbers are a deterministic 180-day seed; Referrals people are seed data.
- Google and Instagram sign-up are simulated consent screens.

**Required / recommended for production:**
- **Comments:** Instagram webhooks for comments and messages (no polling); server-side drafts and
  Waiting/Replied state synced across devices; per-post and account waiting counts from the backend.
- **AI drafts:** real model calls under Pro limits; draft lazily or in a cheap batch for waiting comments,
  cache per comment, and decide whether unposted drafts count against the visible quota.
- **Post all:** bounded batches, per-item status and retry, idempotent send, Instagram rate limits.
- **DMs and Automations:** Instagram **Private Replies** API (one DM per comment, within 7 days), the
  `instagram_manage_messages` / messaging permission and App Review, and the comments **webhook** to
  trigger automations in real time; idempotency, rate limits, an audit log and link-click tracking for
  the Clicks stat.
- **Auto-reply:** server-side guardrails from `lib/ai/auto-reply.ts`, daily cap, precedence after
  automations.
- **Analytics:** `page_view` and `link_click` events with daily **aggregation** in the creator's
  timezone; no trends inferred from lifetime counts; privacy-safe storage.
- **Referrals:** referral code **attribution** at sign-up (link and page badge), verified payments, an
  immutable commission **ledger** with refunds/reversals, payouts once online payments exist.
- **Auth:** Google OAuth and Instagram login, with safe account linking (existing email → log in, no
  duplicates or takeover) and Instagram login also creating the connection.

## Recommended improvements before production

1. Port the IA: no Home dashboard; nav My Page · Comments · Automations · Analytics; Referrals and
   Settings in the avatar menu; land on My Page with the one-time welcome notice; redirect
   `/dashboard/inbox` and `/dashboard/publish`.
2. Make `components/bio/editor` edit on the page itself: name and bio typed in place, photo → file
   picker, inline link editor, "Paste a link", inline social icons list, Design as the only sheet
   (applies live), look pickers drawn as results, drag and Alt+↑/↓ reorder with Undo, page-wide draft +
   Publish.
3. Comments: inline reply boxes with AI drafts per waiting comment (lazy/cached), New draft, Reply by DM,
   Skip with Undo, Post all with confirm and per-item retry, J/K and ⌘↵, labels AI draft / Auto-reply /
   Automation on sent replies.
4. New post as its own focused route under Comments, with live `lib/publishing-rules.ts` checks and
   inline Retry / Check profile · It's there · Publish again on the post.
5. Automations page: Comment to DM editor with live preview, Auto-reply with guardrails dialog, Reply
   style moved out of Settings.
6. Analytics and Referrals pages backed by real events and a ledger (see above).
7. Adopt the two field patterns, Cancel · Save sheet footers, Geologica, white-text primary buttons and
   the page card across the app.
8. Add password reset / email verification, login rate limiting and account deletion.
9. Run a 5–6 person usability test on journeys 1, 3, 5 and 6 in `product-flow.md` before building.
