# Linkee — Kế hoạch cải thiện UX từ feedback stakeholder

> Nguồn: Google Slides feedback (19 slide) + `ux_preview` hiện tại.  
> Phạm vi: UX preview trước; production được nêu theo file đích để triển khai sau khi prototype được duyệt.

## Status in the UX preview

Trạng thái `ux_preview/` sau khi rework (stakeholder đã chốt; xem chi tiết ở `ux_preview/ux-review.md`):

| Slide | Preview hiện làm gì |
|---|---|
| 1 | Destination đổi tên thành **Comments**; mỗi comment Waiting có ô reply riêng chứa **AI draft** (Pro, viết lần lượt "Writing AI drafts… X of N"), sửa tại chỗ và **Post all N** đăng mọi ô có nội dung sau một bước xác nhận |
| 2 | Trang **Automations** mới: automation **Comment to DM** (keyword, post, public reply tuỳ chọn, DM kèm link, bật/tắt, Triggered · DMs sent · Clicks), editor có preview Instagram |
| 3 | Prototype "Jump to screen" và nav dùng cùng tên: Comments, New post, Automations, Analytics, Referrals, Settings; mỗi nút chỉ highlight đúng màn của nó |
| 4 | New post là trang tập trung `#/app/comments/new`, không có posts rail, header "‹ Comments · New post · ×"; publish xong quay về Comments với post mới được chọn |
| 5 | Sign up / Log in có **Continue with Google** và **Continue with Instagram** (Instagram sign-up = tạo account + connect Instagram professional) |
| 6 | Toàn bộ product UI và prototype tooling dùng **Geologica** |
| 7 | Font picker hiển thị tên người dùng bằng chính font đó |
| 8 | Onboarding 2 bước **Profile → Design**, form gọn dạng hàng label trái; trên My Page, Photo, Name, Bio sửa thẳng trên page (gõ Name/Bio tại chỗ, Enter chuyển Name → Bio, Esc trả lại; chạm avatar mở file picker ngay, × xoá kèm Undo), không còn dialog |
| 9 | Chỉ một indicator "Step N of 2"; Title → Bio được giải quyết bằng cách bỏ bước first link và đặt Bio trong bước Profile |
| 10 | Thêm link không còn dialog: "+ Add" biến thành ô **"Paste a link"** ngay trên page, Enter là link nằm cuối danh sách với Title tự điền; chạm một link thì nó thành editor tại chỗ (Title trên nút, URL bên dưới, mắt = Show on page, thùng rác = Delete kèm Undo; URL sai báo lỗi inline và giữ editor mở) |
| 11 | Trang **Analytics** riêng: Views, Clicks, Click rate (7/30/90 ngày), biểu đồ theo ngày, Top links; My Page không còn số click |
| 12 | Settings có H1 hiển thị (vì vào từ avatar menu), Account dạng hàng label trái–value phải (`L.rowList`); chỉ còn Account · Connections · Plan |
| 13 | Landing showcase không còn panel phía sau; các page bên nằm lùi sau page giữa; đổi ví dụ bằng kéo ngang bằng chuột, vuốt, cuộn ngang hai ngón trên trackpad, chạm page bên, dots hoặc ←/→ (không có nút mũi tên, không có tab tên) |
| 14 | Corners picker vẽ outline button với radius thật (Square · Rounded · Pill) |
| 15 | Mọi preview là page card mờ sáng đúng tỷ lệ 375×812, không có khung thiết bị, có nút Share góc phải (trên public page: copy link) |
| 16 | Reply style (Tone, Language, About you, Words to skip), Auto-reply và AI usage chuyển sang trang Automations |
| 17 | Trang **Referrals** (avatar menu): 20% mọi khoản thanh toán của người được giới thiệu, tối đa 24 tháng; Sign-ups · Paying customers · Earned; payout chờ thanh toán online |
| 18 | Primary button dùng chung một component: nền accent, chữ trắng, kể cả prototype tooling và CTA unclaimed page |
| 19 | Template picker render page thu nhỏ thật bằng cùng renderer với public page |
| Follow-up | Yêu cầu "sửa trực tiếp, ít thao tác nhất": My Page sửa tại chỗ, không dialog cho nội dung; social icons mở danh sách inline ngay dưới icon (mỗi dòng có ×, kèm Undo; nút thêm cho network chưa dùng); Design là sheet duy nhất, chọn là áp dụng ngay, không có Cancel · Save, đóng bằng × / Esc / chạm ra ngoài; không có icon bút chì, chỉ viền đứt nét khi hover (gạch chân đứt nét trên cảm ứng); helper line "Tap anything to edit it · drag links to reorder"; đổi thứ tự chỉ bằng kéo hoặc Alt+↑/↓; draft + Publish / Discard (Undo) giữ nguyên |

Nav đã chốt: **My Page · Comments · Automations · Analytics**; avatar menu: identity · **Referrals** · **Settings** · Log out. Route cũ `#/app/inbox[?post=x]` → `#/app/comments[?post=x]`; `#/app/inbox?new=1` và `#/app/post` → `#/app/comments/new`.

## Goal

Điều chỉnh Linkee để người dùng:

1. xử lý nhiều comment nhanh hơn, không phải mở và tạo AI reply từng comment;
2. tạo post trong một không gian tập trung;
3. onboard và chỉnh bio page với ít thao tác, ít nhãn thừa;
4. hiểu lựa chọn giao diện ngay từ hình minh hoạ;
5. có IA rõ ràng cho Analytics, Reply style, Automations và Referrals;
6. có visual system nhất quán: Geologica, button, field, phone preview và template thật.

## Kết luận chính

| Mức | Hạng mục | Quyết định đề xuất |
|---|---|---|
| P0 | Comment / bulk reply | Mỗi comment Waiting có ô reply riêng với AI draft hiển thị đồng thời; sửa tại chỗ, Post từng comment hoặc `Post all N` |
| P0 | New post | Trang tập trung `#/app/comments/new` thuộc Comments, không có posts rail; editor chiếm toàn bộ content width |
| P0 | Onboarding | 2 bước Profile → Design (template thật + font sample); không có bước first link; chỉ một progress indicator |
| P1 | My Page editor | Sửa trực tiếp trên page, không dialog cho nội dung (Add link thành ô "Paste a link"); chuyển click stats sang Analytics; nâng phone preview đúng tỷ lệ thiết bị; visual selector có hình minh hoạ |
| P1 | Settings IA | Settings có H1 (vào từ avatar menu); Reply style, Auto-reply, AI usage chuyển sang trang Automations; Account theo hàng trái–phải |
| P1 | Design system | Chuyển toàn bộ preview sang Geologica; chuẩn hoá primary button chữ trắng; template dùng mẫu thật |
| P2 | Analytics | Trang riêng trong nav: Views, Clicks, Click rate, top links, khoảng thời gian |
| P2 | Referrals | Trang riêng trong avatar menu: referral link, Sign-ups, Paying customers, Earned; 20% trong tối đa 24 tháng (đã chốt) |
| Đã chốt | Automations | Stakeholder đưa lại keyword comment → DM: trang **Automations** riêng (Comment to DM, Auto-reply, Reply style), không ghép vào Comments |

### Ma trận bao phủ 19 slide

| Slide | Feedback | Khu vực xử lý |
|---|---|---|
| 1 | Nhiều AI replies cùng lúc; đổi tên thành Comments | Comments, Phase 2 |
| 2 | Keyword comment → tự động DM | Automations, Phase 5 |
| 3 | Link/style của Comments và New post không đồng nhất | Prototype controls + Comments IA |
| 4 | New post cần tập trung vào composer | New post focused mode, Phase 2 |
| 5 | Login Google/Instagram | Auth, Phase 3 |
| 6 | Geologica toàn website | Visual foundation, Phase 1 |
| 7 | Font picker có mẫu chữ | Onboarding/Design picker, Phase 1 |
| 8 | Onboarding gọn | Onboarding, Phase 3 |
| 9 | Bỏ progress lặp; làm rõ Bio/Title | Onboarding copy/structure |
| 10 | Add link tối giản, field filled | My Page, Phase 1 |
| 11 | Analytics riêng | Analytics, Phase 4 |
| 12 | Settings bỏ title lặp, layout trái–phải | Settings, Phase 1 |
| 13 | Public-page presentation bớt thô | Landing/My Page/Public |
| 14 | Corner picker có hình | Design picker, Phase 1 |
| 15 | Preview đúng tỷ lệ điện thoại | My Page, Phase 1 |
| 16 | Tách Tone/AI settings khỏi Settings | Automations › Reply style, Phase 2 |
| 17 | Referrals 20% trong 24 tháng | Referrals, Phase 5 |
| 18 | Button đồng nhất, chữ trắng | Visual foundation, Phase 1 |
| 19 | Template dùng mẫu thật | Onboarding/Design, Phase 1–3 |

## Requirements

- **R1 — Bulk comment handling:** người dùng phải thấy nhiều AI draft cùng lúc (mỗi comment một ô), sửa nhanh và đăng từng reply hoặc `Post all N`.
- **R2 — Comment naming:** UI, prototype controls và docs dùng tên **Comments**; tên cũ chỉ còn trong redirect route.
- **R3 — Focused composer:** New post không hiển thị posts rail khi editor đang mở.
- **R4 — Fast authentication:** Log in và Sign up có Google và Instagram; Instagram sign-up tạo account đồng thời connect Instagram professional account.
- **R5 — Typography:** toàn bộ product UI dùng một font family Geologica; monospace chỉ dùng khi nội dung kỹ thuật thật sự cần.
- **R6 — Visual choices:** font, corner, template phải được minh hoạ bằng chính kết quả trực quan, không chỉ label text.
- **R7 — Compact onboarding:** không lặp progress indicator; form gọn, label không thừa; người dùng có thể bỏ qua phần không bắt buộc.
- **R8 — Analytics separation:** số click tổng không nằm dưới editor; Analytics là destination riêng.
- **R9 — Settings IA:** Account dùng hàng label trái/value-control phải; Reply style và Auto-reply nằm ở trang Automations, không duplicate trong Settings.
- **R10 — True phone ratio:** preview dùng viewport điện thoại thật (375px logic width) và tỷ lệ cao phù hợp, không bị “lùn”.
- **R11 — Referrals:** có trang riêng với referral link, Sign-ups, Paying customers, Earned (20% trong tối đa 24 tháng) và trạng thái payout.
- **R12 — Consistency:** primary buttons cùng màu nền, chữ trắng và state hover/focus/disabled nhất quán.
- **R13 — Real templates:** onboarding/design picker dùng thumbnail template có nội dung, ảnh nền và hierarchy gần output thật.

## Design references và cách áp dụng

### 1. Comments: review nhiều AI reply cùng lúc

**Trước đây:** bulk reply cũ lồng draft trong từng comment theo một batch riêng; giá trị “quét nhanh và post nhanh” chưa đủ rõ với volume lớn. **Đã làm:** AI draft nằm sẵn trong ô reply của mỗi comment Waiting và `Post all N` đăng tất cả ô có nội dung.

![Feedback bulk replies](assets/ux-feedback/slide-01.png)

**Đích:** khi chạy bulk draft, thay phần comments bằng review list tối ưu mật độ:

- mỗi row: avatar + username + comment gốc + AI draft editable + trạng thái;
- action `Post` trên từng row;
- action sticky `Post all ready (N)`;
- `Regenerate` chỉ trên từng row, không tạo lại toàn batch;
- filter `Ready / Needs review / Posted / Failed`;
- virtualize/paginate khi danh sách lớn; không render 1.000 textarea cùng lúc;
- gửi batch có per-item status, retry riêng, không coi cả batch thành công nếu một item lỗi.

### 2. New post: editor toàn chiều rộng

![Feedback focused composer](assets/ux-feedback/slide-04.png)

Giữ entry `Comments → New post`, nhưng khi compose:

- ẩn posts rail và selected-post context;
- editor dùng toàn bộ content width;
- Close/Back trở về post đang chọn trước đó;
- destinations, network preview, validation và publish status vẫn giữ nguyên.

### 3. Visual selectors: font, corner, template thật

![Feedback font samples](assets/ux-feedback/slide-07.png)

![Feedback corner samples](assets/ux-feedback/slide-14.png)

![Feedback real templates](assets/ux-feedback/slide-19.png)

Áp dụng:

- font cards render tên/profile sample bằng chính font đó;
- corner selector hiển thị outline của button/card với radius thật;
- template cards render miniature public page thật, gồm avatar/ảnh nền/link/social icons;
- dùng tên mô tả (`Square`, `Soft`, `Rounded`, `Pill`) nhưng hình minh hoạ là tín hiệu chính;
- picker và phone preview dùng cùng renderer để tránh thumbnail khác output.

### 4. Onboarding và Add link tối giản

![Feedback compact onboarding](assets/ux-feedback/slide-08.png)

![Feedback duplicated progress](assets/ux-feedback/slide-09.png)

![Feedback minimal add link](assets/ux-feedback/slide-10.png)

Quyết định:

- chỉ dùng progress bar hoặc `Step n of m`, không dùng cả hai;
- onboarding 2 bước: Profile (Photo, Name, Username, Bio) → Design (Template, Font); không có bước first link — link đầu tiên thêm ở My Page;
- không còn dialog Add link: "+ Add" thành ô "Paste a link" ngay trên page, Title tự điền từ URL và sửa được ngay trên nút link;
- field của form nhập liệu (Sign up, Log in, automation editor…) dùng filled/secondary container; label có thể nằm trong field nhưng vẫn cần accessible label; editor inline trên My Page vẫn có `aria-label`;
- link vẫn có `URL` và `Title` (Title sửa tại chỗ trên nút); note `Title → Bio` của slide 9 được giải quyết bằng cách bỏ bước first link khỏi onboarding và đặt Bio trong bước Profile;
- footer các sheet chỉnh sửa còn lại (automation editor, Change username) là `Cancel` · `Save`; trên My Page chỉ còn sheet Design, áp dụng ngay, không có footer.

### 5. Settings gọn và chia đúng ngữ cảnh

![Feedback settings layout](assets/ux-feedback/slide-12.png)

![Feedback AI settings separation](assets/ux-feedback/slide-16.png)

- bỏ heading `Settings` lặp nếu nav/breadcrumb đã xác định destination;
- Account rows: label trái, value/control phải; email một dòng;
- Page address dùng prefix + slug trong một field group;
- Tone, reply language, About you, skip words chuyển tới **Automations › Reply style**; Settings chỉ giữ Account, Connections, Plan;
- usage AI hiển thị cạnh nơi AI được dùng, không trộn với account settings.

### 6. My Page preview và presentation quality

![Feedback page presentation](assets/ux-feedback/slide-13.png)

![Feedback phone ratio](assets/ux-feedback/slide-15.png)

- phone frame dùng logical width 375px, aspect ratio gần thiết bị thật và nội dung scroll bên trong;
- desktop presentation có depth vừa phải, không dùng hiệu ứng mockup dày làm lu mờ page;
- public-page carousel trên landing dùng composition sạch như reference, không có panel phía sau; đổi ví dụ bằng kéo ngang bằng chuột, vuốt, cuộn ngang hai ngón trên trackpad, chạm page bên, dots hoặc ←/→ (không nút mũi tên, không tab tên); editor ưu tiên một phone chính để tránh nhiễu;
- click stats được loại khỏi helper line dưới editor.

### 7. Referrals

![Feedback referrals](assets/ux-feedback/slide-17.png)

Trang riêng gồm:

- commission rate và thời hạn attribution;
- referral URL của user + Copy/View;
- visits, signups, paid customers, verified earnings;
- payout connection/status;
- ledger theo referral, không hiển thị PII không cần thiết;
- terms rõ về qualifying payment, refund, self-referral và payout threshold.

### 8. Button consistency

![Feedback button consistency](assets/ux-feedback/slide-18.png)

Primary CTA phải dùng cùng token/component, chữ trắng có contrast đạt WCAG AA. Prototype tooling vẫn khác product UI về container/label, nhưng button component không được tạo cảm giác là hai design system.

## Page-by-page plan

### Landing (`#/`)

**Feedback liên quan:** slide 6, 13, 18, 19.

1. Chuyển font global sang Geologica.
2. Nâng example pages thành template thật, đa dạng content/background.
3. Chuẩn hoá CTA primary và unclaimed CTA chữ trắng.
4. Giữ landing scope hiện tại; không thêm Analytics/Referrals detail vào landing trước khi pricing/business rules được chốt.

**Files:** `ux_preview/ux-preview.html`, `ux_preview/styles/app.css`, `ux_preview/scripts/views-public.js`, sau duyệt: `app/page.tsx`, `app/globals.css`.

### Sign up / Log in (`#/signup`, `#/login`)

**Feedback liên quan:** slide 5, 6, 18.

1. Thêm `Continue with Google` ở cả Sign up và Log in.
2. Instagram auth ở trạng thái discovery trước implementation:
   - xác định login hay connect professional account;
   - account linking khi email đã tồn tại;
   - consent cho profile/page analysis;
   - fallback nếu account personal hoặc thiếu permission.
3. Divider `or continue with email`; giữ form email/password hiện tại.
4. Không dùng Instagram data để tự động tạo nội dung/profile nếu chưa có consent rõ.

**Files:** preview auth views trong `ux_preview/scripts/views-public.js`; production `app/login/**`, `app/signup/**`, auth config/API.

### Onboarding (`#/welcome`)

**Feedback liên quan:** slide 7–9, 19.

1. Onboarding 2 bước (đã chốt): **Profile** (Photo, Name, Username, Bio dạng hàng label trái) → **Design** (Template, Font); một indicator "Step N of 2"; `Skip for now`.
2. Template cards dùng output thật; font cards render sample thật.
3. Không có bước first link; welcome notice trên My Page nhắc thêm link đầu tiên; `Create my page` là CTA cuối.
4. Route focus và mobile keyboard không che CTA.

**Files:** `ux_preview/scripts/views-public.js`, `ux_preview/styles/app.css`, production onboarding/editor components.

### My Page (`#/app/page`)

**Feedback liên quan:** slide 10, 11, 13–15, 19.

1. Sửa trực tiếp trên page, không dialog cho nội dung: Name/Bio gõ tại chỗ, avatar mở file picker, link thành editor inline, "+ Add" thành ô "Paste a link", social icons mở danh sách inline; accessible labels đầy đủ.
2. Bỏ số click khỏi My Page; số liệu chỉ còn ở Analytics.
3. Phone preview đúng tỷ lệ, scroll nội dung trong frame.
4. Design sheet (sheet duy nhất của My Page, áp dụng ngay, không Cancel · Save):
   - template thật;
   - font sample thật;
   - corner sample bằng shape;
   - preview dùng cùng `BioPageView`.
5. Làm sạch presentation: spacing, shadow và frame; không thay business rules publish/discard.

**Files:** `ux_preview/scripts/views-page.js`, `ux_preview/scripts/ui.js`, `ux_preview/styles/app.css`; production `components/bio/**`.

### Comments (`#/app/comments`)

**Feedback liên quan:** slide 1–3, 16.

1. Đổi label nav/page/prototype thành `Comments` (đã chốt); route cũ redirect.
2. Đồng bộ `Jump to screen`: Comments và New post dùng cùng visual state; mỗi nút chỉ highlight đúng màn của nó.
3. AI draft inline cho mỗi comment Waiting, `New draft`, `Post all N` có xác nhận, per-item retry, phân trang 20 comment.
4. Reply style ở trang Automations; Comments chỉ hiển thị "Auto-reply on/off" link sang đó.
5. Giữ category, Skip, DM: một ô trả lời, hai nút gửi `[✉ DM] [Post]` (không còn chọn mode "Reply by DM" / "Reply publicly").

**Files:** `ux_preview/scripts/app.js`, `views-comments.js`, `tour-catalog.js`, `styles/app.css`; production `app/dashboard/comments/**`, `components/comments/**`, `lib/ai/**`.

### New post (`#/app/comments/new`)

**Feedback liên quan:** slide 3–4.

1. Route riêng `#/app/comments/new`, render focused composer không có rail.
2. Giữ route redirect cũ nhưng title/back state rõ.
3. Dùng width tối đa hợp lý cho network card, phần destination và validation hỗ trợ hai bên khi desktop.
4. Sau publish, quay về Comments và chọn post vừa tạo.

**Files:** `ux_preview/scripts/views-post.js`, `styles/app.css`; production `app/dashboard/comments/new/**`, xoá/redirect `app/dashboard/publish/**` khi cutover.

### Analytics (mới)

**Feedback liên quan:** slide 11.

MVP:

- overview: page views, total link clicks, CTR;
- top links table;
- range 7/30/90 ngày;
- empty state và timezone;
- không thêm chart nếu backend chưa có time-series đáng tin cậy; table + delta đủ cho bản đầu.

Cần data model/event aggregation trước khi đưa vào navigation. Không dùng lifetime aggregate để giả làm trend.

**Files dự kiến:** `ux_preview/scripts/views-analytics.js`, `app/dashboard/analytics/**`, analytics service/schema.

### Automations (đã chốt)

**Feedback liên quan:** slide 2, 16.

Stakeholder đảo ngược quyết định cũ: keyword comment (`PRICE`, `LOCK IN`) kích hoạt DM, tương tự ManyChat, trên trang **Automations** riêng trong nav. Preview đã có:

1. **Comment to DM**: keyword (nguyên từ, không phân biệt hoa thường), Any post / Specific posts, public reply tuỳ chọn (tối đa 5, chọn ngẫu nhiên), một DM kèm link button, bật/tắt, Triggered · DMs sent · Clicks;
2. **Auto-reply** với dialog guardrails và meter 100/ngày; automation khớp keyword luôn thắng Auto-reply;
3. **Reply style** (Tone, Language, About you, Words to skip) dùng cho AI draft và Auto-reply.

Còn cần cho production: Instagram Private Replies (một DM/comment, trong 7 ngày), quyền messaging + App Review, comments webhook, idempotency, rate limit, audit log, tracking click cho stat Clicks.

**Files:** `ux_preview/scripts/views-automations.js`; production `app/dashboard/automations/**`, `lib/ai/**`, webhook handler.

### Settings (`#/app/settings`)

**Feedback liên quan:** slide 12, 16.

1. Account rows compact, label/value trái–phải.
2. Bỏ title lặp và helper copy không cần thiết.
3. Giữ Connections và Plan.
4. Reply style và Auto-reply đã chuyển sang Automations; Settings không duplicate.

**Files:** `ux_preview/scripts/views-settings.js`, `styles/app.css`; production `app/dashboard/settings/**`.

### Referrals (mới)

**Feedback liên quan:** slide 17.

1. Đã chốt: 20% mọi khoản thanh toán của người được giới thiệu, tối đa 24 tháng; Free sign-up không được tính. Còn cần: currency, payout threshold.
2. Chốt provider payment/affiliate; không mock payout như tính năng thật.
3. Prototype overview + links + earnings ledger.
4. Sau khi legal/payment rules hoàn tất mới build backend tracking và payout.

### Public / Unclaimed pages (`#/<slug>`)

**Feedback liên quan:** slide 13, 15, 18, 19.

1. Dùng renderer/template mới giống editor preview.
2. CTA unclaimed dùng primary button chữ trắng.
3. Đảm bảo preview 375px và public page thật có cùng line-break/spacing.
4. Không thêm editor chrome vào public page.

## Core UI / visual system

1. **Font:** `Geologica` 400–700; cập nhật preload/import và CSS token `--font-sans`.
2. **Primary button:** một token accent; white foreground; hover/pressed/focus/disabled thống nhất.
3. **Fields:** secondary/filled surface, label accessibility không phụ thuộc placeholder.
4. **Selectors:** radio/toggle semantics, nhưng mỗi option có live visual sample.
5. **Phone frame:** 375px logical rendering, scale bằng transform/container; content scroll riêng.
6. **Responsive:** desktop composer/full-width review; mobile sticky actions không che bottom navigation.
7. **Accessibility:** WCAG AA, focus visible, keyboard bulk review, reduced motion, status announcement cho generate/send.

## API & Data

### Bulk replies

- endpoint tạo batch draft phải bounded; trả per-item ID/status;
- lưu draft server-side theo comment, không mất khi refresh;
- send operation idempotent theo reply ID;
- per-item failure/retry và aggregate progress;
- quota được hiển thị trước khi generate;
- pagination cursor cho comments/drafts.

### Analytics

- event tối thiểu: `page_view`, `link_click`, timestamp, page/link ID, anonymous/session-safe attribution;
- daily aggregates theo timezone user;
- retention/privacy policy; không lưu raw IP nếu không cần.

### Referrals

- referral code gắn với account;
- attribution window, verified paid conversion, refund/reversal;
- immutable commission ledger;
- payout account/status và audit trail.

### Social authentication

- Google OAuth cho auth;
- Instagram OAuth cần phân biệt login identity và professional-account connection;
- account linking chống takeover; re-auth cho thao tác nhạy cảm.

## Implementation

### Phase 1 — Visual foundation và quick UX fixes

- T1: chuyển Geologica, button tokens, field style và CTA contrast. `requirementRefs: [R5, R12]`
- T2: sửa Prototype screen links/naming consistency. `requirementRefs: [R2]`
- T3: nâng phone ratio và visual selectors/template thumbnails. `requirementRefs: [R6, R10, R13]`
- T4: My Page sửa tại chỗ (thêm link bằng "Paste a link") và Settings rows. `requirementRefs: [R7, R9]`

### Phase 2 — Comments throughput và focused publishing

- T5: thiết kế bulk review model/state và high-volume list. `requirementRefs: [R1]`
- T6: implement per-row regenerate/edit/post, Post all, progress/failure/retry. `requirementRefs: [R1]`
- T7: đổi tên thành Comments trên toàn bộ preview/docs; route cũ redirect sang `#/app/comments`. `requirementRefs: [R2]`
- T8: New post focused composer, ẩn rail, back state và return-to-created-post. `requirementRefs: [R3]`
- T9: chuyển Reply style và Auto-reply khỏi Settings sang Automations, clean cutover không duplicate. `requirementRefs: [R9]`

### Phase 3 — Onboarding và auth

- T10: prototype compact onboarding và usability check với flow hiện tại. `requirementRefs: [R7, R13]`
- T11: triển khai Google auth + account linking/error states. `requirementRefs: [R4]`
- T12: Instagram auth discovery; chỉ build sau khi security/permission contract được duyệt. `requirementRefs: [R4]`

### Phase 4 — Analytics

- T13: event contract + aggregation + privacy decisions. `requirementRefs: [R8]`
- T14: Analytics preview/page với overview và top links. `requirementRefs: [R8]`
- T15: bỏ total click khỏi My Page sau khi Analytics usable. `requirementRefs: [R8]`

### Phase 5 — Automations và Referrals

- T16: build Automations (Comment to DM) trên Instagram Private Replies + webhook; không release trước API/legal validation.
- T17: chốt referral commercial rules/provider.
- T18: prototype rồi build Referrals ledger/dashboard. `requirementRefs: [R11]`

## Validation

- **V1:** KHI một post có ít nhất 20 comments chờ, THÌ người dùng PHẢI xem được nhiều AI draft trong một màn review, sửa và post riêng từng row hoặc post toàn bộ row ready.
- **V2:** KHI một reply trong batch lỗi, THÌ các reply thành công PHẢI giữ trạng thái posted và reply lỗi PHẢI retry riêng được.
- **V3:** KHI mở New post, THÌ posts rail PHẢI ẩn và composer PHẢI dùng content width; đóng editor PHẢI trở lại đúng post trước đó.
- **V4:** KHI chọn font/corner/template, THÌ mỗi option PHẢI có visual sample phản ánh output thật.
- **V5:** KHI mở onboarding, THÌ chỉ một progress indicator PHẢI xuất hiện và người dùng PHẢI hoàn tất/skip mà không nhập field optional.
- **V6:** KHI thêm link trên My Page, THÌ chỉ cần dán URL và Enter (không dialog), accessible label còn tồn tại và URL invalid PHẢI báo inline, giữ ô mở.
- **V7:** KHI xem My Page editor, THÌ total clicks KHÔNG ĐƯỢC nằm trong helper line sau khi Analytics release.
- **V8:** KHI render phone preview ở desktop, THÌ page PHẢI dùng logical width 375px, ratio điện thoại thật và line-break giống public page tại 375px.
- **V9:** KHI ở Settings, THÌ Account row PHẢI đọc được theo label trái/value phải; Reply style KHÔNG ĐƯỢC duplicate ở hai nơi.
- **V10:** KHI dùng primary CTA, THÌ text PHẢI trắng/đủ contrast và component/state PHẢI nhất quán trên product screens.
- **V11:** KHI mở Analytics, THÌ dữ liệu range/top links PHẢI đến từ event aggregate thật; KHÔNG ĐƯỢC suy trend từ lifetime count.
- **V12:** KHI commission bị refund/reversed, THÌ Referrals PHẢI có ledger adjustment và verified earnings PHẢI cập nhật có audit trail.
- **V13:** KHI login bằng Google/Instagram trùng account hiện có, THÌ hệ thống PHẢI dùng flow linking an toàn, không tạo duplicate hoặc takeover.
- **V14:** KHI chạy viewport 390×844, THÌ sticky composer/bulk actions KHÔNG ĐƯỢC che content hoặc bottom navigation.

## Risks & Constraints

1. **Automations:** đã đưa lại vào scope (Comment to DM); phụ thuộc Meta permission/App Review và giới hạn Private Replies.
2. **Instagram login ≠ Instagram connection:** gộp hai khái niệm có thể tạo account duplicate hoặc permission consent khó hiểu.
3. **Bulk 1.000 comments:** render/generate/send một lần gây quota, latency và rate-limit; cần bounded batch, pagination/virtualization và resumable state.
4. **Analytics:** đã đưa vào MVP (Views, Clicks, Click rate, biểu đồ theo ngày); production cần event pipeline và aggregation thật.
5. **Referrals:** rate đã chốt (20%, tối đa 24 tháng) nhưng chưa có payment provider; Earned được giữ đến khi có thanh toán online, không mô tả là đã trả.
6. **Onboarding wording:** note `Title → Bio` trên slide 9 đã giải quyết: bỏ bước first link, Bio nằm trong bước Profile; form link giữ Title.

## Quyết định business còn thiếu trước Phase 5

- Automations: có cần trigger ngoài keyword (mọi comment, story reply) sau MVP không?
- Attribution window, payout threshold, currency, refund/self-referral policy?
- Instagram sign-up đã chốt = tạo account + connect professional account; cần xác nhận account linking khi email đã tồn tại.

Những điểm này không chặn Phase 1–4.