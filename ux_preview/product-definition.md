# Linkee — product definition

Source of truth for business rules: the production app in this repo (`lib/bio.ts`, `lib/plans.ts`,
`lib/ai/*`, `lib/publishing-rules.ts`, `prisma/schema.prisma`) plus the stakeholder decisions recorded in
`docs/ux-feedback-plan.md`. This document describes the product the UX preview (`ux-preview.html`) is
designed around. Automations, Analytics, Referrals and social sign-up are new scope agreed with the
stakeholder; they need backend work listed in `ux-review.md`.

## Vision and positioning

**One link for everything you make.** Linkee is the calm home base for a solo creator's public presence:
a beautiful link-in-bio page, one place to answer Instagram comments (with AI drafts and automations), one
New post that publishes to Instagram and Facebook together, and simple Analytics.

Positioning: a premium, minimal alternative to link-in-bio tools that stop at the page, and to social
suites that are built for agencies. Linkee is for one person who makes things and posts every week.

## Target users

| Persona | Situation | Needs |
|---|---|---|
| **New creator** (e.g. "Alex", food creator) | Has an Instagram/TikTok bio with one link slot | A good-looking page live in a minute, without design decisions |
| **Busy maker** (e.g. "Maya", ceramicist, Pro) | Sells drops, teaches classes, posts 3–5×/week | Keep links current, answer the same questions in comments quickly, send links by DM automatically, post once to IG + FB |
| **Free user growing** | Page works, comments are piling up | Knows exactly what Pro adds and how to get it |
| **Advocate** | Recommends tools to other creators | A referral link and a clear reward |

Shared traits: mobile-first, not technical, impatient with setup, protective of their voice and audience.

## Core value proposition

1. **Live in a minute.** Sign up with email, Google or Instagram, fill in your profile, pick a Template.
   The page is live immediately; add your first link on My Page.
2. **Answer people faster, in your own voice.** Comments is organized around your posts: every waiting
   comment already holds an AI draft you edit and Post (or Send as a DM), and **Post all** posts every
   ready reply on a post at once.
3. **Let Linkee answer the repeat questions.** On Automations, a **Comment to DM** automation sends your
   link by DM when someone comments a keyword; Auto-reply answers simple comments, off by default and
   guarded. Both follow your Reply style.
4. **Post once, everywhere.** One caption + media → Instagram and Facebook Pages, with status and retry
   per destination.
5. **Know what works.** Analytics shows Views, Clicks and Click rate for your page and each link.

## MVP feature boundaries

| Area | In | Out (not designed) |
|---|---|---|
| Auth | Email sign up / log in, Continue with Google, Continue with Instagram (creates the account and connects that professional Instagram account) | Password reset by email, email verification, 2FA |
| Onboarding | 2 steps: Profile (photo, name, Username, bio) → Design (Template, Font); Skip for now | A first-link step (links are added on My Page) |
| Page | Profile, up to 50 links with show/hide + reorder, up to 12 social icons, Templates, fonts, Corners, Button style, background colors, public page with Share, unclaimed-username page | Scheduling links, custom domains, multiple pages, traffic numbers on My Page |
| Comments | Posts rail with waiting counts; selected post with its Instagram comments (nested replies and DMs; professional accounts); intent chips with tap-to-correct; Waiting / Replied / Sent as DM / Skipped (Skip + Undo); a reply box per comment with an AI draft (Pro), New draft, Post or Send as a DM; Post all (Pro); labels AI draft / Auto-reply / Automation; Check for new comments | Other networks' comments/DMs, assignment/teams, a global cross-post comment list |
| Publishing (Comments › New post) | Focused New post page; IG feed post / carousel / Reel, FB Page post (text, photos, or one video); per-network status + inline fixes on the post; draft autosave | Scheduling, Stories, TikTok/YouTube publishing |
| Automations (Pro) | **Comment to DM** automations (keywords, any or chosen posts, optional public reply from up to 5, one DM with a link button, on/off, Triggered · DMs sent · Clicks); Auto-reply (off by default, guardrails, 100 a day); Reply style (Tone, Language, About you, Words to skip); AI usage meters | Multi-step flows, follow-up sequences, story or DM keyword triggers |
| Analytics | Views, Clicks, Click rate for 7 / 30 / 90 days with change vs the previous period; views and clicks per day; Top links | Visitor demographics, referrer sources, exports |
| Referrals | Referral link (and the page badge), Sign-ups, Paying customers, Earned (20% of every payment for up to 24 months), people you referred with shortened names | Payouts (pending online payments), tiers, custom codes |
| Account | Email (read-only), Username change, page visibility, Connections (IG + FB Pages), plan view | Name/password editing in Settings, team seats, deleting the account, token/cost reporting |
| Plans | Free / Pro gates (below) | Online checkout (upgrade is by contacting Linkee) |

Plan limits:

| | Free | Pro |
|---|---|---|
| My Page, Comments with your own replies, Analytics, Referrals | ✓ | ✓ |
| Connections | 3 | 10 |
| AI drafts | — | 200 a day |
| Post all | — | ✓ |
| Auto-reply | — | 100 a day |
| Automations (Comment to DM) | — | ✓ |
| New post to Instagram and Facebook | — | ✓ |

Every locked action opens the one upgrade dialog.

## Information architecture

Four destinations, no dashboard home. The page is the product, so **My Page is home**. Referrals and
Settings sit in the avatar menu.

```
Public
├── Landing (/)                 One link. All of you. · Go to your page → Sign up · showcase of pages · FAQ
├── Terms · Privacy · Delete your data   (footer; Meta requires Privacy + data deletion to go Live)
├── Sign up · Log in            Continue with Google · Continue with Instagram · email
├── Onboarding                  Step 1 of 2 Profile → Step 2 of 2 Design · Skip for now
├── Public page (/<username>)   Share
└── Unclaimed page (/<username> not taken) → Claim it

Workspace (signed in)
├── My Page      the page is the editor, edited in place: type name and bio · photo → file picker ·
│                tap a link → inline editor · + Add → "Paste a link" · social icons → inline list ·
│                Design (the only sheet, applies live) · drag to reorder · Unpublished changes · Discard ·
│                Publish · welcome notice
├── Comments     page head: "@handle · N waiting across your posts · Auto-reply on/off" · Check for new
│                comments · New post (Free: locked)
│                left: posts rail; phones: thumbnail strip with count badges
│                right: selected post (handle + time, image → Instagram, caption, ✓ per network + fixes)
│                  · Comments · N waiting · Post all N · intent chips · comments, waiting first, each
│                  with its reply box (AI draft · New draft · Post / Send · Reply by DM · Skip)
│   └── New post (/comments/new)  focused: Post to · card editor · checks · Draft saved · Publish to N places
├── Automations  Comment to DM (automations list + editor) · Auto-reply · Reply style · AI usage meters
├── Analytics    range · Views · Clicks · Click rate · per day · Top links
└── Avatar menu  identity · Referrals · Settings (Account · Connections · Plan) · Log out
```

Global: top bar with the four destinations and the avatar menu; bottom tab bar on mobile. Copying the
page link lives on My Page.

## Key user journeys

1. **First visit → live page:** Landing → Go to your page → Sign up (email, Google, or Instagram, which
   also connects Instagram) → Profile → Design → Create my page → My Page welcome notice → add the first
   link → Copy link.
2. **Returning maker updates links:** My Page → + Add → paste a link → Enter (Title fills in) → drag to
   reorder (Undo) → Publish.
3. **Answer comments:** Comments → the post with waiting comments is selected → each waiting comment holds
   an AI draft → edit → Post (⌘↵) or Reply by DM → Send → "All caught up on this post" → next post.
3b. **Answer everyone on a post at once:** review the drafts → Post all N → confirm → "N replies posted";
   empty boxes stay Waiting.
4. **Post everywhere:** Comments › New post → Post to pre-selected → add photos and type the caption in
   the card → live checks → Publish to N places → Comments with the new post selected → Retry inline on a
   failed network.
5. **Send a link by DM automatically:** Automations → New automation → keyword PRICE, post, public reply,
   DM with link → Save → "Automation is on" → matching comments are answered and labeled Automation.
6. **Turn on Auto-reply:** Automations → Reply style (About you) → Save → Auto-reply switch → confirm
   guardrails.
7. **Check what works:** Analytics → Last 30 days → Views, Clicks, Click rate → Top links.
8. **Refer a creator:** avatar menu → Referrals → Copy referral link → Sign-ups and Earned update.
9. **Recover a broken connection:** banner in Comments / Automations / Settings → Reconnect → primer → done.
10. **Free → Pro:** any locked action (AI drafts, Post all, New post, Automations) → one upgrade dialog →
    contact.

## Product decisions and rationale

| Decision | Rationale |
|---|---|
| No "Home" dashboard; My Page is the landing screen after login | The editor is where the user always goes next. |
| Nav is My Page · Comments · Automations · Analytics; Referrals and Settings in the avatar menu (stakeholder decision) | The four things creators do weekly are one tap away; account-level pages stay out of the way. |
| The comments destination is named **Comments** everywhere; old `#/app/inbox` addresses redirect | The page is about comments on posts; one name for one thing. |
| New post is a focused page under Comments (`#/app/comments/new`), with no posts rail; old `#/app/post` redirects | Composing needs the full width; Comments stays highlighted so the creator knows where it belongs. |
| Comments is organized around posts: rail on the left, the selected post with its comments on the right | Comments only make sense next to the post they're about. Attention shows per comment and per post, plus the page-head total and nav badge. |
| Each waiting comment has its own reply box with an AI draft (Pro); **Post all N** posts every box with words in it after one confirm | Stakeholder asked to see many AI replies at once. Creators scan drafts in place, fix the few that need it and post them together; each reply stays reviewable. |
| New draft asks before replacing words you typed; typing stops a draft | The creator stays the author and never loses their own words. |
| Statuses Waiting / Replied / Sent as DM / Skipped; labels AI draft / Auto-reply / Automation on sent replies | One word per state, and the creator always sees who wrote a reply. |
| "Reply by DM" / "Reply publicly" is a text switch in the reply box, absent when a DM isn't allowed | Public vs DM is a choice in context, not a separate mode. |
| **Comment to DM automations are in** (stakeholder reversed the earlier removal of keyword auto-messaging) | Creators get many "price?"-style comments; a keyword → DM with the link answers them instantly, ManyChat-style. They live on their own Automations page, not inside Comments. |
| An automation wins over Auto-reply; the first matching automation answers | One answer per comment, predictable for the creator; stated on the Automations page. |
| Auto-reply, Reply style and AI usage move from Settings to Automations | Everything that answers on the creator's behalf, and how it sounds, is in one place. |
| Auto-reply confirmation lists the production guardrails verbatim | Trust: users see exactly what is never auto-answered (from `lib/ai/auto-reply.ts`). |
| **Analytics is in**: Views, Clicks, Click rate only on the Analytics page; My Page shows no traffic numbers | Stakeholder asked for a separate Analytics page; the editor stays about content. |
| **Referrals: 20% of every payment from people you refer, for up to 24 months**; Free sign-ups earn nothing; payouts start when online payments launch | Stakeholder decision. Rewarding only paying customers keeps it sustainable; being upfront about payouts keeps trust. |
| Onboarding is 2 steps: Profile → Design, one "Step N of 2" indicator; no first-link step | Stakeholder decision. The profile and the look are what make the page feel yours; the first link is added on My Page, guided by the welcome notice. Bio sits in Profile; the link form keeps Title. |
| Continue with Google / Continue with Instagram on Sign up and Log in; Instagram sign-up creates the account and connects that Instagram account | Fewer fields; an Instagram sign-up is ready for Comments right away. Personal Instagram accounts are refused with a clear way out. |
| The page is the editor, edited in place: Name and Bio are typed on the page, the photo opens the file picker, a link turns into its own inline editor, "+ Add" becomes a "Paste a link" field, social icons open an inline list; Design is the only sheet and applies live; no edit icons (dashed outline on hover, dashed underline on touch); edits are one draft until Publish | Stakeholder asked to edit directly with the fewest actions: tapping the thing you see edits it, with no dialog and no Save in between. One page-wide draft matches production; Discard (Undo) drops it. |
| Two field patterns only: label inside the box for entry forms, label-left rows for records | Consistency; entry forms stay compact, records read like Instagram's Edit profile. |
| Choices are drawn, not described (Template, Font, Corners, Button style) | Creators recognise the look they want faster than they read a name. |
| Page previews are a light frosted page card at the real 375×812 ratio, with no device chrome | Shows the real page proportions without a heavy phone mockup. |
| One product font (Geologica); primary buttons have white text everywhere | Stakeholder request; one design system. |
| Page titles: no visible H1 repeating the highlighted nav label; Settings and Referrals show one | Removes duplicate titles; avatar-menu pages still say where you are. |
| Username and page visibility live in Settings › Account | Rare, high-impact changes (a Username change breaks shared links). |
| Delete with Undo, no confirm (links, media, Skip, automations); confirm for irreversible steps (Disconnect, change Username, Publish again, Post all, Auto-reply on) | Reversible actions shouldn't interrupt. |
| New post drafts autosave; all connected destinations preselected; problems shown as live checks; the button says where it posts | Sensible defaults; rules come from `lib/publishing-rules.ts`. |
| Publishing creates the post at once and selects it in Comments; fixes happen inline on the post | The post is the single record of what happened; avoids duplicate Instagram posts. |
| Pre-permission primer before Meta OAuth | Explains what Linkee can do and the professional-account requirement before leaving the app. |
| Upgrade dialog says checkout isn't available and offers contact | No fake payment flow; mirrors `UPGRADE_MESSAGE`. |
