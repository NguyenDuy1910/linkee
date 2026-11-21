# Linkee — Kế hoạch cải thiện UX từ feedback stakeholder

> Nguồn: Google Slides feedback (19 slide) + `ux_preview` hiện tại.  
> Phạm vi: UX preview trước; production được nêu theo file đích để triển khai sau khi prototype được duyệt.

## Goal

Điều chỉnh Linkee để người dùng:

1. xử lý nhiều comment nhanh hơn, không phải mở và tạo AI reply từng comment;
2. tạo post trong một không gian tập trung;
3. onboard và chỉnh bio page với ít thao tác, ít nhãn thừa;
4. hiểu lựa chọn giao diện ngay từ hình minh hoạ;
5. có IA rõ ràng cho Analytics, AI reply settings, Automation và Referrals;
6. có visual system nhất quán: Geologica, button, field, phone preview và template thật.

## Kết luận chính

| Mức | Hạng mục | Quyết định đề xuất |
|---|---|---|
| P0 | Comment / bulk reply | Giữ `Reply to all`, nhưng đổi màn review thành danh sách nhiều AI draft hiển thị đồng thời; mỗi dòng sửa và Post riêng, đồng thời có `Post all ready` |
| P0 | New post | Tách khỏi layout Inbox hai cột khi đang compose; route/entry vẫn thuộc Inbox nhưng editor chiếm toàn bộ content width |
| P0 | Onboarding | Rút còn một flow gọn: profile cơ bản + chọn template thật + link đầu tiên; chỉ dùng một kiểu progress indicator |
| P1 | My Page editor | Tối giản Add link; chuyển click stats sang Analytics; nâng phone preview đúng tỷ lệ thiết bị; visual selector có hình minh hoạ |
| P1 | Settings IA | Bỏ title lặp; chuyển AI tone/config ra khỏi Settings tổng, đặt trong khu vực Comments/Automation; trình bày Account theo hàng trái–phải |
| P1 | Design system | Chuyển toàn bộ preview sang Geologica; chuẩn hoá primary button chữ trắng; template dùng mẫu thật |
| P2 | Analytics | Thêm trang riêng, trước mắt chỉ số đơn giản và có ích: views, link clicks, top links, khoảng thời gian |
| P2 | Referrals | Thêm module độc lập với referral link, visits, paid signups, commission và payout status |
| Cần chốt | DM Automation | Feedback yêu cầu keyword comment → DM, nhưng spec hiện tại đã loại bỏ tính năng này. Không ghép ngầm vào Inbox; cần discovery và scope riêng |

### Ma trận bao phủ 19 slide

| Slide | Feedback | Khu vực xử lý |
|---|---|---|
| 1 | Nhiều AI replies cùng lúc; đổi Inbox thành Comments | Comments, Phase 2 |
| 2 | Keyword comment → tự động DM | Automation discovery, Phase 5 |
| 3 | Link/style của Inbox và New post không đồng nhất | Prototype controls + Comments IA |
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
| 16 | Tách Tone/AI settings theo Comments | Comments/Settings, Phase 2 |
| 17 | Referrals 20–30% | Referrals discovery/build, Phase 5 |
| 18 | Button đồng nhất, chữ trắng | Visual foundation, Phase 1 |
| 19 | Template dùng mẫu thật | Onboarding/Design, Phase 1–3 |

## Requirements

- **R1 — Bulk comment handling:** người dùng phải thấy nhiều AI replies cùng lúc, sửa nhanh và đăng từng reply hoặc đăng toàn bộ reply đã duyệt.
- **R2 — Comment naming:** UI và prototype controls phải dùng tên **Comments** cho khu vực xử lý comment; **Inbox** chỉ dùng nếu thực sự bao gồm DM/inbox đa kênh.
- **R3 — Focused composer:** New post không hiển thị posts rail khi editor đang mở.
- **R4 — Fast authentication:** Log in và Sign up có Google; Instagram login chỉ triển khai khi OAuth/account-linking và điều kiện professional account được xác nhận.
- **R5 — Typography:** toàn bộ product UI dùng một font family Geologica; monospace chỉ dùng khi nội dung kỹ thuật thật sự cần.
- **R6 — Visual choices:** font, corner, template phải được minh hoạ bằng chính kết quả trực quan, không chỉ label text.
- **R7 — Compact onboarding:** không lặp progress indicator; form gọn, label không thừa; người dùng có thể bỏ qua phần không bắt buộc.
- **R8 — Analytics separation:** số click tổng không nằm dưới editor; Analytics là destination riêng.
- **R9 — Settings IA:** không lặp heading; Account dùng hàng label trái/value-control phải; AI reply configuration đặt gần Comments/Automation.
- **R10 — True phone ratio:** preview dùng viewport điện thoại thật (375px logic width) và tỷ lệ cao phù hợp, không bị “lùn”.
- **R11 — Referrals:** có trang riêng theo dõi referral link, click/visit, paid signup, commission rate, earnings và payout readiness.
- **R12 — Consistency:** primary buttons cùng màu nền, chữ trắng và state hover/focus/disabled nhất quán.
- **R13 — Real templates:** onboarding/design picker dùng thumbnail template có nội dung, ảnh nền và hierarchy gần output thật.

## Design references và cách áp dụng

### 1. Comments: review nhiều AI reply cùng lúc

**Hiện tại:** `Reply to all` tồn tại nhưng draft được lồng trong từng comment; giá trị “quét nhanh và post nhanh” chưa đủ rõ với volume lớn.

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
- onboarding compact theo một panel: profile cơ bản → template → first link;
- `Add link` sheet bỏ heading lặp nếu context đã rõ;
- field dùng filled/secondary container; label có thể nằm trong field nhưng vẫn cần accessible label;
- giữ `URL` và `Title`; **không đổi `Title` thành `Bio`** trong form Add link vì đây là tên link, không phải bio. Dòng note slide 9 được xem là nhầm thuật ngữ; Bio thuộc profile;
- CTA chỉ là `Save`/`Add link`, secondary `Cancel` khi cần.

### 5. Settings gọn và chia đúng ngữ cảnh

![Feedback settings layout](assets/ux-feedback/slide-12.png)

![Feedback AI settings separation](assets/ux-feedback/slide-16.png)

- bỏ heading `Settings` lặp nếu nav/breadcrumb đã xác định destination;
- Account rows: label trái, value/control phải; email một dòng;
- Page address dùng prefix + slug trong một field group;
- Tone, reply language, About you, skip words chuyển tới `Comments → AI preferences` hoặc trang `Automation`; Settings tổng chỉ giữ Account, Connections, Plan;
- usage AI hiển thị cạnh nơi AI được dùng, không trộn với account settings.

### 6. My Page preview và presentation quality

![Feedback page presentation](assets/ux-feedback/slide-13.png)

![Feedback phone ratio](assets/ux-feedback/slide-15.png)

- phone frame dùng logical width 375px, aspect ratio gần thiết bị thật và nội dung scroll bên trong;
- desktop presentation có depth vừa phải, không dùng hiệu ứng mockup dày làm lu mờ page;
- public-page carousel trên landing dùng composition sạch như reference, nhưng editor ưu tiên một phone chính để tránh nhiễu;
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

1. Prototype hai phương án trong cùng PR UX:
   - **Recommended:** 3 section trong một panel scroll ngắn: Profile (optional) → Look → First link (optional);
   - fallback: 2 bước hiện tại nhưng bỏ progress lặp.
2. Template cards dùng output thật; font cards render sample thật.
3. Copy rõ: profile và link có thể thêm sau; `Create my page` là CTA cuối.
4. Route focus và mobile keyboard không che CTA.

**Files:** `ux_preview/scripts/views-public.js`, `ux_preview/styles/app.css`, production onboarding/editor components.

### My Page (`#/app/page`)

**Feedback liên quan:** slide 10, 11, 13–15, 19.

1. Add link sheet tối giản, field filled, accessible labels.
2. Bỏ total click helper dưới editor; giữ per-link clicks tạm thời đến khi Analytics hoạt động.
3. Phone preview đúng tỷ lệ, scroll nội dung trong frame.
4. Design sheet:
   - template thật;
   - font sample thật;
   - corner sample bằng shape;
   - preview dùng cùng `BioPageView`.
5. Làm sạch presentation: spacing, shadow và frame; không thay business rules publish/discard.

**Files:** `ux_preview/scripts/views-page.js`, `ux_preview/scripts/ui.js`, `ux_preview/styles/app.css`; production `components/bio/**`.

### Comments (đổi từ Inbox, `#/app/inbox`)

**Feedback liên quan:** slide 1–3, 16.

1. Đổi label nav/page/prototype từ `Inbox` thành `Comments` nếu DM không trở thành first-class destination.
2. Đồng bộ `Jump to screen`: Comments và New post không dùng visual state khác nhau khi đều là link; New post có thể bỏ khỏi screen jump và đặt là sub-action của Comments.
3. Rework bulk review theo R1; thêm pagination/virtualization và per-row send.
4. Thêm `AI preferences` trong Comments hoặc Automation; bỏ khỏi Settings tổng.
5. Giữ single reply flow, category, skip và private reply hiện tại.

**Files:** `ux_preview/scripts/app.js`, `views-inbox.js`, `tour-catalog.js`, `styles/app.css`; production `app/dashboard/inbox/**`, `components/comments/**`, `lib/ai/**`.

### New post (`#/app/inbox?new=1`)

**Feedback liên quan:** slide 3–4.

1. Khi `new=1`, render focused composer shell không có rail.
2. Giữ route redirect cũ nhưng title/back state rõ.
3. Dùng width tối đa hợp lý cho network card, phần destination và validation hỗ trợ hai bên khi desktop.
4. Sau publish, quay về Comments và chọn post vừa tạo.

**Files:** `ux_preview/scripts/views-inbox.js`, `views-post.js`, `styles/app.css`; production `app/dashboard/inbox/**`, xoá/redirect `app/dashboard/publish/**` khi cutover.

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

### Automation / DM automation (discovery trước build)

**Feedback liên quan:** slide 2, 16.

Stakeholder muốn keyword comment (`PRICE`, `LOCK IN`) kích hoạt private DM, tương tự ManyChat. Đây là thay đổi product scope, mâu thuẫn với quyết định hiện tại “Keyword Auto-message removed”. Tách discovery:

1. trigger: any comment / exact keyword / contains / exclusions;
2. post scope: một post, nhiều post, future posts;
3. response: public acknowledgement + private reply;
4. Instagram Private Replies constraints: một private reply/comment, cửa sổ thời gian, permission/App Review;
5. duplicate/idempotency, rate limit, pause, audit log;
6. test mode và clear status khi không gửi được DM.

Chỉ sau khi chốt mới thêm nav `Automation`; không nhét rule builder vào comment list.

**References:** ManyChat use case và video trong slide 2; cần UX/legal/API validation trước implementation.

### Settings (`#/app/settings`)

**Feedback liên quan:** slide 12, 16.

1. Account rows compact, label/value trái–phải.
2. Bỏ title lặp và helper copy không cần thiết.
3. Giữ Connections và Plan.
4. Di chuyển AI config sang Comments/Automation sau khi destination đó sẵn sàng; trong cutover không duplicate settings.

**Files:** `ux_preview/scripts/views-settings.js`, `styles/app.css`; production `app/dashboard/settings/**`.

### Referrals (mới)

**Feedback liên quan:** slide 17.

1. Chốt commission 20% hay 30%, recurring period, currency, payout threshold.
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
- T4: tối giản Add link và Settings rows. `requirementRefs: [R7, R9]`

### Phase 2 — Comments throughput và focused publishing

- T5: thiết kế bulk review model/state và high-volume list. `requirementRefs: [R1]`
- T6: implement per-row regenerate/edit/post, Post all, progress/failure/retry. `requirementRefs: [R1]`
- T7: chuyển Inbox label thành Comments trên toàn bộ preview/docs; giữ route tạm thời đến production migration. `requirementRefs: [R2]`
- T8: New post focused composer, ẩn rail, back state và return-to-created-post. `requirementRefs: [R3]`
- T9: chuyển AI preferences khỏi Settings sang Comments/Automation, clean cutover không duplicate. `requirementRefs: [R9]`

### Phase 3 — Onboarding và auth

- T10: prototype compact onboarding và usability check với flow hiện tại. `requirementRefs: [R7, R13]`
- T11: triển khai Google auth + account linking/error states. `requirementRefs: [R4]`
- T12: Instagram auth discovery; chỉ build sau khi security/permission contract được duyệt. `requirementRefs: [R4]`

### Phase 4 — Analytics

- T13: event contract + aggregation + privacy decisions. `requirementRefs: [R8]`
- T14: Analytics preview/page với overview và top links. `requirementRefs: [R8]`
- T15: bỏ total click khỏi My Page sau khi Analytics usable. `requirementRefs: [R8]`

### Phase 5 — Automation discovery và Referrals

- T16: discovery/spec DM automation; prototype trigger setup và delivery log; không release trước API/legal validation.
- T17: chốt referral commercial rules/provider.
- T18: prototype rồi build Referrals ledger/dashboard. `requirementRefs: [R11]`

## Validation

- **V1:** KHI một post có ít nhất 20 comments chờ, THÌ người dùng PHẢI xem được nhiều AI draft trong một màn review, sửa và post riêng từng row hoặc post toàn bộ row ready.
- **V2:** KHI một reply trong batch lỗi, THÌ các reply thành công PHẢI giữ trạng thái posted và reply lỗi PHẢI retry riêng được.
- **V3:** KHI mở New post, THÌ posts rail PHẢI ẩn và composer PHẢI dùng content width; đóng editor PHẢI trở lại đúng post trước đó.
- **V4:** KHI chọn font/corner/template, THÌ mỗi option PHẢI có visual sample phản ánh output thật.
- **V5:** KHI mở onboarding, THÌ chỉ một progress indicator PHẢI xuất hiện và người dùng PHẢI hoàn tất/skip mà không nhập field optional.
- **V6:** KHI mở Add link, THÌ form PHẢI chỉ chứa thông tin cần thiết, accessible label còn tồn tại và URL invalid PHẢI báo inline.
- **V7:** KHI xem My Page editor, THÌ total clicks KHÔNG ĐƯỢC nằm trong helper line sau khi Analytics release.
- **V8:** KHI render phone preview ở desktop, THÌ page PHẢI dùng logical width 375px, ratio điện thoại thật và line-break giống public page tại 375px.
- **V9:** KHI ở Settings, THÌ heading không lặp; Account row PHẢI đọc được theo label trái/value phải; AI preferences KHÔNG ĐƯỢC duplicate ở hai nơi.
- **V10:** KHI dùng primary CTA, THÌ text PHẢI trắng/đủ contrast và component/state PHẢI nhất quán trên product screens.
- **V11:** KHI mở Analytics, THÌ dữ liệu range/top links PHẢI đến từ event aggregate thật; KHÔNG ĐƯỢC suy trend từ lifetime count.
- **V12:** KHI commission bị refund/reversed, THÌ Referrals PHẢI có ledger adjustment và verified earnings PHẢI cập nhật có audit trail.
- **V13:** KHI login bằng Google/Instagram trùng account hiện có, THÌ hệ thống PHẢI dùng flow linking an toàn, không tạo duplicate hoặc takeover.
- **V14:** KHI chạy viewport 390×844, THÌ sticky composer/bulk actions KHÔNG ĐƯỢC che content hoặc bottom navigation.

## Risks & Constraints

1. **Mâu thuẫn scope DM automation:** spec hiện tại loại bỏ keyword auto-message; feedback mới đưa lại. Đây là feature discovery, không phải visual tweak.
2. **Instagram login ≠ Instagram connection:** gộp hai khái niệm có thể tạo account duplicate hoặc permission consent khó hiểu.
3. **Bulk 1.000 comments:** render/generate/send một lần gây quota, latency và rate-limit; cần bounded batch, pagination/virtualization và resumable state.
4. **Analytics:** hiện product definition đặt charts ngoài MVP; thêm destination yêu cầu event pipeline thật.
5. **Referrals:** chưa có commission rate/provider/attribution/payout rules; UI có thể prototype nhưng không được mô tả earnings như đã verified.
6. **Onboarding wording:** note `Title → Bio` trên slide 9 không phù hợp data model link; plan giữ Title và đặt Bio ở Profile.

## Quyết định business còn thiếu trước Phase 5

- DM automation có quay lại product scope không; nếu có, MVP trigger và Meta permission nào?
- Referral commission là 20% hay 30%, trả một lần hay recurring, trong bao lâu?
- Attribution window, payout threshold, currency, refund/self-referral policy?
- Instagram được dùng để đăng nhập, connect professional account, hay cả hai?

Những điểm này không chặn Phase 1–4.