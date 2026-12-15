# 🗺️ ARK RE:CODE WEB HUB - MASTER ROADMAP (v2.0)

Tài liệu định hướng phát triển hệ sinh thái **Ark Re:Code Web Hub** theo mô hình **Bánh đà dữ liệu (Data Flywheel)**: Dữ liệu thực chiến từ Máy tính GVG (và AI OCR) nuôi dưỡng hệ thống gợi ý cho Bàn Chiến Thuật, và dữ liệu từ Bàn Chiến Thuật phản chiếu ngược lại Bảng Xếp Hạng Meta.

---

## ✅ PHASE 1: NỀN MÓNG DỮ LIỆU, AUTH & BẢO MẬT (Hoàn thành)

_Mục tiêu: Chuyển đổi từ dữ liệu tĩnh sang Database quan hệ, thiết lập xác thực và phân quyền._

- [x] **Tái cấu trúc UI/UX Bàn Chiến Thuật:** Split-Pane Layout trên Desktop, Mobile Bottom-Sheet Drawer trượt mượt mà, Modal Trang bị (Bond & Gear), Rich Hover Tooltip.
- [x] **Master Data Migration:** Đưa toàn bộ dữ liệu gốc lên Supabase (`master_characters`, `master_bonds`, `master_gears`).
- [x] **Authentication & RBAC:** Tích hợp Google Login qua Supabase Auth; phân quyền 3 cấp (`viewer`, `contributor`, `admin`) qua bảng `profiles` và Database Trigger.
- [x] **Row Level Security (RLS):** Thiết lập toàn bộ chính sách bảo vệ dữ liệu ở tầng Backend (`database/supabase_rls_policies.sql`).

---

## ✅ PHASE 2: CƠ SỞ DỮ LIỆU QUAN HỆ & TƯƠNG TÁC CỘNG ĐỒNG (Hoàn thành)

_Mục tiêu: Xây dựng luồng lưu trữ đa giải pháp, định danh tác giả, bình chọn và gắn thẻ chiến thuật._

- [x] **Relational Schema Mở Rộng:** Hoàn thiện liên kết giữa `matchups`, `counters`, `team_members` (tích hợp cột `stats JSONB`), `user_votes`, `donations`, `character_telemetry` và View `contributor_leaderboard`.
- [x] **Đa Giải Pháp & Định Danh:** Hiển thị nhiều đội hình giải mã cho mỗi đội thủ kèm Avatar/Tên tác giả đóng góp.
- [x] **Hệ Thống Bình Chọn (Toggle Upvote):** Lưu lịch sử bình chọn theo từng user (`user_votes`), cập nhật Optimistic UI và tự động xếp hạng giải pháp theo độ tin cậy.
- [x] **Tactical Tags & Responsive Navigation:** Tích hợp bộ Tag cảnh báo chiến thuật cho đội hình công, thanh lọc nhanh trên Meta Tier List, và chuẩn hóa Navbar 3 tầng.

---

## ✅ PHASE 3: HỆ SINH THÁI CỘNG ĐỒNG, BẢO MẬT & ĐA NGÔN NGỮ (Hoàn thành móng cốt lõi)

_Mục tiêu: Kết nối dữ liệu thật cho các trang tiện ích thành viên, bảo vệ quyền riêng tư Google và chuẩn hóa song ngữ VI/EN._

- [x] **Tối ưu hiển thị Tag Công – Thủ:** Tách bạch `tags` chỉ lưu ở `counters`, thẻ đội thủ tự động hiển thị tag của giải pháp Top #1 kèm huy hiệu gợi ý bài farm an toàn.
- [x] **Kết nối Dữ liệu Thật cho Các Trang Mới:**
  - `/leaderboard`: Kết nối SQL View `contributor_leaderboard`, hiển thị bục vinh danh Top 3 (2-1-3), hệ thống 20 Cảnh Giới Tu Tiên, thanh My Rank Bar nổi và bảo vệ quyền riêng tư IGN.
  - `/profile` & `/profile/[id]`: Cung cấp form cập nhật Tên In-game (IGN), tên Guild, Player ID (`#UID`), Bio, Tab quản lý **"Bài giải mã của tôi"** (xóa từng bài giải mã kèm Confirm Modal), xem số liệu thực chiến từ view và hiển thị thanh tiến độ cảnh giới tu tiên.
  - `/settings`: Đồng bộ 2 chiều cấu hình giao diện Dark/Light Mode với `preferences JSONB` trên Supabase profiles, Chế độ An toàn SFW (Ẩn ảnh Bond NSFW), và khối **Vùng Nguy Hiểm** (xóa toàn bộ bài giải mã / xóa tài khoản qua RPC `delete_own_account`).
  - `/donate`: Hiển thị Mã QR Ví MoMo (`/momo-qr.png` + Fallback UI), form xác nhận đóng góp gửi vào `donations` và Bảng Vàng Tri Ân (Top 3 từ `top_donators` view & Lời nhắn gần đây).
- [x] **Quy chuẩn Bảo vệ Quyền Riêng Tư (`getPublicDisplayName`):** Ẩn tên thật Google Account trên toàn bộ hệ sinh thái (Leaderboard, Profile, Navbar, Thẻ Counter), ưu tiên hiển thị IGN hoặc tự sinh biệt danh ẩn danh `'Chiến Lược Gia #XXXX'`.
- [x] **Modal Hướng Dẫn (`?`) (`GuideModal.tsx`):** Cửa sổ hướng dẫn 3 Tab trực quan, súc tích (Bàn Chiến Thuật, Tính Tốc Độ GVG, Điểm Thưởng & Cảnh Giới), hỗ trợ song ngữ VI/EN, Dark/Light Mode, phím tắt Esc và backdrop click.
- [x] **Kho Code Game (`/codes`):** Truy vấn trực tiếp `public.redeem_codes` (loại bỏ hoàn toàn mock data), nút Copy 1-chạm (đổi màu xanh trong 1.5s), kiểm tra hạn dùng, trạng thái trống song ngữ VI/EN và hướng dẫn 3 bước nhập code trong game.
- [x] **Dữ Liệu Thống Kê Thực Chiến Telemetry 2 Nguồn (Loại bỏ 100% Mock Data):**
  - Hiển thị tỷ lệ thắng thủ thực tế (`def_win_rate`) trên Meta Tier List (nổi bật $\ge 18\%$, ẩn khi không có dữ liệu).
  - Khối "Thống kê Meta Top Guild" trên Hover Tooltip (`CharacterCard.tsx`) và Modal trang bị (`EquipmentModal.tsx`) kết hợp 2 nguồn thật: Top Guild Meta Build (`master_characters.meta_build`) + Top Bond Cộng Đồng (`character_bond_stats`). Fallback thông báo trung thực khi chưa có dữ liệu.
- [x] **Tối Ưu Giao Diện & Navbar 4 Mục Tinh Gọn:**
  - Chuyển Bàn Chiến Thuật & Meta Hub lên trực tiếp Trang Chủ (`/`), biến `/dashboard` và `/matchup` thành redirect.
  - Navbar 4 mục chuẩn: `Khắc Chế & Meta` (`/`), `Tính Tốc GVG` (`/gvg`), `Kho Code` (`/codes`), `Bảng Xếp Hạng` (`/leaderboard`).
  - Sửa xung đột đóng/mở giữa Avatar Dropdown và Mobile Drawer; loại bỏ liên kết trùng lặp.
- [x] **Chuẩn Hóa Song Ngữ (i18n VI / EN):** Tách bạch hoàn toàn giao diện Tiếng Việt và Tiếng Anh qua hệ thống từ điển song ngữ (`contexts/LanguageContext.tsx`), hỗ trợ chuyển đổi trực tiếp trên `/settings`, tự động đồng bộ Cloud profile và giữ nguyên tên gốc chuẩn Quốc tế cho nhân vật, bond và trang bị.

---

## ⏳ PHASE 4: MÁY TÍNH TỐC ĐỘ GVG & ĐỒNG BỘ DỮ LIỆU (Data Flywheel)

_Mục tiêu: Hoàn thiện công cụ mô phỏng lượt đi và biến dữ liệu tính toán thành gợi ý Meta._

- [x] **Nâng cấp Trang `/gvg` (GVG Speed Calculator):**
  - Quản lý 4 cụm tháp theo nhu cầu (mặc định mở 1 tháp), hỗ trợ thu gọn/đóng từng tháp, lưu trữ tự động vào `localStorage`.
  - Giữ nguyên 100% thuật toán mô phỏng Monte Carlo trực tiếp trên trình duyệt (`utils/gvgMath.ts`).
  - Hỗ trợ Autocomplete đa ngôn ngữ (tên tướng kèm Avatar, Bond tìm kiếm song ngữ EN/VI kèm Thumbnail).
  - Lọc thông minh Bond theo Class của nhân vật địch (chỉ giữ Bond cùng Class hoặc 'Any'), tự động xóa bondId cũ nếu đổi sang tướng khác Class.
  - Chuẩn hóa bảng kết quả 9 cột (`Tên | Min | Max | TB | Dự đoán | Chắc chắn đi trước | Bond | HP | Miễn dịch`) và đồng bộ định dạng sao chép clipboard.
  - Tích hợp sao chép clipboard nhanh cho từng bảng và toàn bộ các tháp.
- [x] **Luồng Kết Nối 2 Chiều (1-Click Sync):**
  - Thêm nút **"Tính tốc GVG"** từ Bàn Chiến Thuật / CounterList -> Tự động chuyển sang `/gvg?def=...&off=...`.
  - Thanh Điều Phối Nhanh trên `/gvg` cho phép chọn tháp và vòng để điền 6 tướng trong 1 chạm.
  - **Dữ liệu thực chiến Telemetry 2 chiều:**
    + Chiều đọc: Hiển thị badge dải tốc độ thực chiến và tỷ lệ miễn dịch dưới tên tướng địch.
    + Chiều ghi: Nút "Lưu chỉ số thực chiến" ghi nhận dữ liệu vào bảng `public.character_telemetry`.
- [ ] **AI OCR (Đọc ảnh chụp màn hình trận đấu):** Tự động nhận diện nhân vật, tốc độ và trang bị điền vào bảng tính.
- [ ] **Thuật Toán Đề Xuất Tự Động:** Tổng hợp dữ liệu từ `character_telemetry` để tự động gợi ý Bond/Gear phổ biến và hiển thị dải tốc độ thực tế trên Hover Tooltip.

---

## 🔮 PHASE 5: TRANG QUẢN TRỊ (ADMIN CMS) & WIKI NHÂN VẬT

_Mục tiêu: Tự chủ hoàn toàn việc cập nhật nội dung game mới và mở rộng kho tra cứu._

- [x] **Hệ Thống Quản Trị `/admin` Toàn Diện (Chỉ dành cho `role = 'admin'`):**
  - **Kiến trúc Module hóa:** Tách nhỏ `app/admin/page.tsx` (< 250 dòng) ra các component chuyên biệt trong `components/admin/` (`AdminGiftcodeTab`, `AdminTelemetryTab`, `AdminMasterDataTab`, `AdminModerationTab`, `AdminModals`).
  - **Custom Modal:** Thay thế 100% `window.confirm` và `window.alert` bằng `ConfirmModal` hiện đại, đồng bộ phong cách Web Hub.
  - **Phóng to ảnh & Thu gom rác Storage:** Phóng to mọi ảnh đại diện với `ImagePreviewModal`, tự động xóa file upload mồ côi trên bucket `game-assets` khi hủy thao tác.
  - **Color Picker tự do cho Tag Chiến Thuật:** Hỗ trợ mã màu Hex bất kỳ, 12 preset màu nhanh, áp dụng dynamic inline style hiển thị đồng bộ trên Bàn Chiến Thuật và Meta Tier List.
  - **Huy hiệu Bond & Set Gear:** Hiển thị trực quan Bond và Set trang bị của từng tướng trên cả hai phe Thủ và Công trong giao diện Kiểm duyệt Counter.
  - **Xử phạt tác giả spam & Dọn dẹp Đội thủ trống:** Trừ điểm cống hiến + phạt bổ sung `penalty_points` khi xóa bài spam; dọn dẹp các đội hình thủ 0 giải pháp.
  - Chuẩn hóa 6 Class chính thức của Ark Re:Code (`Warrior`, `Vanguard`, `Defender`, `Caster`, `Sniper`, `Medic`), loại bỏ triệt để class ngoại lai.
  - Quản trị Giftcode (`redeem_codes`): Thêm mã mới, Chỉnh sửa (Edit mode), bật/tắt kích hoạt, xóa mã.
  - Cập nhật Meta & Telemetry: Cập nhật build tướng (`master_characters.meta_build`) và trực quan hóa đội hình thủ (Avatar + Tên tướng) kèm ô tìm kiếm và cập nhật tỷ lệ thắng thủ (`matchups.def_win_rate`, `sample_matches`).
  - Quản trị Dữ liệu Game (CRUD & Upload): Lấy Role/Class động từ DB, tích hợp tải ảnh trực tiếp lên Supabase Storage bucket `game-assets`, danh sách quản trị (Xem / Sửa / Xóa) cho Tướng, Bond và Set Gear.
  - Kiểm duyệt & Vinh danh: Hiển thị trực quan thế trận Đội Thủ VS Đội Công giải mã, bộ lọc tìm kiếm và sắp xếp đa tiêu chí, khóa chống tự hạ quyền của Admin hiện tại, nút Xóa tài khoản qua RPC `admin_delete_user` và quản lý phân quyền thành viên.
- [x] **Chế Độ An Toàn SFW & Chuẩn Hóa Pre-Production:**
  - Thêm công tắc **"Chế độ An toàn (Ẩn ảnh Bond NSFW)"** trên `/settings` đồng bộ toàn cục qua `LanguageContext` (`localStorage`: `ark_hide_nsfw_bonds`), thay thế ảnh Bond nhạy cảm bằng icon trung tính + tên Class trên toàn hệ sinh thái.
  - Chuẩn hóa cột `author_id` cho `character_telemetry` ở cả client (`utils/supabase.ts`, `GVGCalculator.tsx`) và RLS (`database/supabase_rls_policies.sql`).
- [x] **Tăng Cường Bảo Mật & Tương Phản Sáng/Tối (White-box Hardening):**
  - Bổ sung HTTP Security Headers trong `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).
  - Áp dụng `sanitizeSafeUrl` và `sanitizeTextInput` chống XSS & URL injection trên toàn bộ biểu mẫu/modal.
  - Vá phân quyền RLS (`database/supabase_rls_policies.sql`) với trigger chống leo thang đặc quyền `profiles`, chống sửa chéo `counters`, bảo vệ `redeem_codes`, `game-assets` storage, và bật RLS cho `character_telemetry`.
  - Chuẩn hóa độ tương phản Light/Dark Mode trên toàn bộ ô nhập liệu, thẻ tướng kéo thả (`CharacterCard`), và trang Quản trị.
- [x] **Phân Quyền 4 Cấp RBAC, Song Ngữ Toàn Hệ Sinh Thái & Mobile Polish:**
  - Khóa quyền truy cập `/gvg` và thao tác **"Lưu Chiến Thuật"** chỉ cho `contributor` / `admin` (tại cả UI và Database RLS `is_contributor_or_admin()`); tài khoản `viewer` được bình chọn và dùng `/profile` / `/settings`; khách ẩn danh được nhắc đăng nhập Google qua Modal khi bấm bình chọn.
  - Phủ sóng song ngữ VI / EN 100% lên toàn bộ các trang (`/`, `/gvg`, `/codes`, `/leaderboard`, `/donate`, `/profile`, `/profile/[id]`, `/settings`) và thành phần tương tác qua `LanguageContext.tsx`.
  - Tối ưu hiển thị Mobile (`375px–430px`), loại bỏ tràn ngang và chuẩn hóa kích thước vùng chạm (`min-h-[38px]`/`40px+`).
- [x] **Tinh Chỉnh UX Toàn Hệ Thống & Vá Lỗi Kiểm Thử:**
  - Tạo component `UserAvatar` (`referrerPolicy="no-referrer"` + `onError` gradient fallback) và tự động đồng bộ Google `avatar_url` vào `profiles` qua `LanguageContext.tsx`.
  - Nâng cấp Bàn Chiến Thuật: hỗ trợ `TouchSensor` + `touch-none` trên mobile, kéo thả Swap vị trí cùng phe, khóa Bond/Gear cho Đội Phòng Thủ, và chặn chọn trùng tướng cùng phe kèm badge trạng thái trên `CharacterPicker`.
  - Thêm nút `Tính tốc GVG` trực tiếp trên danh sách giải pháp Meta Tier List; tái cấu trúc `/gvg` gom nhóm theo vòng Team trên / Team dưới, thêm thanh nút dưới vùng nhập liệu và hiển thị kết quả dạng thẻ dọc trên Mobile.
  - Vá lỗi lưu `character_telemetry` bằng cách loại bỏ trường `source` không tồn tại trong schema.
- [x] **Hoàn Thiện Pre-Production & Kiểm Soát Hiển Thị Dữ Liệu (Phase 4.9):**
  - Hợp nhất lưu toàn bộ nhập liệu & kết quả tính tốc độ 4 Tháp vào `localStorage` (`ark_gvg_calculator_state`) kèm cờ chống ghi đè khi chuyển trang.
  - Bổ sung Sub-tab **4. Duyệt Đóng Góp** (`public.donations`) và nâng cấp **2. Đội Thủ Trống** (hiển thị Người tạo & bộ chọn phạt điểm spam `penalty_points`) trong `AdminModerationTab`.
  - Quản lý `theme`/`setTheme` tập trung trong `LanguageContext.tsx` (`ark_theme`), loại bỏ hoàn toàn tình trạng nhấp nháy theme giữa Header và `/settings`.
  - Thêm nút bật/tắt `is_active` cho Tướng & Bond trong Admin CMS, lọc ẩn trên các bộ chọn người dùng, và xóa bỏ mock `TACTICAL_TAGS` fallback khi DB trống.
  - Chuẩn hóa tên `PvP Matchup`, sửa lỗi cắt chữ 3 tab của `GuideModal` trên Mobile, và gắn nhãn `Coming Soon` cho `SingleCounterTab`.
- [x] **Quản Lý Rarity, `sessionStorage` GVG & Hoàn Thiện Metadata (Phase 4.10):**
  - Thêm quản lý `rarity` (`5★`, `4★`, `3★`) trong `AdminMasterDataTab` (form Thêm/Sửa + nút chuyển nhanh trực tiếp trên thẻ) và đồng bộ hiển thị/lọc tới `CharacterPicker`, `CharacterCard`, `EquipmentModal`.
  - Xóa badge "Thực chiến" dưới ô nhập tướng địch ở `GVGCalculator.tsx` để cân đối hai cột; chuyển lưu tạm sang `sessionStorage` và reset sạch chỉ số/kết quả cũ khi bấm "Điền vào bảng".
  - Ẩn hoàn toàn khung **Gợi ý Build Meta** trong `EquipmentModal.tsx` khi nhân vật chưa có dữ liệu thực tế trên DB.
  - Chuẩn hóa tiêu đề `Ark Re:Code Web Hub` và cấu hình `icons` trong `app/layout.tsx`.
- [x] **Giao Diện Phẳng Sắc Nét & Tối Ưu Mobile 360px–430px (Phase 4.11):**
  - Dọn gọn Header Mobile (`Navbar.tsx`) ẩn nút `?` trên điện thoại (`h-14 px-3`), giữ đúng 4 phần tử cân đối.
  - Phẳng hóa toàn bộ hệ thống trang (`/`, `/gvg`, `/codes`, `/leaderboard`, `/donate`, `/profile`, `/profile/[id]`, `/settings`) với padding tràn viền `px-3`, góc bo gọn `8px–12px`, viền mảnh `1px` và đường kẻ ngang.
  - Chuẩn hóa 3 Tab Trang Chủ (`grid-cols-3`, `text-[11px] sm:text-sm`) chống cắt chữ `Meta Tier List` và căn đều 3 hàng nút lưới (`3-3-2`) trên `GVGMatchupTab.tsx`.
  - Hiển thị đủ 4 Tháp (`Tháp trên`, `Tháp giữa`, `Tháp dưới`, `Nhà chính`) dạng `grid-cols-2 sm:grid-cols-4`, gỡ bỏ khung lồng khung và căn đều nút hành động trên `GVGCalculator.tsx`.
- [x] **Giai đoạn 4.12 (Chuẩn Hóa Tiếng Việt, Avatar Tùy Chỉnh & 10x Điểm Thưởng):**
  - Sửa lỗi UUID khi tạo Tag mới trong Admin (`master_tags` tự sinh UUID, chuẩn hóa slug bằng `normalizeVietnamese`), áp dụng tìm kiếm tiếng Việt không dấu `matchesVietnameseSearch` toàn hệ thống và cấu hình font `latin` + `vietnamese`.
  - Hỗ trợ đổi Avatar tùy chỉnh (`getUserAvatar`) bằng cách nén ảnh `256x256px` WebP client-side upload lên Storage bucket `avatars`, dán URL trực tiếp hoặc khôi phục ảnh Google mặc định.
  - Cập nhật công thức thưởng 10x (`+20đ` / giải pháp, `+100đ` / vote) đồng bộ qua `calculateContributorPoints()`, UI hướng dẫn và View SQL `contributor_leaderboard`.
- [x] **Giai đoạn 4.13 (Thưởng Điểm & Vinh Danh Mạnh Thường Quân):**
  - Thêm công thức quy đổi `1.000đ donate = +50 điểm` (`calculateContributorPoints`), huy hiệu `Mạnh Thường Quân` / `Đại Mạnh Thường Quân` (`getSupporterBadge`) và viền avatar ánh vàng `ring-2 ring-amber-400`.
  - Liên kết `user_id` khi gửi donate, nâng cấp Bảng Vàng Tri Ân (`/donate`) hiển thị avatar + huy hiệu + điểm thưởng quy đổi, và thêm dropdown gắn `user_id` cho Admin tại `AdminModerationTab.tsx`.
  - Đồng bộ điểm donate và huy hiệu lên `/leaderboard`, `/profile`, `/profile/[id]`, `GuideModal.tsx` và view SQL `contributor_leaderboard` (`database/supabase_migration.sql` Mục 15).
- [x] **Giai đoạn 4.14–4.18 (Khung Hình Thoi Xoay Ngược Chiều, Đồng Tâm Viền Donor & Responsive Mobile Donate):**
  - Bổ sung `ark-diamond-cw`, `ark-diamond-ccw`, `ark-diamond-breathe` (`app/globals.css`) và căn đồng tâm tuyệt đối viền kim loại kép vàng kim cho Mạnh Thường Quân (`components/DecoratedAvatar.tsx`).
  - Tách bố cục Top 3 Responsive trên `/leaderboard`: Bục 3 cột dọc trên Mobile (`< md`), 3 thẻ ngang trên Desktop (`md:grid-cols-3`) kèm số thứ hạng chìm `01`/`02`/`03` và thanh nổi đáy chỉ hiện trên Mobile (`md:hidden`).
  - Chuyển thẻ Bảng Vàng Tri Ân (`/donate`) sang `flex-col sm:flex-row` chống đè chữ trên Mobile và căn giữa `DecoratedAvatar` ở mục Lời Nhắn Động Viên.
- [x] **Giai đoạn 4.19 (Vá Truy Vấn `matchups` & Dọn Dẹp Cấu Trúc Thư Mục Gốc):**
  - Xóa truy vấn fallback `.eq("defense_team", ...)` trên `matchups` trong `components/matchup/GVGMatchupTab.tsx`, chỉ tra cứu trùng lặp qua `matchup_hash` (giữ nguyên thuộc tính `defense_team` client-side ở Admin và `utils/supabase.ts`).
  - Tổ chức lại thư mục gốc: `database/` (`supabase_schema.sql`, `supabase_migration.sql`, `supabase_rls_policies.sql`), `docs/` (`ROADMAP.md`), `scripts/scrape_characters.py`, `data/characters.json`, `python_bot/` (`yolov8n.pt`, `runs/`), rút gọn `AGENTS.md`, xóa `CLAUDE.md` và cập nhật `.gitignore`.
- [x] **Giai đoạn 4.20 (Tinh Chỉnh Giao Diện & UX Gói 1):**
  - Xóa khung icon bên trái `ARK:RECODE` trên Header (`Navbar.tsx`) và ẩn hoàn toàn địa chỉ email khỏi Header dropdown + `/profile`.
  - Reset triệt để `strategyNote` và đóng khung ghi chú sau khi lưu hoặc bấm `Làm trống`, đồng thời chặn gửi ghi chú cũ khi khung đang đóng (`GVGMatchupTab.tsx`).
  - Bổ sung `formatShortCharName()` cắt tên tướng giữ phần đuôi (`...Lily Julia`) kèm `title` trên `CharacterCard`, `/profile`, `/profile/[id]` và `AdminModerationTab`.
  - Thêm `whitespace-nowrap` cho `BackButton` và dùng `flex-wrap` cho hàng tiêu đề bài chờ duyệt ở `AdminModerationTab` chống đè chữ trên Mobile.
- [x] **Giai đoạn 4.21 (Đại Tu Layout Bàn Chiến Thuật, Giải Mã & Modal Bond/Gear Gói 2):**
  - Ép `fetchCounters(true)` sau khi lưu bài mới trên `GVGMatchupTab.tsx` để danh sách giải mã cập nhật ngay lập tức không cần tải lại trang.
  - Sắp xếp ghim Bond `Top cộng đồng` và `Meta` lên đầu danh sách trong `EquipmentModal.tsx`, cho phép bấm chọn trực tiếp pill Build Meta và thu gọn phần đầu modal trên Mobile.
  - Gỡ cuộn lồng nhau ở `CounterList.tsx` & `app/page.tsx`, đặt `CharacterPicker` sticky trên Desktop, gom nút phụ trên Mobile thành menu `Thao tác ▾`, ẩn nhãn `Thủ/Công` trên Arena 4v4 Mobile (`DroppableSlot.tsx`), gọn hóa chân thẻ giải mã và thêm nút nhảy nhanh `Bàn đấu` / `Giải mã`.
- [x] **Giai đoạn 4.22 (Sửa Bài Giải Mã, Lọc/Sắp Xếp User, Mở Khóa Tính Tốc GVG Cho Viewer & Vá UI Meta Tier List — Gói 3):**
  - Bổ sung luồng `/?edit=<counterId>` từ `/profile`, `CounterList` và `Meta Tier List` nạp ngược lên Bàn Chiến Thuật, khóa Đội Thủ và `UPDATE` trực tiếp `counters` + `team_members` phe công để bảo toàn 100% lượt thích & điểm xếp hạng; cập nhật RLS `team_members`.
  - Thêm bộ lọc tìm kiếm & sắp xếp phía User tại `/profile` (tab *Bài giải mã của tôi*), `Meta Tier List` và `CounterList`.
  - Mở khóa toàn bộ công cụ **Tính Tốc GVG** (`/gvg`) cho mọi tài khoản đã đăng nhập (`Viewer`, `Contributor`, `Admin`), giữ lời mời đăng nhập miễn phí cho khách vãng lai.
  - Sửa lỗi cắt 2 đầu tên tướng (`...Lily Julia`) trên `CharacterCard` và nâng độ sáng chữ/viền Dark Mode cho các Tag chiến thuật mã màu tối/xám (`Khắc Chế`).
- [x] **Giai đoạn 4.23 & 4.24 (`CustomSelect`, Hồ Sơ Đồng Bộ Gọn & `BackToTopButton` — Gói 3.5):**
  - Xây dựng `CustomSelect.tsx` và `BackToTopButton.tsx` dùng chung; tách `ProfileOverviewCard` & `ProfileCountersSection` dùng chung cho `/profile` và `/profile/[id]`, chống giật auth khi chuyển tab và phân trang 15 mục cho Meta Tier List & Hồ sơ.
- [x] **Giai đoạn 4.25 (Bộ Lọc, Sắp Xếp, Phân Trang & Thống Kê Admin Toàn Diện — Gói 4):**
  - Nâng cấp `CustomSelect.tsx` render qua React Portal (`createPortal`) tự tính hướng mở lên trên khi sát đáy, loại bỏ 100% thẻ `<select>` mặc định ở khu vực Admin.
  - Bổ sung lọc, sắp xếp đa tiêu chí, bộ đếm động + nút `Đặt lại`, gỡ cuộn lồng cố định, phân trang (`24` Tướng/Bond, `15` Counter), `loading="lazy"` và `BackToTopButton` cho `AdminMasterDataTab` & `AdminModerationTab`, cùng dải thống kê cơ cấu thành viên (`Admin • Contributor • Viewer`).
  - Hoàn thiện UX/UI `/admin`: thu gọn header & form thêm mới (Tướng/Bond/Gear/Tag), sửa Tag card không vỡ chữ, nâng cấp `AdminTelemetryTab` (`formatShortCharName`, sort `CustomSelect`, phân trang 15 mục), lưới Arena 4 cột cho Counter Moderation, Thẻ thành viên dọc trên Mobile và phân tầng cảnh báo mở trên điện thoại cho 2 tab nhập liệu nặng.
- [x] **Tính năng Cộng đồng "Thử Thách" — Giai đoạn 5A (Nền Tảng DB, Trang `/challenges`, Tạo Kèo & `+1 Cần Giải`):**
  - Tạo bảng `system_settings` (`challenge_config`), `challenges`, `challenge_boosts` và 2 RPC `create_challenge` / `close_own_challenge` (`database/migration_challenges_5a.sql`).
  - Ra mắt trang `/challenges`, tích hợp badge đếm mở trên `Navbar`, thanh nhắc & Modal Đăng Thử Thách trên Bàn Chiến Thuật (`GVGMatchupTab`, `CounterList`), `ScoringRulesModal` dùng chung, tối ưu Mobile Bảng Xếp Hạng và vá lỗi dấu `+` ở Admin.
- [x] **Tính năng Cộng đồng "Thử Thách" — Giai đoạn 5B:**
  - Hoàn thiện luồng phá giải `/?challenge=<id>` trên Bàn Chiến Thuật (`app/page.tsx`, `GVGMatchupTab.tsx`), khóa Đội Thủ, hiển thị Banner Thử Thách và gọi RPC `resolve_challenge` tính thưởng `x2`/`x3`.
  - Đồng bộ `challenge_bonus_points` lên `/leaderboard`, `/profile`, `/profile/[id]`, tinh gọn UI `ScoringRulesModal`, đổi danh xưng `Chiến Lược Gia` và xóa Tab trùng trong `GuideModal`.
  - Ra mắt Sub-tab Admin `4.3 Thử Thách & Cấu Hình` (`AdminModerationTab.tsx`) chỉnh cấu hình động `challenge_config` và xóa/phạt spam qua RPC `admin_delete_challenge` (`database/migration_challenges_5b.sql`).
- [ ] **Trang Chi Tiết Tướng (`/character/[id]`):** Thống kê tỷ lệ xuất hiện (Pick Rate), Top Bond, Top Gear và các tướng thường đi cặp (Synergy) dựa trên dữ liệu thực tế của toàn hệ thống.
