# Linkee — product flows

How the screens connect. Route names match the preview (`ux-preview.html#/…`) and map to production
routes: `#/app/page` → `/dashboard/my-page`, `#/app/comments` → `/dashboard/comments` (with
`#/app/comments/new` → `/dashboard/comments/new`, replacing production's `/dashboard/publish`),
`#/app/automations`, `#/app/analytics`, `#/app/referrals`, `#/app/settings` → `/dashboard/<same>`,
`#/<username>` → `/<username>`. Old addresses redirect: `#/app/inbox[?post=x]` → `#/app/comments[?post=x]`;
`#/app/inbox?new=1` and `#/app/post` → `#/app/comments/new`.

## Site map

```mermaid
flowchart LR
  Landing["Landing #/"] -->|Go to your page| Signup["Sign up"]
  Landing -->|Log in| Login["Log in"]
  Landing -->|Footer| Legal["Terms · Privacy · Delete your data"]
  Signup -->|email or Google| Welcome["Onboarding: Profile → Design"]
  Signup -->|Instagram: account + connection| Welcome
  Welcome -->|Create my page or Skip for now| Page
  Login --> Page
  subgraph Workspace["Workspace: My Page · Comments · Automations · Analytics"]
    Page["My Page"]
    Comments["Comments: posts rail · selected post · inline AI drafts · Post all"]
    NewPost["New post (focused)"]
    Automations["Automations: Comment to DM · Auto-reply · Reply style"]
    Analytics["Analytics: Views · Clicks · Click rate"]
  end
  subgraph Avatar["Avatar menu"]
    Referrals["Referrals"]
    Settings["Settings"]
  end
  Comments -->|New post| NewPost
  NewPost -->|Publish or back| Comments
  Page -->|View page| Public["Public page /username"]
  Public -->|Edit page, owner| Page
  Unclaimed["Unclaimed /username"] -->|Claim it| Signup
```

## 1. First visit → live page

```mermaid
flowchart TD
  A[Landing: Go to your page] --> C[Sign up]
  C -->|Continue with Google| G[Google account chooser]
  C -->|Continue with Instagram| I[Instagram consent]
  C -->|Email form: Username first| B{Username available?}
  B -- taken --> B1[Inline: taken · one-click alternative] --> C
  B -- reserved or invalid --> B2[Inline error] --> C
  B -- yes --> D{Valid?}
  D -- no --> D1[Inline errors, focus first] --> C
  D -- email exists --> D2[Error + toast: Log in instead] --> L[Log in]
  D -- yes --> E
  G -- existing account --> P0[My Page: Welcome back]
  G -- new --> E
  G -- cancelled --> GX[Toast: Google sign-in was cancelled. Nothing was created.] --> C
  I -- personal account --> IX[Toast: use Google or email, or switch to a Professional account] --> C
  I -- existing account --> P0
  I -- new professional account --> IC[Creating your account and connecting @handle] --> E
  E[Onboarding 1 of 2: Profile · Photo · Name · Username · Bio] -->|Continue| F[2 of 2: Design · Template · Font]
  F -->|Back| E
  F -->|Create my page| P[My Page + welcome notice: add your first link · Copy link]
  E & F -->|Skip for now| P
```

Screens: Landing → Sign up → Onboarding ×2 → My Page. The first link is added on My Page (the welcome
notice says so); Bio is part of the Profile step.

## 2. Returning creator updates the page

```mermaid
flowchart TD
  L[Log in] --> P[My Page]
  P --> NB[Type the name or bio on the page] -->|Enter: Name → Bio · counter near the limit| D[Draft updated · Unpublished changes]
  NB -->|Esc| RVF[That field back as it was]
  P --> PH[Tap the photo] --> FP[File picker · one tap picks] --> D
  P --> PX[× on the photo] --> PXR[Photo removed · Toast: Undo] --> D
  P --> K[Tap a link] --> LE[Link editor in place: a lifted card with Title and URL fields · eye Show on page · trash Delete]
  LE -->|Enter or click elsewhere| D
  LE -->|Esc| RV0[Link back as it was]
  LE -->|Invalid URL| ER[Editor stays open · inline error]
  LE -->|trash| X[Removed · Toast: Undo] --> D
  P --> A[+ Add] --> AS[Paste a link field] -->|Enter| D2[Link added at the bottom with an auto title + flash] --> D
  AS -->|Invalid URL| ER
  P --> R[Drag a link or Alt+↑↓] --> RO[Moved · Toast: Undo] --> D
  P --> SO[Tap the social icons] --> SS[Inline list under the icons: rows with × · Undo · add a network left] --> D
  P --> DE[Design] --> DS[Design sheet: Template · Font · Corners · Button style · Background · picks apply live] --> D
  DS -->|×, Esc or tap outside| D
  D -->|Publish| LIVE[Your page is updated · View]
  D -->|Discard| DIS[Back to the live page · Toast: Undo]
```

Everything on the page is edited where it is — no edit icons and no dialogs for content: a dashed outline
on hover (a dashed underline under the text on touch) shows what's editable, and the helper line under
the page says "Tap anything to edit it · drag links to reorder". Design is the only sheet (dialog on
desktop, bottom sheet on phones); its picks apply live and it has no Cancel · Save. Edits stay a draft
until Publish. Traffic numbers are on Analytics, not here.

## 3. Answer comments on a post (inline AI drafts)

Comments is organized around posts. Left: a rail of posts (thumbnail, caption, one line: "N waiting" /
"Publishing…" / "<network> needs a look" / date); on phones a horizontal thumbnail strip with count
badges. Right: the selected post and its comments, each waiting comment with its own reply box.

```mermaid
flowchart TD
  C0[Comments] --> C{Instagram connected?}
  C -- no --> CN[Your posts and their comments, together · Connect Instagram] --> C0
  C -- needs reconnect --> RB[Banner · Reconnect Instagram to reply · boxes disabled] --> RC[Reconnect] --> C0
  C -- yes --> P[Selected post · Comments · N waiting · Post all N · intent chips]
  P --> PRO{Pro?}
  PRO -- yes --> G[Writing AI drafts… X of N: an AI draft appears in each waiting comment's box]
  PRO -- no --> W[Empty boxes · New draft locked → Upgrade dialog]
  G -- fails --> GE[Couldn't write an AI draft. Write your own, or try New draft.]
  G & W & GE --> E[Edit a box]
  E -->|New draft| T{Box holds your own words?}
  T -- yes --> RP[Replace your words with a new AI draft? Keep mine or Replace]
  T -- no --> G2[New AI draft in that box]
  RP -- Replace --> G2
  RP -- Keep mine --> E
  G2 --> E
  E -->|Reply by DM| DM[DM mode · button says Send · Reply publicly switches back]
  DM --> E
  E -->|Post or ⌘↵| SENT[Toast: Reply posted · status Replied]
  DM -->|Send| SDM[Toast: DM sent · status Sent as DM]
  E -->|Skip| SK[Status Skipped · Toast: Undo]
  E -->|Post all N| PA[Flow 3b]
  SENT & SDM & SK --> N{Waiting comments left on this post?}
  N -- yes --> E
  N -- no --> Z[All caught up on this post · button: N waiting on the next post]
  Z --> P2[Next post with waiting comments selected]
```

- Comment, Instagram-style: blue dot while Waiting, **username** text, then time · category · status
  (Replied / Sent as DM / Skipped). Replies and DMs nest underneath, labeled AI draft, Auto-reply or
  Automation. Waiting comments come first, 20 at a time ("Show 20 more").
- Tapping the category opens an inline choice (Interested · Questions · Feedback · Other); if the active
  chip would hide the comment, a "Moved to X" toast offers Undo.
- "Reply by DM" is absent when Instagram doesn't allow a DM to that person. J/K moves between comments,
  Enter opens a box, ⌘↵ posts.
- Every AI draft counts against "AI drafts today" (200 a day on Pro), whether or not it's posted.

## 3b. Post all (Pro)

**Post all N** sits in the Comments bar when people are waiting. Free: locked, opens the upgrade dialog.

```mermaid
flowchart TD
  B[Post all N: every box with words in it, on the current chip] --> CF[Post N replies? · Cancel or Post]
  CF -->|Cancel| BACK[Boxes unchanged]
  CF -->|Post| S[Posting X of N…]
  S --> OK{All accepted?}
  OK -- yes --> T[Toast: N replies posted · each status Replied]
  OK -- no --> PF[Toast: N posted, M didn't go through · Retry under each failed comment]
  S --> EMPTY[Boxes left empty stay Waiting]
```

## 3c. Reopen

```mermaid
flowchart LR
  H[Replied, Sent as DM or Skipped] -->|Same person comments again| W[Waiting · post count +1]
  SK[Skipped] -->|Undo in toast| W
  H -->|Reply again in its box| H
```

## 4. Post to Instagram and Facebook (New post)

The Comments page head has a primary **New post** button (Free: locked, opens the upgrade dialog). It
opens a focused page at `#/app/comments/new` with no posts rail; "‹ Comments" and × go back.

```mermaid
sequenceDiagram
  actor U as Creator
  participant N as New post (focused page)
  participant C as Comments (selected post)
  participant IG as Instagram
  participant FB as Facebook Page
  U->>N: New post (Comments page head)
  U->>N: Post to (all connected pre-selected) · Show as Instagram / Facebook
  U->>N: Add photos or a video in the card, type the caption in the card
  N-->>U: Live checks per network (if any) · Draft saved
  U->>N: Publish to 2 places
  N->>C: Post created · Comments opens with it selected
  par
    C->>IG: publish (waiting → publishing…)
    IG-->>C: ✓ Instagram
  and
    C->>FB: publish (waiting → publishing…)
    FB-->>C: Failed (rate limited)
  end
  C-->>U: Rail: Facebook needs a look · Retry next to Facebook
  U->>C: Retry
  FB-->>C: ✓ Facebook
```

Inline fixes next to each network on the post:
- **Failed:** Retry.
- **Instagram didn't confirm:** Check profile, It's there (mark as published), Publish again (asks for
  confirmation).

### 4b. The selected post

```mermaid
flowchart TD
  R[Rail row: thumbnail · caption · N waiting, Publishing…, network needs a look or date] --> SP[Selected post]
  SP --> IMG[Image → opens the post on Instagram]
  SP --> NET[Handle + time · caption · ✓ per network · Retry, Check profile, It's there, Publish again]
  SP --> CM[Comments · N waiting · Post all N → flows 3 and 3b]
```

A Facebook-only post says "This post is only on Facebook. Linkee shows Instagram comments."

## 5. Automations (Pro)

Automations has three sections: Comment to DM, Auto-reply, Reply style. Free sees one locked card with
Upgrade to Pro. Without a working Instagram connection a banner offers Connect Instagram or Reconnect.

### 5a. Create a Comment to DM automation

```mermaid
flowchart TD
  A[Automations · Comment to DM] -->|New automation| E[Editor sheet with live Instagram preview]
  A -->|Tap a row| E2[Edit automation]
  E & E2 --> F[Name · Keywords · Any post or Specific posts · Public reply on/off, up to 5 · DM · Link title + URL]
  F -->|Save| V{Valid?}
  V -- no --> VE[Inline errors: add a keyword, write the DM, choose a post…]
  VE --> F
  V -- yes --> ON[Toast: Automation is on · row with Triggered · DMs sent · Clicks]
  F -->|Cancel or Esc| A
  E2 -->|Delete automation| DEL[Toast: name deleted · Undo]
  ON -->|Switch| OFF[Off: comments with its keywords wait in Comments]
```

### 5b. A comment arrives

```mermaid
flowchart TD
  IN[New comment on an Instagram post] --> M{Matches an automation keyword on that post?}
  M -- yes --> AU[First matching automation: public reply, if on · DM with link, if allowed]
  AU --> D1[Status Replied or Sent as DM · labeled Automation]
  M -- no --> AR{Auto-reply on and the comment is simple?}
  AR -- yes --> D2[Reply in your Reply style · labeled Auto-reply]
  AR -- no --> WT[Waiting in Comments · AI draft in its box for Pro]
```

An automation always wins over Auto-reply.

### 5c. Turn on Auto-reply and set the Reply style

```mermaid
flowchart LR
  A[Comments page head: Auto-reply off] --> S[Automations › Auto-reply]
  S --> T[Switch on] --> D[Turn on Auto-reply? · what it always leaves for you · 100 a day]
  D -->|Turn on| ON[Auto-reply is on · labeled in Comments]
  D -->|Cancel| S
  S --> RS[Reply style: Tone · Language · About you · Words to skip] --> SV[Save · Reply style saved]
```

Gate: Free → locked card; no or broken Instagram → the switch is disabled ("Connect Instagram first" /
"Reconnect Instagram first").

## 6. Connect an Instagram account or Facebook Page

```mermaid
flowchart TD
  S[Connect: Comments empty state · Automations banner · Settings › Connections] --> LIM{Under plan limit?}
  LIM -- no --> LD[Connection limit reached: disconnect one, or upgrade for up to 10]
  LIM -- yes --> P[Linkee primer: what Linkee can do]
  P -->|Continue| C[Instagram or Facebook consent screen]
  C -->|Allow, professional account| F[Finishing… → connected toast]
  C -->|Facebook: pick Pages| F
  C -->|Cancel or close| X[Toast: nothing was connected]
  C -->|Personal Instagram account| E[Toast: switch to a Professional account, then connect again]
  F --> I[Comments fills · automations can run · New post gains destinations]
```

Each Facebook Page becomes its own connection. Reconnect uses the same path from the warning banners.
Instagram sign-up (flow 1) creates this connection as part of creating the account.

## 7. Analytics

```mermaid
flowchart TD
  A[Analytics] --> H{Any views yet?}
  H -- no --> E[No views yet · Copy link]
  H -- yes --> R[Range: Last 7, 30 or 90 days]
  R --> S[Views · Clicks · Click rate, each vs the previous period]
  R --> C[Views and clicks per day · Show as a table]
  R --> T[Top links: Clicks · Click rate · hidden links marked]
```

Available on Free and Pro. Views, Clicks and Click rate appear only here.

## 8. Referrals

```mermaid
flowchart LR
  M[Avatar menu] --> R[Referrals]
  R --> L[Referral link · Copy · page badge counts too]
  L --> SU[Someone signs up] --> FR{Pays for Pro?}
  FR -- no --> Z[Sign-ups +1 · earns nothing]
  FR -- yes --> E[Paying customers +1 · 20% of every payment for up to 24 months → Earned]
  E --> PO[Payouts start when online payments launch]
```

## 9. Plan upgrade

Any locked action (AI drafts, Post all, New post, Automations, Plan) opens one **Upgrade to Pro** dialog:
what Pro adds (200 AI drafts a day, Post all, Auto-reply 100 a day, Automations, New post, up to 10
connections), "Online checkout isn't available yet", **Contact us to upgrade** (copies the support
email). An operator then switches the account to Pro (`npm run plan:set`).

## 10. Account and page settings

| Action | Path | Guard |
|---|---|---|
| Change Username | Settings › Account › Username → Change username sheet → Save | Live availability; dialog: old link stops working |
| Hide / show page | Settings › Account › Public page | Visitors see "This page isn't available"; owner sees a "Hidden" chip |
| Connect another account | Settings › Connections › Instagram or Facebook Page; Comments empty state; Automations banner | At the plan limit: "Connection limit reached" |
| Disconnect | Disconnect on each account row | Dialog with consequences (Instagram: comments, Auto-reply and automations stop) |
| Referrals | Avatar menu › Referrals | — |
| Log out | Avatar menu | — |

## State transitions

```mermaid
stateDiagram-v2
  direction LR
  state "Comment status" as CV {
    [*] --> Waiting: new comment
    Waiting --> Replied: Post, Post all, Auto-reply or automation
    Waiting --> SentAsDM: Send DM or automation
    Waiting --> Skipped: Skip
    Skipped --> Waiting: Undo
    Replied --> Waiting: Same person comments again
    SentAsDM --> Waiting: Same person comments again
    Skipped --> Waiting: Same person comments again
  }
  state "Destination" as DS {
    [*] --> Pending
    Pending --> Publishing
    Publishing --> Published
    Publishing --> Failed
    Publishing --> Unconfirmed
    Failed --> Publishing: Retry
    Unconfirmed --> Published: It's there
    Unconfirmed --> Publishing: Publish again (confirm)
  }
  state "Automation" as AT {
    [*] --> On: Save
    On --> Off: Switch
    Off --> On: Switch
    On --> [*]: Delete (Undo)
    Off --> [*]: Delete (Undo)
  }
  state "Connection" as CN {
    [*] --> Connected
    Connected --> NeedsReconnect: token expired
    NeedsReconnect --> Connected: Reconnect
    Connected --> [*]: Disconnect
  }
```

`SentAsDM` is the Sent as DM status.
