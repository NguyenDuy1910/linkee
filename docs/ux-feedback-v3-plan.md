# Linkee — Kế hoạch cải thiện từ feedback v3

Nguồn: `docs/feedback_v3.pdf` (9 trang, ngày 8/12). Phạm vi: app production (Next.js). `ux_preview/` không cập nhật.

Nguyên tắc giữ nguyên từ v1/v2:

- Style Mỹ: đơn giản, ít chữ, mỗi khái niệm một từ.
- Không tạo hai lối vào cho cùng một hành động. Không thêm khái niệm mới nếu feedback không đòi.
- Mỗi lựa chọn được **thể hiện bằng hình**, không mô tả bằng chữ.
- Field chỉ dùng `BoxField` / `RowList`.

## Quyết định đã chốt (2026-12-08)

| # | Câu hỏi | Chốt |
|---|---|---|
| D1 | Service là gì | Thẻ dịch vụ: tên, giá (tuỳ chọn), mô tả ngắn, ảnh (tuỳ chọn), nút **Book** mở link đặt lịch. Có đếm click |
| D2 | 6 template hiện đầu | **Cover · Portrait · Photo · Alpine · Night · Dusk**. Page mới mặc định chọn Cover |
| D3 | Bỏ ô "Template default" trong Background | Bỏ. **Bấm lại template đang chọn** thì trả template về mặc định, có toast Undo |
| D4 | Test automation | Đã test bằng chính @ocfounders → không thể chạy (xem F8). Test lại bằng account khác đã là Tester |
| D5 | App Review của Meta | Có. Linkee chuẩn bị hồ sơ; chủ app làm Business verification và bấm Submit |

## Bao phủ feedback

| Trang PDF | Feedback | Mục |
|---|---|---|
| 2 | Onboarding, ô template đang chọn trông như lỗi (2 vòng viền) | F1 |
| 3 | Comment giống Instagram: bấm Reply ở người nào thì trả lời và @mention người đó, AI soạn cho đúng người | F2 |
| 4.1 | Chọn 6 template đẹp hiện trước, còn lại vào More templates | F3 |
| 4.2 | Sau khi mở More cần nút thu gọn lại | F3 |
| 5 | Hình minh hoạ Button style khó phân biệt | F4 |
| 6 | Bỏ ảnh logo blur phía sau đầu trang | F5 |
| 7.1 | Bỏ ô màu đầu tiên trong Solid, Gradient, Image | F6 |
| 7.2 | Đổi tab "Text & buttons" thành "Font & Button" | F6 |
| 8 | Thêm Service giữa Link và Offer | F7 |
| 9 | Automation test không chạy | F8 |

## Glossary bổ sung

| Khái niệm | Nói | Không nói |
|---|---|---|
| Tab thứ ba của Design | **Font & button** (viết hoa chữ đầu như tab Template, Background) | Text & buttons, Style |
| Thu gọn danh sách đã mở rộng | **Show less** | See less, Collapse, Fewer |
| Khối dịch vụ trên page | **Service** (số nhiều **Services**) | Product, Package, Booking |
| Nút của Service | **Book** | Book now, Reserve, Schedule |
| Bấm trả lời một comment cụ thể | **Reply** (như Instagram) | Answer, Respond |

---

## F1 · Onboarding: ô template đang chọn bị 2 vòng viền

**Nguyên nhân (giả thuyết, kiểm tra khi làm).** Ở bước 2 onboarding, ô Minimal vừa có vòng chọn (`aria-checked`) vừa có focus.

- Khi focus, CSS vẽ thêm vòng focus quanh thumbnail (`bio.css` L260).
- Trình duyệt còn vẽ `outline` mặc định quanh cả ô, gồm thumbnail lẫn nhãn. Kết quả là 2 vòng lệch nhau.
- `RadioGroup` tự đưa focus vào ô vừa chọn (`look-pickers.tsx` L47-52), nên chỉ cần bấm chọn là thấy lỗi ngay.

**Sửa**

- `.lk-look__opt { outline: none }`. Focus chỉ vẽ trên thumbnail (template) hoặc trên thẻ (font/chip), như đã có.
- Vòng focus chỉ hiện khi dùng bàn phím (`:focus-visible`). Click chuột chỉ thấy đúng 1 vòng chọn.
- Kiểm tra cùng lúc trên onboarding, panel Design và Admin › New page.

## F2 · Comment giống Instagram

**Hiện tại**

- Mỗi thread (1 comment gốc và các trả lời) chỉ có 1 ô trả lời ở cuối.
- Người được trả lời do server tự chọn (`threadAnswer`): comment mới nhất cần trả lời.
- Link **Reply** chỉ có ở comment gốc, và chỉ focus vào ô trả lời, không đổi người được trả lời.
- Comment phụ của người khác không có nút Reply.
- AI draft luôn soạn cho người do server chọn. @mention chỉ được thêm phía server lúc gửi, nên người dùng không nhìn thấy trước.

**Hành vi mới (như Instagram, AI chỉ giúp tiết kiệm thời gian)**

1. Mọi comment của **người khác** trong thread (comment gốc và comment phụ) đều có **Reply** dưới comment, cạnh thời gian. Comment của chính mình không có.
2. Bấm **Reply** ở người nào thì người đó thành người được trả lời:
   - Ô trả lời bắt đầu bằng `@username `, giống Instagram. Áp dụng cho cả người viết comment gốc.
   - Comment đang được trả lời có nền nhạt để biết đang trả lời ai. Nhãn "Replying to @x" bỏ đi, vì `@x` đã nằm trong ô.
   - AI soạn lại draft cho đúng comment đó (gói Pro). Draft cũng bắt đầu bằng `@username `.
   - Nếu ô đang có chữ do mình gõ, không ghi đè. Chỉ đổi `@username` ở đầu ô, phần còn lại giữ nguyên.
3. Chưa bấm Reply thì giữ mặc định hiện tại (người do server chọn). Draft mặc định cũng bắt đầu bằng `@username ` cho nhất quán.
4. **Post** đăng trả lời dưới comment gốc (Instagram chỉ có 1 cấp trả lời). Có @mention nên người kia nhận được thông báo.
5. **DM** gửi Private Reply cho đúng người đang được trả lời.
6. **Post all** không đổi: mỗi thread đăng theo người đang được trả lời của thread đó.

**Dữ liệu**

- Migration `Conversation.replyTargetId String?` (nullable, không cần backfill).
  - Lưu người được trả lời để reload trang, Post all và DM đều dùng đúng người.
  - Xoá giá trị cùng lúc với `draft`: khi có comment mới mở lại thread, và sau khi gửi.
- `threadAnswer` / `answerTarget` nhận thêm `targetCommentId` để ghi đè lựa chọn mặc định. Server kiểm tra id có thuộc thread không.
- `withMention`: không thêm @ lần nữa nếu text đã có. Áp dụng cho mọi người được trả lời, kể cả người viết comment gốc.

**File chạm**

- `lib/data/comment-rules.ts`
- `lib/data/comments.ts`: `toConvo`, `writeAiDraft`, `publicReply`, `send`, `postAll`
- `lib/ai/thread-context.ts`
- `lib/instagram-comments.ts`: chỗ xoá target
- `app/actions/comments.ts`: thêm `setReplyTargetAction`
- `components/comments/comment-item.tsx`: Reply ở `ThreadReply`, nền của comment đang trả lời
- `components/comments/comments-screen.tsx`: `onReply(convoId, commentId)`, `writeDraft` theo target, key draft theo target
- Test trong `tests/comments.test.ts`: có ghi đè target, mention cho người viết comment gốc.

## F3 · 6 template đầu + Show less

- Thứ tự `TEMPLATE_BASE` mới:
  - 6 mẫu hiện trước: **Cover · Portrait · Photo · Alpine · Night · Dusk**.
  - Sau More: Lime, Grove, rồi các mẫu màu còn lại theo thứ tự cũ (Minimal, Paper, Noir, Linen, Mint, Sage, Blush, Peach, Lemon, Cobalt, Clay, Mocha).
- `THEMES_SHOWN = 6`. Template đang chọn vẫn luôn hiện, kể cả khi nằm trong More, như hiện tại.
- Page mới (onboarding, Admin › New page) mặc định chọn **Cover**.
  - Không có ảnh đại diện thì Cover tự về bố cục classic, đúng như hiện tại.
  - Page đã có không đổi.
- **Show less** áp dụng cho mọi danh sách có More (Template, Font, Solid, Gradient):
  - Đã mở More thì nút đổi thành **Show less**, nằm cuối danh sách.
  - Bấm Show less: thu gọn về N mục đầu cộng mục đang chọn, rồi cuộn đầu danh sách vào tầm nhìn, focus vào nút More.
  - `useShowMore` trả thêm `showLess`. `ShowMoreButton` nhận trạng thái `all`.

## F4 · Hình minh hoạ Button style

**Hiện tại:** mỗi ô vẽ nút theo màu của page, đặt trên nền page (kem với Linen/Paper…), giữa nút có một gạch ngang.

**Mới**

- Bỏ gạch giữa nút. Nút chỉ là một khối, bo góc theo Corners đang chọn.
- **Solid** và **Outline**: vẽ trên nền trắng của ô, không có nền page.
  - Dùng màu trung tính cố định (`--foreground`), không theo màu page. Nhờ vậy ô không bị chìm khi page tối, ví dụ Outline trắng của Night trên nền trắng.
- **Soft**: vẽ trên một ảnh thật (`public/templates/photo.jpg`, đã có credit) để thấy rõ nút trong mờ, mờ nền.
- Ba ô giữ cùng chiều cao với hàng Corners (quy tắc từ v2 F5).

## F5 · Bỏ ảnh blur phía sau đầu trang

- Bỏ `lk-bio__backdrop`, tức ảnh đại diện phóng to và làm mờ ở 1/3 trên của page, cho **mọi template**.
- Template màu trơn sẽ sạch hơn. Template ảnh đã có nền ảnh riêng. Cover/Portrait đã dùng ảnh làm phần đầu trang.
- Xoá prop `backdrop` trong `BioShell`, CSS `.lk-bio__backdrop*` (`bio.css` L23-26) và chỗ truyền `backdrop={page.avatarUrl}`.
- Ảnh hưởng: trang public, ảnh trong editor, thumbnail và trang demo marketing. Không cần migration.

## F6 · Background gọn hơn, đổi tên tab

- Bỏ ô **Template default** (ô tròn viền đứt đầu hàng) ở cả Solid, Gradient, Image (`design-panel.tsx` khoảng L153-160).
  - Màu đang dùng vẫn được đánh dấu trên ô của nó, và hiện ở hàng **Color**.
- Theo D3, quay về nền gốc bằng cách **bấm lại template đang chọn**:
  - Đặt lại nền, font, Corners, Button style và Color về mặc định của template.
  - Hiện toast "Template reset" với **Undo**.
  - Nếu chưa đổi gì so với mặc định thì không làm gì và không hiện toast.
  - Bỏ quy tắc cũ "bấm template đang chọn thì giữ chỉnh sửa".
- Đổi tab **Text & buttons** thành **Font & button**.

## F7 · Services

**Trên trang public**

- Switch có thêm tab, thứ tự **Links · Services · Offers**.
  - Mỗi tab chỉ hiện khi có ít nhất 1 mục đang hiện, giống quy tắc Offers (v2 D3).
  - Chỉ có Links thì không có switch.
- Thẻ Service:
  - Bên trái: ảnh vuông (tuỳ chọn).
  - Giữa: **tên**, **giá** (chữ tự do, ví dụ `$80` hoặc `From $120`) và mô tả 1-2 dòng.
  - Nút **Book** mở link qua `/go/s/<id>` để đếm click.
  - Không có link thì không có nút.
- Style thẻ dùng chung với Offer: cùng nền mờ và cùng bo góc theo Corners.

**Trong editor**

- **+ Add** khi page chưa có Service/Offer: menu 3 dòng theo đúng thứ tự:
  - **Link**: "Any URL"
  - **Service**: "Something people can book"
  - **Offer**: "Discount code, deal or freebie"
- Khi đã có switch, **+ Add** ở mỗi tab thêm thẳng loại của tab đó, như Offers hiện tại.
  - Ở tab Links, **+ Add** vẫn mở menu nếu còn loại chưa có tab.
- Editor inline của Service: ảnh, Title, Price, Description, Link và Show on page.
  - Giới hạn: title 60, price 20, mô tả 160 ký tự, tối đa 20 service.
  - Bắt buộc có Title. Link được kiểm tra bằng `checkLinkUrl` như Link/Offer.
- Kéo để sắp xếp, Alt+↑/↓, xoá có Undo, giống Offer.

**Dữ liệu (migration)**

- Bảng `BioService`: `id, pageId, title, price, description, url, imageUrl, imageMediaId, position, isActive, clicks, createdAt, updatedAt`, cùng bảng `ServiceDayStat`.
  - Viết theo mẫu migration `20261206120000_bio_offers`.
- `PageContent.services` mặc định `[]`, nên draft cũ vẫn đọc được.
- Analytics: top links có thêm loại `service`.

**File chạm** (theo đường đi của Offer)

- `prisma/schema.prisma` và migration mới
- `lib/data/types.ts`, `lib/bio.ts` (schema, giới hạn, `shownServices`)
- `lib/data/pages.ts` (`contentSchema`, `liveContent`, `publish`, `discard`, `recordServiceClick`)
- `lib/data/analytics.ts`, `lib/media.ts`
- Route mới `app/go/s/[serviceId]/route.ts`
- `components/bio/bio-page.tsx` (`ServiceCard`), `components/bio/bio-tabs.tsx` (switch 3 tab, phím mũi tên)
- `app/dashboard/my-page/my-page-editor.tsx`
- `components/analytics/analytics-view.tsx`, `marketing/demos.ts`
- `styles/bio.css`, `styles/my-page.css`
- Test: schema, `shownServices`, publish/discard có services.

## F8 · Automation không chạy

**Đã kiểm tra trên production (8/12)**

- Automation "test" của @ocfounders: keyword `HI`, Any post, đang bật, `triggered = 0`. Tạo lúc 00:09 UTC.
- Webhook đã đăng ký: app subscription `comments, messages` đang active, `webhooksSubscribed = true` cho cả 4 account.
- Traefik: Meta có POST webhook cho @ocfounders lúc 23:44–23:45 UTC. Đó là 3 trả lời vừa đăng từ Linkee, Instagram gửi lại cho server. Sau 00:09 **không có webhook nào**.
- @hellolinkee nhận comment real-time từ @theocdeal, @tim.oranges, @kimngann1601. @ocfounders chưa bao giờ nhận comment real-time; 43 comment hiện có đều đến từ sync.

**Nguyên nhân**

1. **Comment do chính chủ post viết sẽ không bao giờ kích hoạt automation.**
   - Linkee bỏ qua comment của chính account (`isOwnComment`, `lib/data/comments.ts` L416).
   - Instagram cũng không cho gửi DM cho chính mình.
   - Đây là hành vi đúng, không phải lỗi.
2. **App Meta đang ở Development mode.**
   - Meta chỉ gửi webhook comment khi app có **Advanced Access** và **Live**.
   - Đang ở Development thì chỉ có tương tác của account có vai trò trong app (admin/tester) được gửi.
   - Khách thật comment vào @ocfounders sẽ không tới Linkee cho tới khi app qua App Review.

**Việc cần làm**

1. **Test lại ngay**, không cần sửa code:
   - Dùng một account **khác** @ocfounders và đã là Instagram Tester của app Linkee (ví dụ @hellolinkee hoặc @tim.oranges).
   - Comment `hi` vào một post của @ocfounders.
   - Kết quả mong đợi: trong vài giây có trả lời công khai "Thanks, please check your DM", DM "test" kèm link amazon, và `triggered = 1`.
2. **App Review (D5):**
   - Bỏ scope `ads_read`, `ads_management` trước khi nộp (đang xin nhưng không dùng; Meta sẽ hỏi lý do). Đây là mục còn mở từ trước.
   - Xin Advanced Access cho `instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages` và các quyền Page đi kèm, cho `instagram_content_publish` nếu Post to All cần.
   - Linkee chuẩn bị:
     - Mô tả cách dùng từng quyền.
     - Kịch bản screencast: connect, xem comment, AI draft, Post, automation gửi DM.
     - Account test cho reviewer.
     - Kiểm tra `/privacy`, `/terms`, `/data-deletion` (đã có).
   - Chủ app làm:
     - **Business verification** trong Meta Business.
     - Quay screencast theo kịch bản.
     - Bấm **Submit**, rồi chuyển app sang **Live** khi được duyệt.
   - Nên chốt domain (linkee.bio hay linkee.bodangdiet.org) **trước** khi nộp, vì redirect URI, webhook và URL privacy đều gắn với domain.
3. Không thêm chữ giải thích vào editor automation (nguyên tắc ít chữ). Ghi cách test vào tài liệu nội bộ.

---

## Thứ tự làm và phát hành

Một branch `feat/feedback-v3`, commit theo từng mục:

1. **F1, F3, F4, F5, F6**: chỉnh giao diện, không có migration.
2. **F2**: có migration `replyTargetId`.
3. **F7**: có migration `BioService`.
4. **F8**:
   - Test lại ngay (không cần code).
   - Bỏ scope ads, một commit nhỏ trong `lib/social/*`.
   - Chuẩn bị hồ sơ App Review trong `docs/meta-app-review.md` (nội bộ).

**Kiểm tra trước khi giao:** tsc, eslint, vitest. Kiểm tra trên trình duyệt ở 1440px và 390px:

- Onboarding.
- Panel Design: cả 3 tab, More và Show less, bấm lại template.
- Trang public có Services và Offers.
- Comments: Reply ở comment phụ, draft đúng người, Post, DM.

**Deploy:**

- Backup prod bằng `pg_dump` trước, vì có 2 migration.
- Bump tag image trong homelab.
- Sau deploy, kiểm tra: container healthy, migration đã chạy, page của ocfounders, hellolinkee, ndqduy_1910 hiển thị đúng sau khi bỏ blur.

## Rủi ro

- **F5:** page đang dùng template màu trơn sẽ trông phẳng hơn ở phần đầu. Đây là chủ ý của feedback.
- **F6:** bấm lại template đang chọn giờ sẽ reset. Toast Undo giảm rủi ro mất chỉnh sửa.
- **F2:** Instagram chỉ có 1 cấp trả lời, nên trả lời người thứ 2 vẫn nằm dưới comment gốc. Người đó được báo nhờ @mention, đúng như Instagram.
- **F7:** thêm tab thứ ba làm switch hẹp hơn trên điện thoại 390px. Cần kiểm tra nhãn không xuống dòng.
- **F8:** App Review mất vài ngày đến vài tuần và có thể bị yêu cầu bổ sung. Trước khi được duyệt, automation chỉ chạy với account Tester.
