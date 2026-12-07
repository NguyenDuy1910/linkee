# Linkee — Kế hoạch cải thiện từ feedback v2

Nguồn: `docs/feedback_v2.pdf` (5 trang). Phạm vi: app production (Next.js). `ux_preview/` không cập nhật.

Nguyên tắc giữ nguyên từ v1 (`docs/ux-feedback-plan.md`):

- Style Mỹ: đơn giản, ít chữ, mỗi khái niệm một từ.
- Không tạo hai lối vào cho cùng một hành động. Không thêm khái niệm nội dung mới nếu feedback không đòi.
- Mỗi lựa chọn được **thể hiện bằng hình**, không mô tả bằng chữ.
- Field chỉ dùng `BoxField` / `RowList`. Sheet sửa nội dung có footer **Cancel · Save**.

## Quyết định đã chốt (2026-12-07)

| # | Câu hỏi | Chốt |
|---|---|---|
| D1 | Ai tạo page hộ khách và **Give access** | Chỉ Admin (team Linkee). User thường không thấy gì mới; vẫn 1 account = 1 page |
| D2 | Sau khi khách nhận page | Khách sở hữu page. Admin vẫn sửa được từ Admin |
| D3 | Người không dùng Offers | Offers ẩn cho đến khi có offer đầu tiên. **+ Add** hỏi Link hay Offer |
| D4 | Xem trang trước/sau khi Publish | Nút **Preview** trong editor. Địa chỉ `linkee.bio/username` có icon ↗ mở trang đang live |
| D5 | Màu nút | Có. Thêm hàng **Color** trong Button style |
| D6 | Ảnh nền | Có. Background có thêm tab **Image** (ảnh upload) |

## Bao phủ feedback

| Trang PDF | Feedback | Mục |
|---|---|---|
| 2.1 | Người không cần Offers thì sao | F1 |
| 2.2 | Xem kết quả trang trước/sau khi Publish | F2 |
| 2.3 | Bỏ viền + shadow quanh avatar | F3 |
| 3.1 | Font đẹp hơn, nhiều hơn, dùng Google Fonts | F4 |
| 3.2 | Button style bị thụt xuống, không thẳng hàng với Corners | F5 |
| 3.3 | Thêm màu nền, cho nhập mã hex | F6 |
| 3 (ghi chú) | Font / Button style / Background tham khảo trang cũ | F4, F5, F6 |
| 4 | Template hiện đại hơn, bớt trẻ con (tham khảo linktr.ee/s/templates) | F7 |
| 5 | Tạo page cho khách rồi Give access bằng email hoặc Instagram | F8 |

## Glossary bổ sung

Bổ sung vào bảng glossary của v1, không đổi từ nào đã có.

| Khái niệm | Nói | Không nói |
|---|---|---|
| Xem trang như khách thấy, gồm cả thay đổi chưa publish | **Preview** | View draft, Test page |
| Mở trang đang live | Địa chỉ `linkee.bio/username ↗` | View live, Visit, Open page |
| Màu nút | **Color** (hàng trong Button style) | Button color, Fill color |
| Loại nền | **Solid · Gradient · Image** | Photo, Picture, Wallpaper |
| Admin tạo page cho khách | **New page** (trong Admin › Users) | Create client, Add customer |
| Giao page cho khách | **Give access**, trạng thái **Access given** | Invite, Transfer, Share, Claim |

## F1 · Offers chỉ hiện khi cần

Hiện tại switch Links | Offers luôn hiện trong editor (`my-page-editor.tsx` khoảng L1132). Trang public chỉ hiện switch khi có offer đang hiển thị. Không có cách tắt Offers.

**Hành vi mới**

- Chưa có offer nào: editor **không có switch**. Chỉ có danh sách link và nút **+ Add** ở cuối.
- **+ Add** mở menu nhỏ hai dòng:
  - **Link** (mô tả "Any URL"): mở ô "Paste a link" như hiện tại.
  - **Offer** (mô tả "Discount code, deal or freebie"): tạo offer mới và mở editor offer.
- Có ít nhất 1 offer (kể cả offer đang ẩn hoặc hết hạn, để chủ page còn quản lý được): editor hiện switch **Links | Offers**.
  - Ở mỗi tab, **+ Add** thêm thẳng loại của tab đó, không mở menu.
- Bấm Offer rồi Cancel khi offer còn trống: offer bị bỏ, switch lại biến mất. Xoá offer cuối cùng: về tab Links, switch biến mất.
- Trang public giữ nguyên quy tắc hiện tại: chỉ hiện switch khi `shownOffers()` khác rỗng.
- Bỏ câu "Add a discount code, a deal or a freebie…" (`lk-bio__offers-note`). Mô tả đã nằm trong menu.
- Nút "Add offer" đổi thành **+ Add**, giống tab Links.

**Kiểm tra**

- Account chưa có offer: không thấy chữ "Offers" ở đâu trên My Page.
- Thêm offer → switch xuất hiện. Xoá offer → switch mất.
- Publish khi không có offer hiển thị → trang public không có switch.

## F2 · Preview và mở trang đang live

Hiện tại editor chính là bản xem trước, nhưng còn lẫn các nút sửa (viền nét đứt, "+ Add", placeholder "Add a short bio"). Địa chỉ `linkee.bio/username` là link nhưng không trông giống link.

**Hành vi mới**

- Thanh editor: `[linkee.bio/username ↗] [copy]` · `[Preview] [Design]`.
- **Preview**:
  - Mở overlay hiển thị bản nháp bằng **chính renderer của trang public** (`BioPage`, mode page). Không có nút sửa, không có placeholder.
  - Điện thoại: full màn hình. Desktop: khung điện thoại 375×812 trên nền mờ.
  - Header: dòng trạng thái giống thanh publish ("Unpublished changes" hoặc "Everything is live") và nút × để đóng. **Không đặt nút Publish trong Preview**: Publish chỉ có một chỗ là thanh publish.
  - Bấm link hoặc offer trong Preview: mở trang đích ở tab mới, không đếm click.
  - Esc hoặc × đóng Preview và quay lại đúng chỗ đang sửa.
- Địa chỉ `linkee.bio/username`: thêm icon ↗, mở trang live ở tab mới. Đây là lối duy nhất để xem trang đang live.
- Sau khi Publish: toast **"Your page is live"** (chỉ thông báo, không có nút hành động, tránh trùng với địa chỉ ↗).

**Kiểm tra**

- Sửa tên → Preview hiện tên mới. Trang live (↗) vẫn là tên cũ cho đến khi Publish.
- Preview không còn phần tử `data-edit` nào.
- Kiểm tra ở 390px và 1280px.

## F3 · Avatar sạch

- `styles/bio.css` `.lk-bio__avatar`: bỏ `box-shadow` 3 lớp (vòng nền, vòng chữ 8%, bóng đổ). Avatar chỉ còn là ảnh tròn 96px.
- Trong editor vẫn giữ focus ring cho bàn phím (`:focus-visible` trên `.lk-bio__avatar-wrap`). Chỉ hiện khi focus bằng bàn phím.
- Giữ nền ảnh mờ (`.lk-bio__backdrop`). Nó không phải viền.
- Kiểm tra trên nền sáng, nền tối và nền Image.

## F4 · Font: thư viện Google Fonts chọn lọc

Hiện có 6 font (Sans/Serif/Mono/Rounded/Display/Script), đặt tên theo loại. Chúng được load qua `next/font` trong `app/layout.tsx`, nên CSS của chúng có mặt trên mọi trang.

**Hành vi mới**

- Khoảng 24 font Google, tự host qua `next/font/google`, `display: swap`, `preload: false`.
- Option hiển thị **tên của chủ page bằng chính font đó**, không ghi tên loại.
  - Lưới 2 cột trên điện thoại, 4 cột trên desktop, giống trang cũ.
  - Hiện trước 8 font phổ biến, sau đó **More fonts** mở phần còn lại ngay trong section, không mở sheet mới.
- Danh sách đề xuất. Giữ lại 6 family đang dùng để trang hiện tại không đổi giao diện.

| Nhóm | Font |
|---|---|
| Sans | Inter, DM Sans, Manrope, Plus Jakarta Sans, Be Vietnam Pro, Montserrat, Work Sans, Space Grotesk, Bricolage Grotesque, Nunito |
| Serif | Fraunces, Playfair Display, DM Serif Display, Lora, Instrument Serif, Cormorant Garamond |
| Display | Syne, Archivo Black, Unbounded |
| Mono | Space Mono, JetBrains Mono |
| Handwriting | Caveat, Dancing Script, Pacifico |

- 8 font hiện trước: Inter, DM Sans, Plus Jakarta Sans, Fraunces, Playfair Display, Space Grotesk, Syne, Caveat.
- Ưu tiên font có subset `vietnamese`, vì khách có tên tiếng Việt. Font nào không có subset này thì kiểm tra hiển thị dấu bằng tên mẫu "Ái Nhi". Hiển thị sai thì bỏ khỏi danh sách.
- `themeSchema.font` đổi sang id của từng font (`inter`, `fraunces`, …).
  - Data migration đổi giá trị cũ trong `BioPage.theme` và `BioPage.draft.theme`: sans→inter, serif→fraunces, mono→space-mono, rounded→nunito, display→bricolage-grotesque, script→caveat.
  - Không giữ alias.
- Font của trang creator chuyển ra khỏi `app/layout.tsx`, sang một module chỉ renderer bio import (`lib/page-fonts.ts`). Như vậy CSS `@font-face` chỉ có trên trang public, My Page, onboarding và Admin edit.
- Trang public chỉ tải file của font đang chọn. Design sheet mới tải tất cả, để vẽ mẫu.

## F5 · Corners và Button style thẳng hàng, thêm Color cho nút

**Bug**: `styles/my-page.css` L51 (`.lk-dsec + .lk-dsec`) cũng khớp với section Button style nằm trong `.lk-dsec__pair`. Rule này ghi đè `styles/bio.css` L233 vì `my-page.css` được import sau. Kết quả: Button style dư 16px phía trên và một đường kẻ. Ngoài ra, mẫu Corners cao 30px còn tile Button style cao 34px.

**Sửa**

- Rule ngăn cách trong `my-page.css` loại trừ section nằm trong `.lk-dsec__pair` (dùng `:not(.lk-dsec__pair > .lk-dsec)`). Không dựa vào thứ tự import.
- Hai loại tile dùng chung một chiều cao và cách căn. Tiêu đề hai section nằm trên cùng một đường baseline.
- Điện thoại giữ cách xếp dọc có đường kẻ như hiện tại.

**Color cho nút**

- Dưới 3 tile Solid · Outline · Soft thêm một hàng `RowList`: **Color** `[●] #111111`.
  - Chấm màu mở color picker gốc của trình duyệt. Ô hex nhận `#rrggbb` (gõ cả `111111` cũng được).
- Lưu vào `theme.accent`. Field này đã có trong schema nhưng chưa có UI.
- Chữ trên nút tự chọn đen hoặc trắng (`readableTextOn`, đã có).
  - Outline: viền theo Color.
  - Soft: nền là Color pha 14% như hiện tại.
- Chọn Template mới thì Color trở về màu của template (`accent: undefined`), giống cách Background đang làm.

## F6 · Background: nhiều màu hơn, nhập hex, tab Image

Hiện có 15 màu solid, 8 gradient và một ô "+" ẩn mở color picker. Không nhập hex được.

**Hành vi mới**: tab **Solid · Gradient · Image**.

- **Solid**
  - Lưới 24 màu chọn lọc, 3 hàng × 8: hàng sáng/pastel, hàng trung tính/đất, hàng đậm/tối.
  - Dưới lưới là hàng `RowList` **Color** `[●] #F3ECE1`, luôn hiện màu nền đang dùng. Sửa hex thì áp dụng ngay.
  - Bỏ ô "+" ẩn, vì hàng Color thay cho nó.
- **Gradient**: làm mới 8 gradient theo tông hiện đại (dịu, ít bão hoà). Không có gradient tự tạo.
- **Image**
  - Upload ảnh dùng pipeline media sẵn có (RustFS, `/media`, giới hạn dung lượng giống ảnh đại diện).
  - Hiển thị: thumbnail + **Replace** + **Remove**.
  - Ảnh phủ toàn trang (`cover`). Phủ thêm lớp tối 35% để chữ trắng dễ đọc. Chữ và nút tự chuyển sang tông sáng.
  - Không có slider độ tối.
- Ô "Template default" đứng đầu mỗi tab giữ nguyên, để trả về nền của template.
- Dữ liệu:
  - `theme.background` nhận thêm giá trị `{ image: mediaId }`.
  - Dọn media phải giữ lại ảnh nền, giống ảnh offer.
  - `resolveTheme` tính `baseColor` cho ảnh từ màu chủ đạo lấy lúc upload. Lưu kèm media là `dominant`, nên không phải tính lại.

## F7 · Template mới, hiện đại

Template hiện tại dùng hình minh hoạ SVG (sao, hoa, terrazzo, sóng) và bóng đổ cứng (Pop, Terrazzo), nên trông trẻ con. Linktree dùng ảnh thật, tông dịu, nút bán trong suốt và chữ hiện đại.

**Bộ mới (10 template)**: bỏ toàn bộ art SVG (`ART`, `tplArt`) và `btnShadow`. Template chỉ gồm nền, font, Corners, Button style, Color, và layout avatar.

| Template | Nền | Font | Corners | Button style | Ghi chú |
|---|---|---|---|---|---|
| Minimal | Trắng | Inter | Rounded | Solid đen | Mặc định |
| Noir | Gần đen | Manrope | Pill | Outline trắng | |
| Linen | Be sáng | Instrument Serif | Pill | Solid nâu đậm | |
| Sage | Xanh olive dịu | DM Sans | Pill | Soft sáng | Kiểu Artemis |
| Blush | Hồng phấn | Playfair Display | Pill | Solid hồng đất | |
| Cobalt | Xanh dương đậm | Space Grotesk | Rounded | Solid trắng, chữ xanh | Kiểu Dana Preston |
| Clay | Đất nung | Syne | Rounded | Solid kem | |
| Dusk | Gradient tím → xanh đêm dịu | Plus Jakarta Sans | Pill | Outline | |
| Photo | Image (ảnh mẫu) | Manrope | Pill | Soft (kính mờ) | Kiểu Boultont |
| Cover | Màu nền + **ảnh đại diện lớn phủ đầu trang** | Fraunces | Rounded | Solid trắng | Kiểu Balcombe |

- Ảnh mẫu của Photo nằm ở `public/templates/`, dùng ảnh có giấy phép thương mại miễn phí. Khi người dùng upload ảnh ở Background › Image, ảnh đó thay ảnh mẫu.
- **Cover** là layout duy nhất khác Classic.
  - Ảnh đại diện phủ hết chiều ngang phần đầu trang và mờ dần xuống màu nền. Tên đè lên ảnh.
  - Layout này thuộc template, **không có control riêng**.
  - Chưa có ảnh đại diện thì dùng layout Classic.
- Thumbnail template vẫn dùng renderer public. Tên chủ page và ảnh của họ hiện trong mẫu.
- Data migration đổi template cũ trong `theme.preset` (live và draft):

| Cũ | Mới |
|---|---|
| minimal, pop | minimal |
| midnight | noir |
| sunset | clay |
| forest | sage |
| lavender | dusk |
| sand, terrazzo | linen |
| ocean | cobalt |
| bloom | blush |

  - Font, Corners, Button style và Background đã chọn riêng thì giữ nguyên. Chỉ đổi `preset`.
- Trước khi code: chụp 10 thumbnail (390px) để duyệt, rồi mới chốt màu.

## F8 · Admin: New page và Give access

**Luồng**

```mermaid
flowchart LR
  A[Admin › Users › New page] --> B[Editor của page đó]
  B -->|Publish| C[Page live]
  C --> D[Give access: email Google hoặc @instagram]
  D --> E[Access given]
  E -->|Khách Continue with Google / Instagram| F[Khách sở hữu page, vào thẳng My Page]
```

**Admin › Users**

- Header có nút chính **New page**. Sheet gồm Name, Username (ô có tiền tố `linkee.bio/`), footer Cancel · Save.
  - Lưu xong mở thẳng editor của page đó.
- Mỗi dòng có cột hành động:
  - **Edit page**: mọi account.
  - **Give access**: chỉ account chưa có cách đăng nhập nào.
- Give access mở inline, giống trang cũ: BoxField "Email or @instagram" + Save.
  - Sau khi lưu: `✓ Access given · name@gmail.com` + **Change**.
  - Khi khách đã đăng nhập, cột này biến mất và dòng hiển thị như user bình thường.
- Trang chi tiết user không lặp lại hai hành động này.

**Admin sửa page**

- Route `/admin/users/[id]/page` dùng lại `MyPageEditor`, có thêm dòng "Editing linkee.bio/username" và nút quay lại Users.
- Mọi action của My Page (lưu draft, Publish, Discard, upload ảnh, Design) nhận thêm `ownerId` (không bắt buộc).
  - Server dùng `requirePageOwner(ownerId)`: chính mình, hoặc admin (`requireAdmin`). Ngược lại trả 404.
  - Media upload được gắn với chủ page.

**Nhận page**

- **Email**: chỉ nhận qua **Continue with Google**, vì Google đã xác minh email.
  - Give access bằng email ghi vào `User.email` của account đó. Luồng Google hiện tại đã nối account theo email (`signInWithGoogle`, nhánh `byEmail`).
  - Đăng ký bằng email + mật khẩu **không** nhận được page. Linkee chưa gửi được email để xác minh, nên cho phép thì ai biết email cũng chiếm được page.
- **Instagram**: lưu `User.accessInstagram` (handle chữ thường, unique). Trong `signInWithInstagram`, khi Instagram account chưa được nối với ai và handle khớp một account đang chờ, Linkee nối Instagram vào account đó thay vì tạo account mới.
- Khi nhận xong:
  - Xoá `accessInstagram`.
  - `signUpMethod` đổi từ `ADMIN` (enum mới) sang cách khách đã dùng.
  - Account đã có `onboardedAt`, nên khách vào thẳng My Page.
- Lỗi khi Give access:
  - Email đã thuộc account khác: "This email already has a Linkee account".
  - @handle đã nối với account khác: "This Instagram account is already on Linkee".
- Plan Pro/Free admin đặt như hiện tại. Trang công khai ngay khi admin Publish.

**Dữ liệu**

- Migration: enum `SignUpMethod` thêm `ADMIN`; `User.accessInstagram String? @unique`.
- "Chưa có cách đăng nhập" nghĩa là `passwordHash`, `googleSub` đều null và không có Instagram account nào được nối.

## Thứ tự làm

| Phase | Nội dung | Phụ thuộc |
|---|---|---|
| 1 | F3 avatar, F5 sửa lệch hàng, F1 Offers ẩn, F2 Preview + ↗ + toast | Không |
| 2 | F4 fonts, F5 Color, F6 Background (Solid/hex, Gradient, Image) | Không |
| 3 | F7 templates (duyệt thumbnail trước) | Phase 2: font mới, nền Image |
| 4 | F8 New page + Give access | Không. Có thể làm song song với Phase 2 |

Migration gộp theo phase:

- Phase 2: đổi font id.
- Phase 3: đổi preset.
- Phase 4: thêm `ADMIN` và `accessInstagram`.

Trước khi deploy Phase 2 và 3, chạy `pg_dump` thủ công database `linkee`, như lần deploy threads.

## Kiểm tra

- **Tự động**: `tsc`, `eslint`, `vitest`, `next build`. Thêm test cho:
  - Ánh xạ migration font/preset: mọi giá trị cũ ra một giá trị mới hợp lệ.
  - `resolveTheme` với Color và nền Image: chữ đạt contrast ≥ 4.5.
  - Luật nhận page: khớp email Google, khớp handle Instagram, từ chối khi email/handle đã thuộc người khác, đăng ký email + mật khẩu không nhận được page.
  - `requirePageOwner`: user thường sửa page người khác bị 404.
- **Trình duyệt** (390px và 1280px, dữ liệu copy production `ocfounders`):
  - Account không có offer: không có chữ Offers.
  - Preview và ↗ cho ra hai trạng thái khác nhau trước khi Publish.
  - Avatar không viền.
  - Corners và Button style thẳng hàng.
  - Nhập hex cho nền và cho nút.
  - Upload ảnh nền.
  - 10 template.
  - New page → Publish → Give access bằng Gmail test → đăng nhập Google bằng Gmail đó → vào thẳng My Page.

## Rủi ro và giới hạn

- **Email không phải Google** (Outlook, Yahoo…): không nhận page được, cho đến khi Linkee có dịch vụ gửi email (ví dụ Resend) để xác minh. Hiện repo chưa có. Tạm thời admin dùng @instagram cho các khách này.
- **Instagram** đang ở Development mode. Khách muốn nhận bằng @instagram phải là Instagram Tester cho đến khi app được Live.
- **Thêm ~24 font** làm Design sheet tải nhiều font hơn (chỉ khi mở sheet). Trang public không bị ảnh hưởng.
- **Template đổi giao diện** của các page đang live (ocfounders đang dùng Sunset → Clay). Chụp trước/sau các page production để duyệt cùng thumbnail.
- **Ảnh nền** làm tăng dung lượng RustFS. Dùng chung giới hạn kích thước ảnh hiện có.
