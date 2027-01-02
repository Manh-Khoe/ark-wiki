# 🧠 ARK RE:CODE WEB HUB — AI CORE MEMORY & ARCHITECTURAL INSTRUCTIONS

Tài liệu này đóng vai trò là **"Bộ nhớ cốt lõi" (AI Context Management)** bất di bất dịch cho mọi AI Assistant và lập trình viên tham gia phát triển dự án **Ark Re:Code Web Hub**. Mọi thay đổi mã nguồn trong tương lai BẮT BUỘC phải tuân thủ nghiêm ngặt các quy tắc dưới đây.

---

## 🎯 QUY TẮC BẮT BUỘC: SURGICAL FIX & CHỐNG HỒI QUY
1. **1 Lượt = 1 Vấn Đề (Atomic Scope):** Chỉ sửa đúng lỗi/tính năng được yêu cầu. Tuyệt đối KHÔNG tự ý "tiện tay" tối ưu layout, đổi nguồn ảnh/icon, đổi thuật ngữ hay chỉnh sửa file không liên quan.
2. **Cấm đổi nguồn dữ liệu đang chạy tốt:** Không tự ý thay URL ảnh/icon từ DB sang file cục bộ hoặc sửa logic lọc dữ liệu khi không được yêu cầu trực tiếp.
3. **Đóng băng `utils/gvgMath.ts`:** Không sửa bất kỳ dòng nào trong file này.
4. **Kiểm tra diff trước khi commit:** Luôn chạy `git diff --stat` để xác nhận danh sách file thay đổi chỉ nằm đúng trong phạm vi được giao.

---

## 🚫 1. NGUYÊN TẮC BẢO TOÀN CSS & CẤU TRÚC GIAO DIỆN
- **Tuyệt đối không tự ý xóa hoặc làm hỏng các class CSS cấu trúc**:
  - `flex`, `grid`, `col-span-*`, `gap-*`
  - `overflow-y-auto`, `overflow-hidden`, `overscroll-contain`
  - `z-index` (ví dụ: `z-10`, `z-30`, `z-40`, `z-50`)
- Mọi thay đổi về layout phải được thảo luận hoặc yêu cầu rõ ràng từ người dùng.
- **Không dùng `sticky`** cho vùng Sa bàn bên trong cột cuộn độc lập (Split-Pane).

---

## ⚡ 2. THUẬT TOÁN CHUẨN HÓA ĐỘI HÌNH (`generateMatchupHash`)
- **Quy tắc duy nhất**: Bỏ qua hoàn toàn khái niệm vị trí hoặc chia tuyến (`frontLine` / `backLine`).
- **Quy trình sinh hash**:
  1. Nhận vào mảng danh sách tướng (`teamArray`).
  2. Lọc bỏ hoàn toàn các phần tử rỗng, `null`, `undefined` hoặc chuỗi rỗng `""`.
  3. Chuẩn hóa tên tướng về chữ thường (`trim().toLowerCase()`).
  4. Sắp xếp danh sách tên tướng theo bảng chữ cái A-Z (`sort()`).
  5. Ghép các tên lại với nhau bằng dấu gạch ngang (`join('-')`).
- **Ví dụ quy chuẩn**:
  - `["Chloe", "Aoi", "Lily"]` ➔ `"aoi-chloe-lily"`
  - `["Lily", "", "Chloe", "Aoi"]` ➔ `"aoi-chloe-lily"`
  - `["Shani", "Feliz", "Noclyn"]` ➔ `"feliz-noclyn-shani"`
- Cả luồng lưu lên Supabase (`matchups.matchup_hash`) và luồng tự động tra cứu (`fetchCounters`) ĐỀU phải dùng chung thuật toán này.

---

## ⚔️ 3. QUY CHUẨN CHẾ ĐỘ TRẬN ĐẤU (GVG vs ARENA)
- **Chế độ GVG**:
  - Mỗi bên hiển thị chính xác **3 ô** (`<DroppableSlot>`): 3 ô Địch (`Thủ 1`, `Thủ 2`, `Thủ 3`) và 3 ô Ta (`Công 1`, `Công 2`, `Công 3`).
  - Grid: `grid-cols-3`.
- **Chế độ Arena**:
  - Mỗi bên hiển thị chính xác **4 ô** (`<DroppableSlot>`): 4 ô Địch (`Thủ 1` đến `Thủ 4`) và 4 ô Ta (`Công 1` đến `Công 4`).
  - Grid: `grid-cols-4`.
- **Không dùng logic khóa ô (`disabled={true}`)**:
  - Số ô render trên màn hình luôn đúng bằng số ô quy định của mode.
  - Xóa bỏ các văn bản thừa như đếm hệ ("Địch (3/3): 1 Quang...") hay chú thích vị trí ("Tuyến sau Buff 50% Res").
- **Tự động đồng bộ State khi chuyển đổi Mode**:
  - Chuyển sang **GVG**: Cắt giảm mảng `enemyTeam` và `allyTeam` về đúng 3 phần tử (`.slice(0, 3)`).
  - Chuyển sang **Arena**: Mở rộng mảng `enemyTeam` và `allyTeam` thành 4 phần tử (bổ sung `null` nếu cần).
- **Khởi tạo State rỗng mặc định (Clean Initial State)**:
  - Khi người dùng mới vào trang, toàn bộ các slot trên Sa bàn (`enemyTeam`, `allyTeam`) và tab Đơn Mục Tiêu (`targetCharacter`, `strongCounters`, `weakCounters`) phải ở trạng thái rỗng hoàn toàn (`null`), tuyệt đối không hardcode tướng mẫu vào initial state.

---

## 🖥️ 4. BỐ CỤC CHIA CỘT ĐỘC LẬP (SPLIT-PANE LAYOUT)
- **Trên màn hình Desktop (`lg` trở lên)**:
  - Chia làm 2 cột độc lập song song:
    - **Cột Trái (Chiếm 60% - 70%)**: Chứa Sa bàn tác chiến (`GVGMatchupTab`) và Danh sách kết quả giải mã (`CounterList`). Có thanh cuộn dọc riêng biệt `overflow-y-auto overscroll-contain` với chiều cao giới hạn `h-[calc(100vh-100px)]`.
    - **Cột Phải (Chiếm 30% - 40%)**: Chứa Kho tướng (`CharacterPicker`). Có thanh cuộn dọc riêng biệt `overflow-y-auto overscroll-contain`, chiều cao bằng cột trái `h-[calc(100vh-100px)]`.
- **Trên màn hình Mobile (< `lg`)**:
  - Tự động chuyển thành xếp chồng (stack) từ trên xuống dưới, cuộn tự nhiên theo thân trang.

---

## 🧊 5. NGUYÊN TẮC HYBRID DATA & MODULE ĐÓNG BĂNG
1. **Hybrid Data Model**:
   - Supabase Database chỉ lưu chuỗi Tên nhân vật (Name).
   - Frontend tự động lookup thông tin chi tiết (ảnh avatar, hệ, role, sao) thông qua `data/characters.json` / `REAL_CHARACTERS`.
2. **Đóng Băng Module Tính Tốc GVG**:
   - `utils/gvgMath.ts` và `components/GVGCalculator.tsx` là các module tính toán Monte Carlo hoàn thiện, tuyệt đối **KHÔNG ĐƯỢC CHỈNH SỬA**.

---

## 🎨 6. QUY TẮC UI/UX CHI TIẾT
1. **Kéo Thả & Thẻ Tướng Tĩnh (`isDraggable` & `DragOverlay`)**:
   - Khi kéo thẻ (`isDragging === true`), thẻ gốc ĐỨNG IM tại chỗ (không áp dụng `transform`), chỉ chuyển sang `opacity-50` để giữ chỗ trong Grid, không làm các thẻ khác dồn lên và không gây phình layout / sinh thanh cuộn.
   - Bản sao bay theo chuột được render bởi `<DragOverlay>` đặt ở Root cao nhất bên ngoài mọi container có scrollbar (`overflow-y-auto`, `overflow-x-auto`).
   - Mọi danh sách xem trước kết quả (`CounterList`, `MetaTierListTab`) bắt buộc truyền `isDraggable={false}` để thẻ không bị trôi theo khi kéo thả trên Sa bàn.
2. **Ghi Chú Chiến Thuật (Strategy Note)**:
   - State khởi tạo luôn là chuỗi rỗng: `useState("")`.
   - Text mẫu chỉ đặt trong `placeholder`, không lưu text mẫu vào database nếu người dùng không nhập.
   - Vùng nhập liệu và hiển thị text phải đảm bảo độ tương phản cao ở Dark Mode (`dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400`).
3. **Thẻ Meta Tier List Tinh Gọn, Đa Giải Pháp & Real Data**:
   - Sử dụng 100% dữ liệu thực tế từ Supabase (bảng `matchups`, `counters` và `team_members`), lọc trực tiếp theo mode (`gvg` hoặc `arena`), tuyệt đối không dùng mock data tĩnh.
   - Tỷ lệ giữ tháp được tính từ dữ liệu thực tế: `wins / (wins + losses)` (nếu chưa có trận nào thì mặc định 0%).
   - Render thẻ tướng bằng `CharacterCard` kèm đầy đủ dữ liệu trang bị `{ character, bond, gears }` và `isDraggable={false}`, giúp hiển thị trọn vẹn mini-badge của Bond và rich hover Tooltip như trên Sa bàn.
   - Hiển thị theo thứ hạng (`#1`, `#2`) kèm badge tinh gọn (`Meta`, `Phổ Biến`, `Cộng đồng`, `GVG` / `Arena`).
   - Khu vực "Xem counter" (Expanded Row): Áp dụng bố cục đa giải pháp (map qua mảng `counters`). Phía dưới mỗi khối hiển thị thông tin tác giả `Đóng góp bởi: [Avatar] [display_name]` (hoặc "Thành viên cộng đồng" nếu trống) từ bảng `public.profiles` và cụm thống kê tĩnh `[👍 Hữu ích: {votes}]`.
   - Sử dụng `flex-1 min-w-0 truncate` để đảm bảo không vỡ layout trên mọi độ phân giải.

---

## 🛡️ 7. HỆ THỐNG BOND & GEAR (TRANG BỊ)
1. **Quy Tắc Thuật Ngữ (Terminology)**:
   - TUYỆT ĐỐI giữ nguyên "Bond", "Gear", và giữ nguyên mô tả Effect bằng tiếng Anh.
   - Không dịch ra "Ký ức đồng hành" hay "Bộ trang bị". Tiêu đề Modal chỉ là "Thiết lập Bond & Gear".
2. **Cấu Trúc Dữ Liệu Slot & State**:
   - Mỗi slot trên Sa bàn hỗ trợ cấu trúc mở rộng:
     ```typescript
     interface SlotCharacter {
       name: string;
       bond: string | null;  // ID của bond (ví dụ 'bond-blissful-moment')
       gears: string[];      // Mảng ID các set gear (ví dụ ['gear-speed', 'gear-critical'])
     }
     ```
   - Tương thích ngược: Hệ thống tự động nhận cả chuỗi string (tên tướng) lẫn object `SlotCharacter`.
3. **Quy Tắc Matchup Hash Bất Biến (Hash Invariance)**:
   - Thuật toán `generateMatchupHash` bóc tách thuộc tính `.name` từ object (hoặc dùng chuỗi string), lọc rỗng, sort A-Z và join('-').
   - **Mã hash ĐỀ BÀI HOÀN TOÀN KHÔNG ĐỔI** dù có trang bị Gear/Bond hay không, đảm bảo người dùng tra cứu theo tướng vẫn tìm thấy mọi biến thể chiến thuật của cộng đồng.
4. **Hiển Thị Hybrid Data & Tối Giản Mini-Badge trên CharacterCard**:
   - Thẻ tướng `CharacterCard` **CHỈ render duy nhất 1 mini-badge của Bond** ở góc dưới bên trái (`bottom-1 left-1`). Ẩn hoàn toàn mini-badge của Gear để chống rối mắt.
   - **Xóa bỏ icon cài đặt** bên cạnh tên/thẻ. Thao tác mở modal "Thiết lập Bond & Gear" được kích hoạt trực tiếp khi click vào thẻ tướng trên Sa bàn.
   - **Xóa bỏ thuộc tính `title` thuần**: Thay thế bằng **Rich Hover Tooltip** qua React Portal (`createPortal`) render trực tiếp vào `document.body` với `z-[99999]`, loại bỏ hoàn toàn lỗi cắt xén do container `overflow-y-auto` và đâm xuyên stacking context. State hover (`isHovered`) được cô lập 100% trong từng thẻ (không dùng CSS `group-hover` của component cha). Nội dung Tooltip siêu tinh gọn (Lean UI): Gear được render inline dạng hàng ngang (`flex flex-row` ghép icon liền kề nhau và nối chuỗi tên như "Speed Critical"), ẩn bỏ text Effect và các chữ thừa "(X pieces)" để Tooltip luôn nhỏ gọn và đồng bộ 100% giữa trạng thái "Đã lắp" và "Gợi ý".
5. **Quy Chuẩn Modal Trang Bị (`EquipmentModal`)**:
   - Chỉ mở khi click vào thẻ tướng trên Sa bàn (không mở ở Kho tướng bên phải).
   - Bộ đếm mảnh Gear (Slots Tracker): Tối đa 6 slots. Set 4 món cộng 4 slots, Set 2 món cộng 2 slots. Nếu `gear.requires > remainingSlots`, tự động vô hiệu hóa (`disabled`) lựa chọn.
   - Bộ lọc Bond: Chỉ hiển thị các Bond trùng Class với nhân vật hoặc thuộc nhóm chung ("Any"). Tối đa 1 Bond.
   - Cung cấp nút Reset Gear và Xác nhận để cập nhật trực tiếp vào slot tương ứng.

---

## 🗄️ 8. KIẾN TRÚC DATABASE QUAN HỆ & MASTER DATA (SUPABASE SCHEMA V2)
1. **Bảng Master Data Tĩnh**:
   - `master_characters`: `id`, `name` (unique), `element`, `role`, `avatar_url`, `detail_url`.
   - `master_bonds`: `id`, `name`, `class`, `thumbnail_url`.
   - `master_gears`: `id`, `name`, `requires`, `icon`, `local_icon`, `effect`.
   - Toàn bộ dữ liệu được quản trị qua script `scripts/seed_master_data.py` và file `database/supabase_migration.sql`.
2. **Tái Cấu Trúc Bảng Sa Bàn (Relational Migration)**:
   - `matchups`: Lưu trữ `id`, `matchup_hash`, `mode`, `season_id` (mặc định 'S1'), `author_id` (UUID tác giả). Đã loại bỏ cột JSON `defense_team`.
   - `counters`: Lưu trữ `id`, `matchup_id`, `author_id` (UUID tác giả), `note`, `votes`, `wins`, `losses`. Đã loại bỏ cột JSON `counter_team`.
   - `team_members`: Bảng quan hệ trung gian 1-N:
     + `id` (uuid, PK)
     + `parent_id` (uuid) -> Khóa ngoại trỏ tới `matchups.id` hoặc `counters.id`.
     + `team_type` (text) -> 'defense' hoặc 'offense'.
     + `slot_index` (int) -> 1, 2, 3, 4.
     + `character_name` (text) -> Tên nhân vật.
     + `bond_id` (text) -> ID của Bond trang bị.
     + `gears` (text[]) -> Mảng chứa ID các set Gear kích hoạt.
3. **Quy Trình Sync Frontend**:
   - Khi Insert: Insert bản ghi cha (`matchups` hoặc `counters`) trước kèm `author_id: user.id` để nhận `id`, sau đó insert danh sách slot tương ứng vào `team_members` kèm `parent_id`.
   - Khi Fetch: Lấy danh sách record cha, đồng thời query bảng `team_members` theo `in('parent_id', parentIds)` và tái cấu trúc thành mảng `SlotCharacter[]` qua helper `reconstructTeamFromMembers`.
4. **Quy Chuẩn Database (SQL) & Idempotent RLS**:
   - **QUY TẮC IDEMPOTENT RLS**: Khi viết script cập nhật RLS Policies (`.sql`), BẮT BUỘC phải luôn có lệnh `DROP POLICY IF EXISTS "Tên Policy Chính Xác" ON table_name;` ngay trước lệnh `CREATE POLICY`. Tên policy ở lệnh DROP và CREATE phải khớp nhau 100% từng chữ cái để tránh lỗi `already exists` làm sập quá trình migration.

---

## 🔐 9. HỆ THỐNG XÁC THỰC GOOGLE OAUTH & BẢO VỆ DỮ LIỆU
1. **Google OAuth State Management**:
   - Quản lý phiên đăng nhập qua `supabase.auth.onAuthStateChange` và `supabase.auth.getSession()`.
   - Navbar (`Navbar.tsx`) hiển thị nút `[G] Đăng nhập bằng Google` khi chưa đăng nhập; hiển thị avatar, tên người dùng và nút Đăng xuất khi đã đăng nhập (hỗ trợ cả desktop lẫn mobile drawer).
2. **Khóa Đóng Góp Đội Hình (Feature Gating)**:
   - Khi `user` là `null`, nút "Lưu Chiến Thuật" bị vô hiệu hóa (`disabled`, mờ đi `opacity-60 cursor-not-allowed`) và đổi label thành `🔒 Đăng nhập để Lưu`.
   - Bắt buộc kiểm tra `user` trước khi gửi request insert lên Supabase, tự động gán `author_id: user.id` vào các bản ghi `matchups` và `counters`.
3. **Chính Sách RLS (Row Level Security)**:
   - Quản trị tại `database/supabase_rls_policies.sql`.
   - SELECT: Cho phép tất cả người dùng (public / anon + authenticated) đọc dữ liệu `matchups`, `counters`, `team_members`, `profiles`, `user_votes` và master data.
   - INSERT: Chỉ cho phép người dùng có `auth.role() = 'authenticated'` thêm mới, liên kết toàn vẹn quan hệ giữa `team_members` và `matchups` / `counters`.
4. **Hệ Thống Bình Chọn Tương Tác (Toggle Upvote)**:
   - Bảng `user_votes`: `id`, `user_id`, `counter_id`, `vote_type`.
   - Logic: Khi người dùng bấm "Hữu ích":
     + Nếu chưa đăng nhập: Bật toast thông báo yêu cầu đăng nhập.
     + Nếu đã đăng nhập: Kiểm tra xem user đã vote chưa. Chưa có -> INSERT `vote_type = 1`; Đã có -> DELETE bản ghi (hủy vote).
     + Tự động cập nhật Optimistic UI và đồng bộ số vote thực tế vào `counters.votes`.
     + Nút hiển thị màu chủ đạo nổi bật kèm text "Đã thích" khi user đã vote.

---

## 📱 10. QUY CHUẨN LAYOUT, RESPONSIVE & THUẬT NGỮ (UI RESTRUCTURING)
1. **Quy Chuẩn Thuật Ngữ (Terminology)**:
   - Toàn bộ giao diện người dùng sử dụng thuật ngữ **"Bàn Chiến Thuật"** (thay thế hoàn toàn cho từ "Sa bàn").
   - Giữ nguyên các thuật ngữ tiếng Anh: "Bond", "Gear".
2. **Khung Layout Chuẩn (Standard Page Container)**:
   - Toàn bộ nội dung chính của các trang (Dashboard, GVG, Matchup, Leaderboard, Profile, Settings, Donate) và Navbar/Footer phải được bọc trong container chuẩn:
     `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`
   - Đảm bảo độ thẳng lề và độ đồng nhất giao diện trên mọi độ phân giải màn hình.
3. **Navbar & Dropdown Menu Cá Nhân**:
   - Navbar tinh gọn giữ đúng 4 link điều hướng chính trên Desktop: `Dashboard` (`/`), `Tính Tốc GVG` (`/gvg`), `Khắc Chế & Meta` (`/matchup`), `Bảng Xếp Hạng` (`/leaderboard`).
   - Cụm người dùng: Mobile chỉ hiển thị Avatar tròn nhỏ (`w-8 h-8 rounded-full`). Khi click vào Avatar, mở **Dropdown Menu** chứa các liên kết: `Hồ sơ cá nhân (/profile)`, `Cài đặt & Giao diện (/settings)`, `Ủng hộ dự án (/donate)`, toggle `Dark/Light Mode`, và nút `Đăng xuất`.
   - Nút icon `[?]` mở Hướng dẫn sử dụng Hub dạng Modal nhanh.
4. **Responsive Mobile Bàn Chiến Thuật (`app/matchup/page.tsx` & `GVGMatchupTab.tsx`)**:
   - **Sub-tabs**: Dùng `flex overflow-x-auto whitespace-nowrap` bọc ngoài để các tab (`GVG Matchup`, `Đơn Mục Tiêu`, `Meta Tier List`) nằm trên 1 hàng ngang cuộn được trên mobile, không bị nhảy dòng vỡ chữ.
   - **Ẩn Kho Tướng trên Mobile**: Cột `CharacterPicker` bên dưới bàn chiến thuật có class `hidden lg:flex` để tránh trùng lặp và tiết kiệm diện tích màn hình nhỏ.
   - **Bottom Sheet Drawer Chọn Tướng**: Khi chạm vào bất kỳ ô trống nào của đội hình trên mobile, hiển thị Bottom Sheet trượt từ dưới lên chứa thanh tìm kiếm, bộ lọc hệ/sao và lưới tướng.
   - **Auto-Advance Focus**: Sau khi chọn 1 tướng từ Bottom Sheet, hệ thống tự động điền vào ô đó và tự động nhảy focus sang ô trống tiếp theo trong đội hình. Khi đội hình đã đủ tướng (3 tướng cho GVG, 4 tướng cho Arena), tự động đóng Drawer.

---

## 🏷️ 11. HỆ THỐNG TAG CHIẾN THUẬT (TACTICAL TAGS)
1. **Danh Sách 6 Tag Chuẩn (`TACTICAL_TAGS`)**:
   - `Dễ mất kiếm đỏ` (rose - đỏ)
   - `Cần Check Gear` (amber - vàng)
   - `Farm vé vàng an toàn` (emerald - xanh lá)
   - `Dành cho Core Team` (purple - tím)
   - `Mục tiêu dọn dẹp` (sky - xanh dương)
   - `Phụ thuộc Speed` (orange - cam)
2. **Quy Tắc Tách Bạch Đội Thủ vs Đội Công**:
   - Khi người dùng bấm "Lưu Chiến Thuật" trên Bàn Chiến Thuật (`GVGMatchupTab.tsx`), mảng `tags` **CHỈ lưu vào bảng `counters` (giải pháp công)**, TUYỆT ĐỐI KHÔNG lưu hoặc ghi đè `tags` vào bảng `matchups` (đội hình thủ).
3. **Hiển Thị & Lọc Theo Tag (`MetaTierListTab.tsx`)**:
   - **Thẻ Đội Thủ**: Hiển thị danh sách `tags` của **giải pháp công Top #1** (giải pháp có nhiều vote nhất).
   - **Badge Farm An Toàn**: Nếu đội thủ có ít nhất 1 giải pháp công (ở bất kỳ thứ hạng nào) mang tag `Farm vé vàng an toàn`, hiển thị thêm badge phụ nhỏ `✨ Có bài Farm an toàn` bên cạnh.
   - **Thẻ Giải Pháp Counter**: Hiển thị đầy đủ Badge Tag của từng giải pháp trong phần mở rộng "Xem counter".
   - **Bộ Lọc Tag**: Thanh lọc dạng nút cuộn ngang bên dưới thanh tìm kiếm lọc các đội hình thủ có ít nhất 1 giải pháp công bên trong chứa tag đang được chọn.

---

## 🏆 12. HỆ THỐNG DANH HIỆU 20 CẢNH GIỚI TU TIÊN, BẢNG XẾP HẠNG & HỒ SƠ CÁ NHÂN (PHASE 3)
1. **Hệ Thống 20 Cảnh Giới Tu Tiên (Cultivation Realms)**:
   - File định nghĩa & helper dùng chung: `utils/supabase.ts` (`RANK_TIERS`, `getUserRankTitle()`, `getUserRankBadgeClass()`, `getUserRankInfo()`).
   - Công thức quy đổi điểm: **1 giải pháp = +20đ • 1 lượt thích = +100đ • 1.000đ donate = +50đ** (`calculateContributorPoints()` trong `utils/supabase.ts`, giữ nguyên 20 mốc `RANK_TIERS`).
   - **20 Mốc Cảnh Giới Tu Tiên**:
     + Dưới 500đ: **Phàm Nhân**
     + Từ 500đ: **Kim Đan**
     + Từ 1.000đ: **Nguyên Anh**
     + Từ 1.500đ: **Hóa Thần**
     + Từ 2.000đ: **Luyện Hư**
     + Từ 3.000đ: **Hợp Thể**
     + Từ 4.000đ: **Đại Thừa**
     + Từ 5.000đ: **Phi Thăng**
     + Từ 6.000đ: **Chân Tiên**
     + Từ 8.000đ: **Huyền Tiên**
     + Từ 10.000đ: **Kim Tiên**
     + Từ 12.000đ: **Đại La Kim Tiên**
     + Từ 15.000đ: **Chuẩn Đế**
     + Từ 20.000đ: **Chí Tôn**
     + Từ 30.000đ: **Thiên Tôn**
     + Từ 50.000đ: **Thánh Nhân**
     + Từ 80.000đ: **Đạo Tổ**
     + Từ 150.000đ: **Hỗn Độn Cảnh**
     + Từ 250.000đ: **Đế Cảnh**
     + Từ 1.000.000đ: **Đạp Thiên Đế Cảnh**
   - **Thanh Tiến Độ Tu Tiên (Cultivation Progress Bar)**: Hiển thị trên `/profile` và `/profile/[id]` phản ánh số điểm cần để đột phá mốc kế tiếp và phần trăm tiến độ.
   - **Ưu tiên Custom Title**: Nếu tài khoản được Admin cấp `custom_title` trong database `profiles.custom_title`, hệ thống ưu tiên hiển thị `custom_title` trước danh hiệu bậc điểm tự động.
2. **Trang Bảng Xếp Hạng (`/leaderboard`)**:
   - Xóa bỏ 100% dữ liệu mock tĩnh. Fetch trực tiếp từ SQL View `contributor_leaderboard` của Supabase, sắp xếp giảm dần theo `total_points`.
   - **Bục Vinh Danh Top 3**:
     + Mobile (< 768px): Xếp 3 thứ hạng trên cùng 1 hàng ngang dạng bục (Top 1 nhô cao viền vàng ở giữa, Top 2 bên trái, Top 3 bên phải).
     + Desktop (md:): Hiển thị 3 thẻ Top 1–3 chi tiết trong grid 3 cột.
   - **Bảng Tổng Sắp**: Chỉ hiển thị từ Hạng #4 trở đi (không lặp lại Top 1–3).
   - **Thanh Vị Trí Cá Nhân (My Rank Bar)**: Hiển thị thứ hạng của người dùng hiện tại cả ở banner dưới tiêu đề và thanh ghim nổi linh hoạt (`sticky bottom-3 z-30`).
3. **Quy Tắc Chặn Tự Vote & Chống Trùng Lặp Đội Hình**:
   - **Chặn Tự Vote**: Tại `CounterList` và `MetaTierListTab`, nếu `currentUser.id === counter.author_id` thì thay nút bấm bằng badge tĩnh `Bài của bạn • {votes} 👍`. Hàm `toggleCounterVote` trong `utils/supabase.ts` cũng chặn trả về lỗi `SELF_VOTE_BLOCKED` nếu user cố gắng tự vote.
   - **Chống Trùng Lặp**: Tại `GVGMatchupTab`, trước khi lưu chiến thuật, hệ thống kiểm tra nhanh cả ở bộ nhớ tạm cục bộ lẫn trong database: nếu đội hình thủ đã có giải pháp công với đúng 3 tướng giống nhau (không phân biệt thứ tự qua `generateMatchupHash`) thì hiển thị cảnh báo toast `"Đội hình giải mã này đã tồn tại trên hệ thống!"` và chặn lưu trùng.
4. **Trang Hồ Sơ Cá Nhân (`/profile`) & Hồ Sơ Công Khai (`/profile/[id]`)**:
   - Tra cứu và hiển thị chỉ số thực tế của người dùng từ SQL View `contributor_leaderboard`.
   - `/profile`: Cung cấp form cập nhật trực tiếp `ingame_name`, `guild_name`, `player_id`, và `bio` vào bảng `profiles` với Optimistic Feedback và Toast thông báo trạng thái.
   - `/profile/[id]`: Trang xem thông tin công khai của bất kỳ thành viên nào (truy vấn theo UUID). Hiển thị bục thông tin cá nhân, `PlayerIdBadge`, 4 thẻ chỉ số cống hiến, thanh tiến độ tu tiên, và toàn bộ các giải pháp Counter mà thành viên đó đã đóng góp kèm đội hình thủ/công chi tiết.
   - **Liên kết điều hướng**: Click vào Avatar hoặc Tên người đóng góp tại Top 3 / Bảng tổng sắp `/leaderboard`, thẻ Counter ở `MetaTierListTab` và `CounterList` sẽ điều hướng sang `/profile/[id]`.
5. **Trang Cài Đặt & Giao Diện (`/settings`)**:
   - Tùy chọn Theme (Sáng/Tối/Hệ thống) được đồng bộ hai chiều: Cập nhật `next-themes` (lưu tại `localStorage`) và tự động lưu vào trường `preferences` (JSONB: `{ "theme": "..." }`) trong bảng `profiles` khi người dùng đã đăng nhập.
6. **Bộ Thành Phần Giao Diện Tiện Ích (`components/ui/`)**:
   - `BackButton.tsx`: Nút "Quay lại" gọn nhẹ sử dụng `useRouter().back()` kèm fallback an toàn, tích hợp trên `/profile`, `/profile/[id]`, `/settings`, `/donate`.
   - `PlayerIdBadge.tsx`: Thẻ hiển thị monospace `#143467717`. Khi hover/active hiện pill nổi `[📋 Copy]`, khi click sao chép UID gốc (không chứa dấu `#`) và đổi trạng thái thành `[✓ Đã chép]` trong 1.5s.
7. **Tối Ưu Responsive Mobile Cho Leaderboard & Profile**:
   - `/leaderboard`: Màn hình lớn dùng `<table>` (`hidden md:block`); Mobile (`block md:hidden`) chuyển sang danh sách Thẻ Ngang (Stacked Cards) gọn gàng chống tràn viền và không bẻ chữ xấu.
   - `/profile` & `/profile/[id]`: Bọc header trong `flex-col sm:flex-row`, lưới thống kê chia `grid-cols-2 lg:grid-cols-4` cân đối.

---

## 🔒 13. BẢO VỆ QUYỀN RIÊNG TƯ GOOGLE ACCOUNT & TRANG ỦNG HỘ ZYPAGE (PHASE 3.1)
1. **Quy Tắc Ẩn Tên Thật Google & Ưu Tiên Tên In-Game (`getPublicDisplayName`)**:
   - **Mục tiêu**: Tuyệt đối không hiển thị tên thật của người dùng lấy từ tài khoản Google OAuth (`display_name`) trên các khu vực công cộng để bảo vệ quyền riêng tư người chơi.
   - **Hàm Chuẩn Hóa**: `getPublicDisplayName(profile)` trong `utils/supabase.ts`:
     + Nếu `profile.ingame_name` tồn tại và khác rỗng ➔ Trả về `ingame_name`.
     + Nếu chưa thiết lập `ingame_name` ➔ Tự sinh biệt danh ẩn danh: `'Chiến Lược Gia #' + cleanId.slice(0, 4).toUpperCase()` (với `cleanId` là ID không chứa dấu gạch ngang).
     + Nếu không có ID ➔ Trả về `'Chiến Lược Gia #ARK'`.
   - **Phạm vi áp dụng đồng bộ**:
     + `/leaderboard`: Bục Vinh Danh Top 3 (cả Mobile và Desktop), Bảng Tổng Sắp, và thanh My Rank Bar.
     + `/profile/[id]`: Tên tiêu đề và thông tin cá nhân công khai.
     + `CounterList.tsx` & `MetaTierListTab.tsx`: Dòng tác giả `"Đóng góp bởi: [Avatar] [Tên công khai]"`.
     + `Navbar.tsx`: Nút Avatar góc phải và phần tiêu đề người dùng trong Dropdown Menu.
     + `/profile`: Khi `!profileData?.ingame_name`, hiển thị Banner màu amber nhắc nhở người dùng đặt Tên Trong Game (IGN) và nêu rõ biệt danh ẩn danh đang được tạm hiển thị.

2. **Trang Ủng Hộ Dự Án (`/donate`) & Tích Hợp ZyPage**:
   - **Tuyên Bố Bản Quyền & Minh Bạch**:
     + Hiển thị rõ: *"ARK RE:CODE WEB HUB (v1.0.0) — Dự án mã nguồn mở phi lợi nhuận phục vụ cộng đồng người chơi Ark Re:Code. Mọi tài nguyên đồ họa, tên nhân vật và bản quyền liên quan thuộc về nhà phát triển và phát hành chính thức."*
     + Minh bạch mục đích đóng góp: 100% duy trì hạ tầng máy chủ Cloud Database (Supabase Pro), băng thông CDN hình ảnh tải nhanh, và tạo động lực cho đội ngũ phát triển tính năng mới.
   - **Cổng Thanh Toán ZyPage**:
     + Hằng số cổng: `const ZYPAGE_URL = "https://zypage.vn/arkrecode";`
     + Khung QR Code: Hiển thị hình ảnh `/zypage-qr.png` kèm Fallback UI đẹp mắt nếu chưa có file ảnh vật lý trên máy chủ.
     + Nút liên kết ngoài mở cổng thanh toán ZyPage trên tab mới (`target="_blank"` rel="noopener noreferrer").
     + Biểu mẫu **"Xác Nhận Đóng Góp"**:
       * Biệt danh / IGN muốn vinh danh (tự động điền theo hồ sơ đăng nhập).
       * Số tiền đã ủng hộ (VNĐ) kèm các mốc chip chọn nhanh (20.000đ, 50.000đ, 100.000đ, 200.000đ, 500.000đ).
       * Lời nhắn động viên.
       * Submit: Gửi lệnh `INSERT` vào bảng `public.donations` với `is_verified: false` và hiển thị Toast: *"Cảm ơn bạn! Đóng góp đã được ghi nhận và sẽ hiển thị lên Bảng Vàng sau khi xác minh."*
   - **Bảng Vàng Tri Ân (Top Donator) & Lời Nhắn Gần Đây**:
     + Top 3 Nhà Hảo Tâm: Query từ SQL View `top_donators` (limit 3, order by `total_amount DESC`), hiển thị huy chương Vàng (🥇), Bạc (🥈), Đồng (🥉), tên/IGN, tổng số tiền (format VNĐ), và số lượt đóng góp.
     + Danh sách Lời Nhắn Tri Ân: Query từ bảng `donations` (`is_verified = true` order by `created_at DESC`), hiển thị tên, số tiền ủng hộ và trích dẫn lời nhắn động viên.
   - **Idempotent RLS Policies Cho Donations**:
     + Bảng `public.donations` bật RLS với 2 chính sách chuẩn Idempotent (`DROP POLICY IF EXISTS ...` trước `CREATE POLICY`):
       1. `Cho phep doc cong khai donations da xac minh`: Cho phép `anon, authenticated` đọc các bản ghi có `is_verified = true`.
       2. `Cho phep gui xac nhan ung ho donations`: Cho phép `anon, authenticated` gửi thông tin đóng góp mới với `is_verified = false`.

---

## 🎁 14. KHO CODE GAME & THỐNG KÊ THỰC CHIẾN TELEMETRY (PHASE 3.2)
1. **Trang Kho Code Game (`app/codes/page.tsx`) & Thanh Điều Hướng 5 Mục**:
   - **Query & Dữ Liệu**: Fetch từ bảng `public.redeem_codes` (`is_active` giảm dần, `created_at` giảm dần). Tự động fallback sang danh sách giftcode cộng đồng nổi bật nếu database chưa có row nào.
   - **Giao Diện Thẻ Code & Nút Copy 1-Chạm**:
     + Mã Code in đậm Monospace kèm hiệu ứng Copy 1-chạm (tương tự `PlayerIdBadge`: khi click đổi sang `✓ Đã chép` màu xanh emerald trong 1.5s).
     + Hiển thị mô tả phần thưởng (`reward_desc`), ngày hết hạn (`expires_at` format ngày tháng hoặc "Vĩnh viễn") và Badge trạng thái: `Còn hạn` (xanh) hoặc `Hết hạn` (xám mờ).
     + Hướng dẫn trực quan 3 bước nhập code trong cài đặt game Ark Re:Code.
   - **Chuẩn Hóa Navbar (5 mục chính)**: `Dashboard` (`/`), `Tính Tốc GVG` (`/gvg`), `Khắc Chế & Meta` (`/matchup`), `Kho Code` (`/codes`), `Bảng Xếp Hạng` (`/leaderboard`). Route cũ `/redeem-code` tự động redirect sang `/codes`.

2. **Dữ Liệu Telemetry - Tỷ Lệ Thắng Thủ Trên Meta Tier List (`MetaTierListTab.tsx`)**:
   - Query mở rộng lấy `def_win_rate` và `sample_matches` từ bảng `matchups`.
   - **Nguyên Tắc Hiển Thị**:
     + Nếu `def_win_rate !== null && def_win_rate !== undefined`: Hiển thị Badge nổi bật: `🛡️ Tỷ lệ thắng thủ: {def_win_rate}% ({sample_matches} trận)`.
     + Tô màu đỏ/cam (`bg-rose-500/15 text-rose-600 border-rose-500/40`) nếu tỷ lệ thắng thủ $\ge 18\%$ (tháp thủ khó chịu/nguy hiểm).
     + Tô màu xanh lá (`bg-emerald-500/15 text-emerald-600 border-emerald-500/40`) nếu tỷ lệ thắng thủ $< 18\%$.
     + Nếu `def_win_rate === null`: **ẨN HOÀN TOÀN**, tuyệt đối không hiển thị 0% giả làm sai lệch thông tin chiến thuật.

3. **Gợi Ý Build Chuẩn Thực Chiến 2 Nguồn (Thay Thế Toàn Bộ Mock Data)**:
   - **Xóa bỏ hoàn toàn** các hàm gợi ý giả định (`getLeanSuggestion`) bịa đặt Speed/Hit hoặc Speed/Crit theo role.
   - **Kết hợp 2 nguồn dữ liệu thật từ Supabase qua hàm có cache `fetchCharacterEquipmentStats(characterName, characterId)` (`utils/supabase.ts`)**:
     + **Nguồn 1 (Top Guild Meta Build)**: Query từ bảng `master_characters` lấy cột `meta_build` (`top_bond`, `bond_rate`, `top_sets`, `set_rate`).
     + **Nguồn 2 (Top Bond Cộng Đồng Dùng)**: Query từ SQL View `public.character_bond_stats` (`character_id`, `bond_id`, `usage_count`) lấy tối đa Top 3 Bond cộng đồng đóng góp thực tế.
   - **Hiển thị thống nhất trên cả Hover Tooltip (`CharacterCard.tsx`) & Modal Trang Bị (`EquipmentModal.tsx`)**:
     + Hiển thị đồng thời: Bond phổ biến, Bộ trang bị chuẩn và Top 3 Bond cộng đồng kèm số lượt dùng thực tế.
     + Nếu nhân vật chưa có bất kỳ dữ liệu nào từ cả 2 nguồn: Hiển thị fallback trung thực *"Chưa có dữ liệu thống kê trang bị cho tướng này"*, tuyệt đối không tự chế tạo số liệu giả.

---

## 🧭 15. TỐI ƯU ĐIỀU HƯỚNG & CẤU TRÚC ROUTE TRANG CHỦ (PHASE 3.3)
1. **Khắc Chế & Đội Hình Meta Làm Trang Chủ (`/`)**:
   - Chuyển toàn bộ nội dung Bàn Chiến Thuật, Đơn Mục Tiêu và Meta Tier List từ `/matchup` lên trực tiếp trang chủ `app/page.tsx`.
   - Route `/dashboard` và `/matchup` thiết lập `redirect("/")` để chống gãy liên kết cũ.
   - Cập nhật toàn bộ liên kết nội bộ (`Footer.tsx`, `app/leaderboard/page.tsx`, `app/profile/page.tsx`) trỏ về `/`.

2. **Chuẩn Hóa Navbar 4 Mục Tinh Gọn**:
   - Thanh điều hướng chính gồm đúng 4 mục:
     1. `Khắc Chế & Meta` (`/`)
     2. `Tính Tốc GVG` (`/gvg`)
     3. `Kho Code` (`/codes`)
     4. `Bảng Xếp Hạng` (`/leaderboard`)
   - **Khắc Phục Xung Đột Menu Mobile & Avatar Dropdown**:
     + Thiết lập ràng buộc loại trừ lẫn nhau (Mutual Exclusivity): Khi mở Avatar Dropdown thì tự động đóng menu mobile (`setIsMobileMenuOpen(false)`), và ngược lại khi bấm icon 3 gạch mobile thì tự động đóng Avatar Dropdown (`setIsProfileMenuOpen(false)`).
     + Xóa bỏ nút "Ủng hộ dự án Ark Re:Code" ở đáy ngăn kéo mobile drawer (chỉ duy trì duy nhất trong menu dropdown của Avatar để tránh trùng lặp).







---

## 🛡️ 16. HỆ THỐNG QUẢN TRỊ ADMIN CMS NÂNG CAO (PHASE 5.1 & 5.2)
1. **Khắc Phục Cắt Chữ Trên Tooltip Tướng (`CharacterCard.tsx`)**:
   - Nới chiều rộng tối thiểu Tooltip lên `min-w-[270px] max-w-[320px]`.
   - Cấu trúc layout 2 tầng cho `Bond phổ biến` và `Bộ trang bị chuẩn`: Tiêu đề & tỷ lệ % ở tầng trên, tên trang bị ở tầng dưới kèm `break-words leading-snug`, bảo toàn trọn vẹn số phần trăm và chống tràn viền.

2. **Trang Quản Trị Hệ Thống (`/admin`) & Bảo Vệ Route**:
   - **Route Protection**: Kiểm tra xác thực `profiles.role === 'admin'`. Nếu không phải admin hoặc chưa đăng nhập, tự động điều hướng `router.replace('/')`.
   - **Lối vào quản trị**: Tích hợp mục `Quản Trị Hệ Thống` (`/admin`) với icon `ShieldCheck` bên trong Avatar Dropdown ở `Navbar.tsx` (chỉ hiển thị khi `userRole === 'admin'`).
   - **4 Tab Quản Lý Toàn Diện Nâng Cấp**:
     + **Tab 1 — Kho Giftcode (`redeem_codes`)**: Hỗ trợ đầy đủ Thêm mới, Sửa (Edit nạp lên form kèm nút Hủy), Bật/Tắt kích hoạt `is_active` tức thì và Xóa code.
     + **Tab 2 — Meta & Telemetry (Từ Bot Discord)**:
       * *Khối A (Build Tướng)*: Cập nhật `top_bond`, `bond_rate`, `top_sets`, `set_rate` vào `master_characters.meta_build`, tự động làm mới cache `invalidateMetaBuildsCache()`.
       * *Khối B (Tỷ lệ thắng thủ)*: Hiển thị trực quan **Avatar + Tên 3 (hoặc 4) tướng thủ** từ `team_members` / hash, kèm ô tìm kiếm theo tên tướng và điều chỉnh trực tiếp `def_win_rate` (%) & `sample_matches`.
     + **Tab 3 — Quản Lý Dữ Liệu Game & Tag (Thêm / Sửa / Xóa & Upload Ảnh Trực Tiếp)**:
        * **6 Class Chuẩn Ark Re:Code**: Cố định đúng 6 Class chính thức: `Warrior`, `Vanguard`, `Defender`, `Caster`, `Sniper`, `Medic` (riêng Bond có thêm `Any`). Tuyệt đối loại bỏ hoàn toàn các class game khác (`Guardian`, `Ranger`, `Healer`, `Assassin`, `Unknown`).
        * **Sub-tab 4: Tag Chiến Thuật (`master_tags`)**: Cho phép Thêm, Sửa, Xóa, Sắp xếp thứ tự (`sort_order`) và Bật/Tắt (`is_active`) các tag trong bảng `public.master_tags`, kèm chọn bảng 6 màu hiển thị (`rose`, `amber`, `emerald`, `purple`, `sky`, `orange`) và live preview badge.
        * Nút **"Tải ảnh lên"** upload trực tiếp file `.png`, `.jpg`, `.webp` lên bucket `game-assets` của Supabase Storage, tự động điền URL và hiển thị Preview.
        * Cung cấp danh sách Quản lý (Xem / Sửa / Xóa) hiện có bên dưới từng form Tướng, Bond, Set Gear và Tag Chiến Thuật.
      + **Tab 4 — Kiểm Duyệt & Thành Viên**:
       * *Kiểm duyệt Counter*: Hiển thị trực quan thế trận **Đội Hình Thủ** `VS` **Đội Hình Công Giải Mã** (Avatar + Tên tướng), ghi chú chiến thuật, tác giả và lượt thích. Thanh công cụ Tìm kiếm đa năng kèm Sắp xếp (Mới nhất, Cũ nhất, Lượt thích, Tên tác giả).
       * *Quản lý Thành viên*: Khóa chống tự hạ quyền (`disabled` chọn quyền cho tài khoản admin hiện tại, hiển thị huy hiệu bảo vệ), gán `custom_title` vinh danh và đổi phân quyền thành viên.


---

## ⚛️ 17. QUY CHUẨN AN TOÀN REACT 19 & REACT HOOKS
1. **Tuân Thủ Tuyệt Đối Rules of Hooks (React 19 Static Flag Safety)**:
   - Toàn bộ React Hook (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, v.v.) BẮT BUỘC phải đặt ở vị trí cao nhất (top-level) ngay đầu thân hàm component.
   - **Tuyệt đối không bao giờ** gọi bất kỳ Hook nào sau câu lệnh trả về sớm (`if (...) return ...;`).
   - Trong các Modal (như `EquipmentModal.tsx`), câu lệnh trả về sớm `if (!isOpen || !character) return null;` phải đặt SAU toàn bộ các khai báo Hooks và biến tính toán phái sinh.
2. **Không Khai Báo Component Con Bên Trong Thân Hàm Render**:
   - Mọi component con hoặc hàm render JSX phải được khai báo ở cấp module (cùng file bên ngoài component cha) hoặc tách thành file riêng trong thư mục `components/`.
3. **An Toàn Dữ Liệu Telemetry & Meta Build**:
   - Dữ liệu `meta_build` và `character_bond_stats` từ Supabase luôn phải có fallback an toàn khi `null` hoặc `undefined`, tránh gây xáo trộn cây Fiber giữa các lần render.


---

## 🛡️ 18. KIẾN TRÚC MODULE ADMIN CMS & NÂNG CẤP TOÀN DIỆN (PHASE 5.3)
1. **Kiến Trúc Module Hóa Thư Mục `components/admin/`**:
   - `app/admin/page.tsx`: Gọn nhẹ dưới 250 dòng (quản lý route protection `admin`, chuyển đổi Tab, state `characterMap` và các Modal dùng chung).
   - `AdminGiftcodeTab.tsx`: Tab 1 — Quản lý Giftcode (Thêm, Sửa, Bật/Tắt, Xóa).
   - `AdminTelemetryTab.tsx`: Tab 2 — Meta & Telemetry (Build Tướng & Tỷ lệ thắng thủ trực quan).
   - `AdminMasterDataTab.tsx`: Tab 3 — Dữ Liệu Game & Tag (Tướng, Bond, Set Gear, Tag Chiến Thuật với Color Picker và Upload Storage).
   - `AdminModerationTab.tsx`: Tab 4 — Kiểm Duyệt & Thành Viên (Kiểm duyệt Counter kèm huy hiệu Bond/Gear, dọn dẹp Đội Thủ Trống, Quản lý thành viên).
   - `AdminModals.tsx`: Cung cấp `ConfirmModal` (thay thế 100% `window.confirm`/`window.alert`) và `ImagePreviewModal` (phóng to ảnh, sao chép URL, mở tab mới).

2. **Cơ Chế Phóng To Ảnh & Tự Động Thu Gom Rác Storage (Garbage Collection)**:
   - Tất cả ảnh xem trước trong form và danh sách đều có thể click để mở `ImagePreviewModal`.
   - Cơ chế Garbage Collection: Admin tải ảnh lên bucket `game-assets` nhưng nếu bấm "Hủy sửa", "Làm mới form", hoặc tải ảnh khác đè lên trước khi lưu, hệ thống sẽ tự động gọi `supabase.storage.from("game-assets").remove([path])` để xóa file mồ côi, tối ưu hóa dung lượng lưu trữ Cloud.

3. **Bảng Chọn Màu Tự Do (Hex Color Picker) Cho Tag Chiến Thuật**:
   - Tab 3 hỗ trợ chọn màu tự do với bộ chọn native `<input type="color">`, 12 ô màu nhanh (presets) và ô nhập mã Hex (`#...`).
   - Tương thích ngược: Tag lưu mã hex (`#RRGGBB`) được hệ thống tự sinh `customStyle` (background 10% opacity, border 30% opacity, text màu gốc) và `customActiveStyle` (nền màu gốc, text trắng) đồng bộ trên `GVGMatchupTab`, `MetaTierListTab` và `CounterList`.

4. **Huy Hiệu Bond & Set Gear Mini Trong Kiểm Duyệt Counter**:
   - Mỗi thẻ tướng ở cả hai bên Đội Thủ và Đội Công trong Tab Kiểm Duyệt đều hiển thị huy hiệu Bond (icon + tên) và Set Gear (icons + tên) nếu có.

5. **Xử Phạt Spam Tác Giả & Dọn Dẹp Đội Thủ Trống**:
   - Khi xóa Counter spam: Hiển thị cảnh báo trừ 2 điểm tạo bài + 10 điểm mỗi vote, kèm tùy chọn phạt bổ sung (`penalty_points`) trực tiếp vào tài khoản tác giả.
   - Thêm Sub-tab / Bộ lọc "Đội Thủ Trống (0 giải pháp)" cho phép Admin lọc và dọn dẹp một chạm các đội hình thủ rác/vô tình tạo mà chưa có ai giải mã.


---

## ⚡ 19. MÁY TÍNH TỐC ĐỘ GVG NÂNG CẤP & ĐỒNG BỘ TELEMETRY 2 CHIỀU (PHASE 4.1)
1. **Quản Lý Tên Tiếng Việt Của Bond & Bảng Dịch Nhanh (`AdminMasterDataTab.tsx`)**:
   - Thêm trường `name_vi` (không bắt buộc) vào form Bond trong cơ sở dữ liệu (`master_bonds`).
   - Tích hợp công cụ **"Bảng Dịch Nhanh Tiếng Việt"** cho phép Admin dịch nhanh 131 Bond với bộ lọc `"Tất cả"` / `"Chưa dịch"`, hỗ trợ lưu từng dòng bằng nút bấm hoặc phím `Enter` kèm phản hồi lưu tức thì.

2. **Giao Diện Thu Gọn & Quản Lý 4 Tháp Linh Hoạt (`app/gvg/page.tsx` & `GVGCalculator.tsx`)**:
   - Giữ nguyên 100% thuật toán mô phỏng Monte Carlo (`utils/gvgMath.ts`).
   - Mặc định chỉ mở 1 tháp gọn gàng; cung cấp thanh điều khiển 4 nút toggle (`Tháp trên`, `Tháp giữa`, `Tháp dưới`, `Nhà chính`) kèm nút `+ Thêm tháp tính tốc`.
   - Mỗi tháp hỗ trợ nút **`Thu gọn`** (ẩn bảng tính để tiết kiệm không gian) và **`Đóng tháp` (`×`)**.
   - Tự động lưu và khôi phục trạng thái tháp mở, trạng thái thu gọn và toàn bộ dữ liệu nhập liệu vào `localStorage`.

3. **Nối Luồng 1-Click Từ Bàn Chiến Thuật Sang `/gvg`**:
   - Trên mỗi thẻ giải pháp Counter tại `GVGMatchupTab.tsx` (`CounterList.tsx`), bổ sung nút **"Tính tốc GVG"** (icon `Zap`). Khi bấm, điều hướng sang `/gvg?def={tên_3_tướng_thủ}&off={tên_3_tướng_công}`.
   - Tại `/gvg`: Hiển thị **Thanh Điều Phối Nhanh** cho phép chọn Tháp và Vòng (`Team trên` / `Team dưới`), bấm **"Điền vào bảng"** sẽ tự động mở tháp đó và nạp chính xác 3 tướng thủ vào `Phe địch` + 3 tướng công vào `Phe mình`.

4. **Autocomplete Đa Ngôn Ngữ & Dữ Liệu Thực Chiến Telemetry 2 Chiều**:
   - `SearchableSelectInput`:
     + Ô `Tên` (Phe mình & Phe địch): Gợi ý thông minh kèm Avatar thu nhỏ.
     + Ô `Bond` (Bảng kết quả): Tìm kiếm đồng thời theo cả tên tiếng Anh (`name`) và tên tiếng Việt (`name_vi`), hiển thị Thumbnail và cả 2 ngôn ngữ.
   - **Chiều đọc Telemetry**: Khi chọn tướng `Phe địch`, tự động hiển thị badge thống kê thực chiến: `⚡ Thực chiến: {min}–{max} Spd (TB: {avg}) • {immunity_rate}% Miễn dịch` từ bảng `public.character_telemetry`.
   - **Chiều ghi Telemetry**: Nút **"Lưu chỉ số thực chiến"** trên header mỗi tháp (chỉ hiện khi đã đăng nhập) cho phép gửi các thông số tốc độ đã tính toán, bond, hp, miễn dịch vào `public.character_telemetry`.
   - Nút **`Copy bảng`** và **`Copy tất cả bảng`** trích xuất toàn bộ dữ liệu thành văn bản báo cáo có cấu trúc và phản hồi `✓ Đã chép` trong 1.5s.


---

## 🌐 20. HỆ THỐNG SONG NGỮ (VI/EN) & TỐI ƯU TRẢI NGHIỆM TÁC CHIẾN (PHASE 4.2)
1. **Khắc Phục Cắt Khuất Ô Chọn Bond Trong Bảng Tốc GVG (`GVGCalculator.tsx`)**:
   - Sử dụng React Portal (`createPortal(..., document.body)`) cho menu gợi ý của `SearchableSelectInput`.
   - Tính toán tọa độ hiển thị tự động qua `getBoundingClientRect()`, giải quyết triệt để vấn đề menu dropdown bị cắt khuất hoặc gây méo thanh cuộn ngang `overflow-x-auto` của bảng kết quả.
   - Khi chọn Bond: Lưu `bond.id` vào state phục vụ ghi Telemetry (`character_telemetry`), đồng thời hiển thị tên rõ ràng `Tên tiếng Anh (Tên tiếng Việt)` trên ô input và sao chép bảng.

2. **Hiển Thị & Tìm Kiếm Song Ngữ Cho Bond Trên Bàn Chiến Thuật (`EquipmentModal.tsx`)**:
   - Mở rộng query `master_bonds` lấy thêm trường `name_vi`.
   - Hỗ trợ tìm kiếm thời gian thực trên cả tên tiếng Anh lẫn tiếng Việt, hiển thị song ngữ với tên tiếng Việt màu hổ phách phía dưới tên tiếng Anh.

3. **Nút "Tính Tốc GVG" Trực Tiếp Trên Bàn Chiến Thuật (`GVGMatchupTab.tsx`)**:
   - Bổ sung nút **"Tính tốc GVG"** (icon `Zap`) ngay cạnh nút "Lưu Chiến Thuật", kích hoạt khi có ít nhất 1 tướng trên bàn cờ.
   - Tự động đóng gói danh sách tướng địch và tướng ta thành URL parameters: `/gvg?def={enemy_names}&off={ally_names}` để nạp trực tiếp vào Thanh Điều Phối Nhanh của trang GVG.

4. **Bộ Chuyển Đổi Song Ngữ (Bilingual Switcher) VI / EN (`LanguageContext.tsx`)**:
   - `LanguageProvider` bao bọc toàn bộ ứng dụng trong `app/layout.tsx`.
   - Quản lý từ điển tập trung `translations`, cung cấp hàm `t(key, fallback)` và hook `useLanguage()`.
   - Lưu trữ ngôn ngữ đã chọn vào `localStorage` (`ark_language`) và tự động đồng bộ lên trường `profiles.preferences.language` trên Supabase khi người dùng đã đăng nhập.
   - Giao diện Cài Đặt (`/settings`) cung cấp 2 nút chọn tương tác `Tiếng Việt` 🇻🇳 và `English` 🇺🇸 với hiệu ứng active, dấu check và thông báo đồng bộ Cloud tức thì.
   - Đồng bộ nhãn điều hướng trên `Navbar.tsx` (cả Desktop và Mobile Drawer) và menu Hồ sơ người dùng theo ngôn ngữ đã chọn.


---

## 📖 21. BỘ LỌC BOND THEO CLASS & MODAL HƯỚNG DẪN 3 TAB (PHASE 4.3)
1. **Lọc Danh Sách Bond Theo Class Nhân Vật (`components/GVGCalculator.tsx`)**:
   - Mở rộng state và query `master_characters` lấy thêm thông tin `role` (Class).
   - Khi chọn Bond cho từng dòng kết quả của Phe địch:
     + Tra cứu nhân vật tương ứng theo tên (`row.name` / `r.enemy`).
     + Nếu tìm thấy nhân vật và có `role`, tự động lọc danh sách `master_bonds` chỉ giữ lại các Bond có `bond.class.toLowerCase() === character.role.toLowerCase()` hoặc `bond.class.toLowerCase() === 'any'`.
     + Nếu chưa khớp nhân vật nào trong DB, hiển thị toàn bộ `master_bonds` như mặc định.
   - Khi người dùng đổi tên tướng địch ở bảng trên sang tướng khác Class, tự động kiểm tra và xóa giá trị `bondId` cũ nếu Bond đó không còn hợp lệ với Class mới.

2. **Modal Hướng Dẫn Sử Dụng 3 Tab Trực Quan (`components/GuideModal.tsx`)**:
   - Thiết kế tối giản, bo góc hiện đại, hỗ trợ Dark/Light Mode và Song ngữ Việt – Anh (`useLanguage()`).
   - Hỗ trợ đóng modal linh hoạt bằng nút `×`, phím `Esc`, hoặc bấm ra ngoài nền mờ backdrop.
   - Nội dung chia thành 3 Tab súc tích:
     + **Tab 1: Bàn Chiến Thuật & Meta**: Hướng dẫn xếp đội hình Thủ vs Công (3v3 GVG / 4v4 Arena), tùy biến Bond/Gear gợi ý chuẩn Meta, lọc Meta Tier List theo Tag/Tỷ lệ thắng thủ, và phím tắt 1-chạm `Tính tốc GVG`.
     + **Tab 2: Tính Tốc Độ GVG**: Giải thích ý nghĩa `%Ag bonus` (0–5% RNG lượt đầu) và `Ag chính` (% thanh CR hiện tại), cách quản lý và thu gọn 4 Tháp độc lập, và nút `Lưu thực chiến` chia sẻ Telemetry.
     + **Tab 3: Điểm Thưởng & Cảnh Giới**: Quy tắc tính điểm cống hiến (`+2đ/giải pháp`, `+10đ/lượt thích`, chống tự vote), bảo vệ danh tính Google bằng IGN / `Chiến Lược Gia #XXXX`, và danh sách 9 mốc cảnh giới tu tiên.
   - Kết nối đồng bộ vào nút `[?]` trên thanh điều hướng `components/Navbar.tsx` (cả Desktop Header lẫn Mobile Drawer).


---

## 🔒 22. CHUẨN HÓA BẢNG GVG, TƯƠNG PHẢN LIGHT/DARK & BẢO MẬT TOÀN HỆ THỐNG (PHASE 4.4)
1. **Chuẩn Hóa Cột Bảng Kết Quả Tính Tốc GVG (`components/GVGCalculator.tsx`)**:
   - Thứ tự 9 cột chuẩn: `Tên` | `Min` | `Max` | `TB` | `Dự đoán` (highlight màu cam nổi bật) | `Chắc chắn đi trước` (`r.allyMin.toFixed(1)`) | `Bond` | `HP` | `Miễn dịch`.
   - Đã loại bỏ cột `Trung vị` và cột `Chắc chắn đi trước` trùng lặp cũ.
   - Đồng bộ định dạng xuất clipboard cho cả `Copy bảng` và `Copy tất cả bảng`.

2. **Chuẩn Hóa Tương Phản Sáng / Tối (Light & Dark Mode Contrast)**:
   - Sửa ô tìm kiếm nhân vật (`CharacterPicker.tsx`) loại bỏ class `focus:bg-white` gây mất chữ trắng trên nền trắng ở Dark Mode; đồng bộ chuẩn `bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100`.
   - Sửa trạng thái kéo thả (`isOverlay`, `isDragging`) và đang chọn (`isSelected`) trong `CharacterCard.tsx` & `DroppableSlot.tsx` để nền và tên nhân vật luôn tương phản sắc nét trên cả hai giao diện Sáng/Tối.
   - Bổ sung class màu chữ/nền Light & Dark đầy đủ cho các ô input/select/nút bấm trên `GVGCalculator.tsx`, `AdminModerationTab.tsx`, `AdminMasterDataTab.tsx`, `AdminTelemetryTab.tsx`.

3. **Tăng Cường Bảo Mật Hệ Thống (White-box Security Hardening)**:
   - **HTTP Security Headers (`next.config.ts`)**: Cấu hình `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-XSS-Protection`, `Permissions-Policy`.
   - **Sanitization & Chống XSS (`utils/supabase.ts`)**: Bổ sung `sanitizeSafeUrl` (chặn `javascript:`, `vbscript:`, `data:text/html`) và `sanitizeTextInput` (loại bỏ control chars & giới hạn độ dài) áp dụng đồng bộ trước khi lưu/render dữ liệu người dùng và quản trị viên.
   - **Chống IDOR & Leo Thang Đặc Quyền (`database/supabase_rls_policies.sql` & `utils/supabase.ts`)**:
     + `saveCharacterTelemetry` bắt buộc xác thực session và gắn `contributor_id = session.user.id`.
     + `database/supabase_rls_policies.sql`: Bổ sung helper `public.is_admin()`, trigger `protect_profile_sensitive_columns` (chống user tự sửa `role`/`custom_title`/`penalty_points`), trigger `protect_counter_update` (chống sửa chéo `note`/`tags`/`author_id`), giới hạn `redeem_codes` và storage `game-assets` chỉ cho Admin ghi/xóa, bật RLS cho `character_telemetry` và siết `donations` / `matchups`.
   - **Bảo Vệ Route `/admin` (`app/admin/page.tsx`)**: Bổ sung listener `onAuthStateChange` tự động thu hồi quyền và chuyển hướng về `/` ngay khi phiên thay đổi hoặc đăng xuất.


---

## 🛡️ 23. CHỈNH SỬA HOÀN THIỆN PRE-PRODUCTION (PHASE 4.5)
1. **Chuẩn Hóa Tên Cột `author_id` Cho `character_telemetry`**:
   - Cập nhật đồng bộ trong `utils/supabase.ts` (`CharacterTelemetryRecord` & `saveCharacterTelemetry`), `components/GVGCalculator.tsx`, và `database/supabase_rls_policies.sql` (Mục 12): đổi `contributor_id` thành `author_id` để khớp 100% với schema thật trên Supabase.

2. **Chế Độ An Toàn SFW (Ẩn Ảnh Bond NSFW)**:
   - Mở rộng `contexts/LanguageContext.tsx` với state toàn cục `hideNsfwBonds` / `setHideNsfwBonds` (lưu `localStorage` key `ark_hide_nsfw_bonds`, mặc định `false`) kèm bộ từ khóa song ngữ VI/EN.
   - Bổ sung công tắc bật/tắt **"Chế độ An toàn (Ẩn ảnh Bond NSFW)"** trên `/settings` (`app/settings/page.tsx`).
   - Tự động ẩn ảnh thumbnail gốc của Bond và thay bằng khung biểu tượng trung tính (`Shield` + tên Class) trên toàn bộ hệ thống: `EquipmentModal.tsx`, `CharacterCard.tsx` (mini-badge + tooltip), `GVGCalculator.tsx` (dropdown gợi ý Bond), `CounterList.tsx` / `GVGMatchupTab.tsx`, `AdminMasterDataTab.tsx`, và `AdminModerationTab.tsx`.

3. **Xóa Tài Khoản Thành Viên Trong Quản Trị (`components/admin/AdminModerationTab.tsx`)**:
   - Bổ sung nút đỏ **"Xóa"** (`Trash2`) ở cuối mỗi dòng thành viên (tự động ẩn ở dòng tài khoản Admin đang đăng nhập).
   - Khi bấm sẽ mở `ConfirmModal` cảnh báo mất toàn bộ giải pháp, vote và xóa khỏi Bảng Xếp Hạng; khi xác nhận gọi RPC `supabase.rpc('admin_delete_user', { target_user_id })`, làm mới danh sách và hiện Toast thành công.


---

## 🚀 24. HOÀN THIỆN DỮ LIỆU THẬT, QUẢN LÝ CÁ NHÂN & MOMO QR (PHASE 4.6)
1. **Xóa Sạch Mock Giftcode Trên Kho Code (`app/codes/page.tsx`)**:
   - Loại bỏ hoàn toàn mảng `FALLBACK_CODES` giả lập. Trang `/codes` chỉ truy vấn dữ liệu thật từ bảng `public.redeem_codes` trên Supabase và hiển thị thông báo trạng thái trống song ngữ VI/EN khi chưa có code nào.

2. **Chuẩn Hóa Cột Màu `color_scheme` Cho Tag Chiến Thuật**:
   - Sửa đồng bộ `utils/supabase.ts` (`MasterTagRecord`, `fetchMasterTags`) và `components/admin/AdminMasterDataTab.tsx` sử dụng đúng tên cột database là `color_scheme` cho toàn bộ truy vấn `select`, `insert`, `update` và hiển thị.

3. **Quản Lý "Bài Giải Mã Của Tôi" Trên Hồ Sơ (`app/profile/page.tsx`) & RLS Xóa Bài (`database/supabase_rls_policies.sql`)**:
   - Bổ sung Sub-tab **"Bài giải mã của tôi"** hiển thị đội hình Thủ vs Công, Tag, Ghi chú, Lượt thích và nút **"Xóa bài"** kèm `ConfirmModal` xác nhận (xóa `team_members` con trước khi xóa `counters`).
   - Cập nhật `database/supabase_rls_policies.sql` cho phép tác giả (`author_id = auth.uid()`) được xóa các dòng `counters` và `team_members` của chính mình.

4. **Vùng Nguy Hiểm Trên Cài Đặt (`app/settings/page.tsx`)**:
   - Khi đã đăng nhập, hiển thị khối **"Vùng Nguy Hiểm"** (hỗ trợ song ngữ VI/EN) gồm 2 tính năng kèm `ConfirmModal` cảnh báo:
     + **Xóa toàn bộ bài giải mã của tôi** (xóa sạch `team_members` và `counters` thuộc về `user.id`).
     + **Xóa tài khoản vĩnh viễn** (gọi RPC `delete_own_account`, đăng xuất và điều hướng về `/`).

5. **Chuyển Trang Ủng Hộ (`app/donate/page.tsx`) Sang QR Ví MoMo**:
   - Gỡ bỏ hoàn toàn `ZYPAGE_URL` và mọi nội dung/nút bấm liên quan đến ZyPage.
   - Thay bằng khung hiển thị **Mã QR Ví MoMo** từ `/momo-qr.png` kèm xử lý `onError` fallback hướng dẫn chép ảnh vào thư mục `public/`, giữ nguyên form Xác Nhận Đóng Góp & Bảng Vàng Tri Ân.


---

## 🛡️ 25. PHÂN QUYỀN RBAC CHẶT CHẼ, SONG NGỮ TOÀN DIỆN & MOBILE RESPONSIVE (PHASE 4.7)
1. **Quy Tắc Kiến Trúc Song Ngữ Bắt Buộc (`contexts/LanguageContext.tsx`)**:
   - **BẮT BUỘC**: Mọi tính năng, trang hoặc component mới/chỉnh sửa sau này BẮT BUỘC phải khai báo đầy đủ 2 ngôn ngữ `vi` và `en` trong `contexts/LanguageContext.tsx`, tuyệt đối không hardcode văn bản giao diện một ngôn ngữ.
   - `LanguageProvider` đồng bộ tập trung `user`, `userRole` (`'viewer' | 'contributor' | 'admin' | null`), `isAuthLoading`, `language` (`'vi' | 'en'`), `hideNsfwBonds`, và hàm `t(...)` cho toàn bộ ứng dụng.

2. **Phân Quyền Chặt Chẽ Theo Vai Trò (`Anonymous` / `viewer` / `contributor` / `admin`)**:
   - **Khách chưa đăng nhập (Anonymous)**: Chỉ được xem `/codes`, `/leaderboard`, `/donate`, và tra cứu đội hình khắc chế trên `/`. Bấm Like/Upvote (`CounterList.tsx`, `MetaTierListTab.tsx`) sẽ mở Modal nhắc *"Vui lòng đăng nhập Google để bình chọn giải pháp"*. Bị chặn truy cập `/gvg` và không được lưu chiến thuật mới.
   - **Tài khoản `viewer` (mặc định khi đăng ký mới)**: Được Like/Upvote, chỉnh sửa hồ sơ cá nhân (`/profile`, `/settings`). **Bị khóa trang Tính Tốc GVG (`/gvg`)** bằng màn hình Access Restricted Gate (yêu cầu quyền Contributor trở lên) và **bị khóa nút "Lưu Chiến Thuật"** trên Bàn Chiến Thuật (`GVGMatchupTab.tsx`).
   - **Tài khoản `contributor` & `admin`**: Toàn quyền sử dụng `/gvg`, đóng góp chiến thuật (`matchups`, `counters`, `team_members`), và lưu `character_telemetry`.
   - **Row Level Security (`database/supabase_rls_policies.sql`)**: Bổ sung helper `public.is_contributor_or_admin()` khóa thao tác `INSERT` trên `matchups`, `counters`, `team_members` và `character_telemetry` chỉ cho `contributor`/`admin` ở tầng Database (vẫn giữ `user_votes` và update `votes` trên `counters` mở cho `authenticated` để `viewer` có thể bình chọn).

3. **Chuẩn Hóa Mobile Responsive (`375px` - `430px`)**:
   - Đảm bảo không tràn ngang trên toàn bộ trang, modal, thanh lọc tag (`overflow-x-auto`), cụm 4 Tháp `/gvg`, và lưới nhập liệu (`AllyRow` / `EnemyRow` tự xếp 2 hàng gọn gàng trên `< sm`).
   - Nút bấm và ô nhập liệu tương tác đảm bảo vùng chạm tối thiểu `38px`–`40px+` (`min-h-[38px]` / `h-10`).


---

## 🛠️ 26. TINH CHỈNH UX, AVATAR GOOGLE FALLBACK & BÀN CHIẾN THUẬT (PHASE 4.8)
1. **Đồng Bộ & Fallback Avatar Google Toàn Hệ Thống (`components/ui/UserAvatar.tsx`, `contexts/LanguageContext.tsx`)**:
   - Tạo component dùng chung `UserAvatar` tích hợp sẵn `referrerPolicy="no-referrer"` và xử lý `onError` tự động chuyển sang avatar gradient kèm chữ cái đầu tên hiển thị, áp dụng đồng bộ trên `Navbar.tsx`, `CounterList.tsx`, `MetaTierListTab.tsx`, `AdminModerationTab.tsx`, `/leaderboard`, `/profile`, `/profile/[id]`.
   - Trong `LanguageContext.tsx`, khi đăng nhập nếu `profiles.avatar_url` đang trống mà `user.user_metadata` có `avatar_url`/`picture`, tự động cập nhật đồng bộ lên bảng `profiles`.

2. **Hoàn Thiện Kéo Thả & Quy Tắc Đội Hình Bàn Chiến Thuật (`app/page.tsx`, `CharacterCard.tsx`, `DroppableSlot.tsx`, `CharacterPicker.tsx`, `GVGMatchupTab.tsx`)**:
   - Kích hoạt song song `PointerSensor` và `TouchSensor` (`delay: 150, tolerance: 5`) kèm `touch-none` trên `CharacterCard` kéo thả cho cảm ứng Mobile.
   - Kéo tướng giữa 2 ô cùng phe thực hiện hoán đổi vị trí (Swap) kèm trang bị Bond/Gear; khóa gắn/mở `EquipmentModal` trên Đội Phòng Thủ (`enemy`) và tự động xóa Bond/Gear khi bấm `Đổi phe`.
   - Chống chọn trùng tướng trong cùng một đội hình (vẫn cho phép đối đầu gương 2 phe), hiển thị nhãn trạng thái trực quan trên `CharacterPicker`.

3. **Tối Ưu Meta Tier List & Máy Tính Tốc Độ GVG (`/gvg` & `MetaTierListTab.tsx`)**:
   - Bổ sung nút **`Tính tốc GVG`** (`Zap`) ngay cạnh nút `Nạp vào Bàn Chiến Thuật ->` trong danh sách giải pháp cộng đồng trên `MetaTierListTab.tsx`.
   - Sắp xếp lại `GVGCalculator.tsx` theo từng vòng (**Team trên** / **Team dưới**) có nút thu gọn riêng từng vòng, thêm thanh nút tính/copy/lưu phía dưới vùng nhập liệu, và hiển thị kết quả dạng thẻ xếp dọc (`md:hidden`) trên Mobile.
   - Vá hàm `saveCharacterTelemetry` (`utils/supabase.ts` & `GVGCalculator.tsx`) loại bỏ trường `source` không tồn tại trong bảng `character_telemetry`.


---

## 🏁 27. VÁ LỖI PRODUCTION, ĐỒNG BỘ THEME & KIỂM SOÁT HIỂN THỊ DỮ LIỆU (PHASE 4.9)
1. **Bảo Toàn Kết Quả Tính Tốc Độ GVG Khi Chuyển Trang (`components/GVGCalculator.tsx`)**:
   - Hợp nhất toàn bộ state 4 Tháp (`openTowerIds`, `collapsedTowerIds`, `towersData` bao gồm cả nhập liệu lẫn `topResults` & `bottomResults`) vào `localStorage` key `ark_gvg_calculator_state`, sử dụng cờ `isStorageHydrated` để chống ghi đè trạng thái rỗng ban đầu trước khi khôi phục xong.
   - Giữ tương thích ngược đọc fallback từ các key `ark_gvg_*_v2` cũ nếu chưa có key hợp nhất, và chỉ cập nhật đúng Tháp & Vòng được chọn khi bấm `"Điền vào bảng"` trên Thanh Điều Phối Nhanh.

2. **Quản Trị Duyệt Đóng Góp & Phạt Spam Đội Thủ Trống (`components/admin/AdminModerationTab.tsx`)**:
   - Bổ sung Sub-tab **`4. Duyệt Đóng Góp`** hiển thị riêng đơn chờ duyệt (`is_verified = false`) và đã duyệt (`is_verified = true`) từ bảng `public.donations`, hỗ trợ **`Duyệt lên Bảng Vàng`** và **`Xóa đơn`** (kèm `ConfirmModal`).
   - Nâng cấp Sub-tab **`2. Đội Thủ Trống`**: truy vấn `matchups.author_id` + `profiles` để hiển thị **`Người tạo: [IGN / Chiến Lược Gia #XXXX]`**, đồng thời tích hợp bộ chọn điểm phạt spam (`+0đ`, `+10đ`, `+20đ`) cộng vào `profiles.penalty_points` trước khi xóa.

3. **Quản Lý Theme Tập Trung & Chống Nhấp Nháy (`/settings`, `ThemeToggle.tsx`, `LanguageContext.tsx`, `app/layout.tsx`)**:
   - Cấu hình `storageKey="ark_theme"` trên `ThemeProvider` và quản lý tập trung `theme`, `resolvedTheme`, `setTheme` bên trong `LanguageContext.tsx` (chỉ đồng bộ 1 lần duy nhất từ `profiles.preferences.theme` cho mỗi phiên `user.id` qua `lastSyncedThemeUserIdRef`).
   - Loại bỏ toàn bộ listener theme trùng lặp khỏi `app/settings/page.tsx` và `ThemeToggle.tsx` giúp nút Header và Cài đặt đồng bộ tức thì 100%, không bị giật ngược lại theme cũ khi chuyển trang.

4. **Bật/Tắt Hiển Thị Tướng & Bond (`is_active`) + Xóa Sạch Mock Tag Fallback**:
   - `AdminMasterDataTab.tsx` & `app/admin/page.tsx`: Thêm nút **`Đang bật` / `Đang ẩn`** cập nhật trực tiếp cột `is_active` cho Tướng (`master_characters`) và Bond (`master_bonds`).
   - Tự động ẩn các mục `is_active === false` khỏi giao diện người dùng tại `CharacterPicker.tsx`, `EquipmentModal.tsx`, và `GVGCalculator.tsx`.
   - Loại bỏ hoàn toàn fallback trả về `TACTICAL_TAGS` giả khi bảng `master_tags` rỗng (`utils/supabase.ts`, `AdminMasterDataTab.tsx`, `GVGMatchupTab.tsx`, `MetaTierListTab.tsx`, `app/profile/page.tsx`).

5. **Đổi Tên `PvP Matchup`, Fix Mobile `GuideModal` & Đánh Dấu `Đơn Mục Tiêu` Coming Soon**:
   - Chuẩn hóa tiêu đề Tab 1 thành **`PvP Matchup`** (`LanguageContext.tsx`, `app/page.tsx`, `GVGCalculator.tsx`, `GuideModal.tsx`).
   - Sửa thanh 3 tab trong `GuideModal.tsx` sang `grid grid-cols-3` bố cục gọn trên Mobile `375px–390px` để Tab 3 không bị cắt chữ.
   - Bổ sung nhãn và banner **`Coming Soon`** nổi bật trên `SingleCounterTab.tsx` trong khi vẫn giữ tương tác kéo thả xem trước khắc chế hệ.


---

## 🌟 28. QUẢN LÝ ĐỘ HIẾM (`rarity`), `sessionStorage` GVG & SẠCH MOCK DATA (PHASE 4.10)
1. **Quản Lý Số Sao / Độ Hiếm (`rarity`: 5★, 4★, 3★) Cho Nhân Vật**:
   - Mở rộng `MasterCharacterRecord`, `MasterCharacterItem`, `Character` và truy vấn `master_characters` với cột `rarity` (mặc định `5`).
   - `AdminMasterDataTab.tsx`: Bổ sung trường chọn **Độ hiếm (`5★`, `4★`, `3★`)** trong form Thêm/Sửa Tướng, đồng thời hiển thị badge số sao và cụm nút bấm chuyển nhanh (`5★` | `4★` | `3★`) trực tiếp trên từng thẻ tướng để Admin chỉnh hàng loạt không cần mở form.
   - Đồng bộ `rarity` thực tế từ DB qua `getMasterCharacterRarities()` (`utils/supabase.ts`) tới `CharacterPicker.tsx` (lọc & hiển thị), `CharacterCard.tsx` (badge góc phải dưới), và `EquipmentModal.tsx` (badge trên Header modal).

2. **Cân Đối Chiều Cao Nhập Liệu `/gvg` & Lưu Tạm Theo Phiên `sessionStorage` (`components/GVGCalculator.tsx`)**:
   - Xóa bỏ hoàn toàn dòng badge `⚡ Thực chiến: ...` bên dưới các ô nhập tướng của `Phe địch` để giữ cân đối tuyệt đối chiều cao giữa cột `Phe mình` và `Phe địch`.
   - Chuyển lưu tạm trạng thái (`ark_gvg_calculator_state`) sang **`sessionStorage`** (chỉ giữ trong phiên tab đang mở, tự dọn sạch khi đóng tab).
   - Khi bấm **"Điền vào bảng"** từ Thanh Điều Phối Nhanh (`?def=...&off=...`): reset sạch toàn bộ thông số cũ của các dòng bị ghi đè (`start: ""`, `end: "101"`, `speed: ""` cho `Phe mình`; `start: ""`, `end: ""`, xóa `bond`/`hp`/`hasImmunity` cho `Phe địch`) và xóa mảng kết quả `topResults` / `bottomResults` của tháp/vòng tương ứng.

3. **Xóa Sạch Trạng Thái Giả Trong `EquipmentModal.tsx` & Chuẩn Hóa Favicon (`app/layout.tsx`)**:
   - Khung **Gợi ý Build Meta** trong `EquipmentModal.tsx` chỉ hiển thị khi có `meta_build` hoặc `character_bond_stats` thật từ DB; ẩn hoàn toàn khung này nếu nhân vật chưa có dữ liệu.
   - Chuẩn hóa `metadata` (`title: "Ark Re:Code Web Hub"`, cấu hình `icons`) trong `app/layout.tsx` sẵn sàng nhận `app/icon.png` hoặc `public/favicon.ico`.


---

## 📐 29. GIAO DIỆN PHẲNG SẮC NÉT & TỐI ƯU MOBILE TRÀN VIỀN (PHASE 4.11)
1. **Dọn Gọn Header Trên Mobile (`components/Navbar.tsx`)**:
   - Ẩn nút hướng dẫn `?` trên Mobile (`hidden md:inline-flex`) vì ngăn kéo Mobile (`≡`) đã có sẵn nút "Hướng dẫn sử dụng Hub".
   - Thanh Header trên Mobile (`h-14 md:h-16 px-3 sm:px-6 lg:px-8`) giữ gọn 4 phần tử cân đối: `Logo` bên trái, cụm `Avatar/Đăng nhập` + `Đổi Sáng/Tối` + `Menu ≡` bên phải.

2. **Phong Cách Phẳng & Tràn Viền Đồng Bộ Toàn Website**:
   - Loại bỏ các khung bo tròn bong bóng lớn (`rounded-3xl`, `rounded-2xl`) và tình trạng khung lồng khung; chuyển sang khối phẳng `rounded-lg` / `rounded-xl` kèm viền mảnh `1px` (`border-slate-200 dark:border-slate-800`) và đường kẻ phân tách (`border-t` / `divide-y`).
   - Chuẩn hóa padding gọn (`px-3 sm:px-6 lg:px-8`) trên Trang Chủ `/`, `/gvg`, `/codes`, `/leaderboard`, `/donate`, `/profile`, `/profile/[id]`, và `/settings` để tối ưu không gian màn hình 360px–430px.

3. **Thanh 3 Tab Chính & Căn Đều Hàng Nút Trang Chủ (`app/page.tsx`, `GVGMatchupTab.tsx`)**:
   - Thanh 3 Tab (`PvP Matchup`, `Đơn Mục Tiêu`, `Meta Tier List`) sử dụng `grid grid-cols-3 gap-1 p-1 rounded-lg w-full` với chữ `text-[11px] sm:text-sm font-semibold whitespace-nowrap` giúp không bị cắt chữ trên màn hình 360px.
   - Bàn Chiến Thuật căn đều 3 hàng nút: Hàng 1 (`Đổi phe`, `Xóa Thủ`, `Xóa Công` — `grid-cols-3`), Hàng 2 (`Làm trống`, `Ghi chú`, `Sao chép` — `grid-cols-3`), Hàng 3 (`Tính tốc GVG`, `Lưu Chiến Thuật` — `grid-cols-2`).

4. **Thanh Chọn 4 Tháp Rõ Ràng & Phẳng Hóa `/gvg` (`components/GVGCalculator.tsx`)**:
   - Hiển thị đầy đủ cả 4 nút (`Tháp trên`, `Tháp giữa`, `Tháp dưới`, `Nhà chính`) theo lưới `grid grid-cols-2 sm:grid-cols-4 gap-2 w-full`, loại bỏ nút `+ Thêm tháp tính tốc` chung chung.
   - Gỡ bỏ các khung bo tròn lồng nhau bên trong mỗi tháp; phân tách `Team trên` / `Team dưới` và `Phe mình` / `Phe địch` bằng đường kẻ ngang mảnh (`border-t` / `divide-y`), đồng thời căn đều các cụm nút hành động của từng tháp theo `grid-cols-2 sm:flex sm:flex-wrap`.


---

## 🛠️ 22. CHUẨN HÓA TIẾNG VIỆT, AVATAR TÙY CHỈNH & NHÂN 10X ĐIỂM THƯỞNG (PHASE 4.12)
1. **Sửa Lỗi Tạo Tag UUID, Tìm Kiếm Tiếng Việt Không Dấu & Font Chữ**:
   - **Tạo Tag (`components/admin/AdminMasterDataTab.tsx`)**: Tuyệt đối không truyền chuỗi slug vào cột `id` khi `insert` vào `master_tags` (để PostgreSQL tự sinh UUID); chuẩn hóa tiếng Việt bằng `normalizeVietnamese()` (`"Khắc Chế"` → `"khac-che"`) cho cột `slug` (có fallback an toàn nếu schema chưa có `slug`).
   - **Tìm Kiếm Thông Minh (`matchesVietnameseSearch()` trong `utils/supabase.ts`)**: Áp dụng chuẩn hóa không phân biệt dấu tiếng Việt cho bộ lọc ở `/admin` (`AdminMasterDataTab`, `AdminModerationTab`), `/leaderboard`, `CharacterPicker`, `EquipmentModal` và `GVGCalculator`.
   - **Font Chữ Tiếng Việt (`app/layout.tsx`)**: Cấu hình `subsets: ["latin", "vietnamese"]` cho cả `Geist` và `Geist_Mono`.
2. **Đổi Avatar Tùy Chỉnh Ưu Tiên Ảnh Riêng (`getUserAvatar`)**:
   - Helper `getUserAvatar(profile)` trả về `profile?.custom_avatar_url || profile?.avatar_url || null` được áp dụng đồng bộ trên `Navbar`, `/profile`, `/profile/[id]`, `/leaderboard`, `/admin` (`AdminModerationTab`), `GVGMatchupTab`, `CounterList` và `MetaTierListTab`.
   - Tại `app/profile/page.tsx`: Nén ảnh tải lên qua HTML5 `<canvas>` xuống `256×256px` WebP (`< 100KB`, có fallback JPEG), upload lên Supabase Storage bucket `avatars` tại `${user.id}/avatar.webp` với `?t=${Date.now()}`, hỗ trợ nhập URL ảnh trực tiếp hoặc nút `"Dùng lại ảnh Google"`, và phát sự kiện `"ark-profile-updated"` để `Navbar` cập nhật tức thì.
3. **Nhân 10x Điểm Thưởng (`+20đ` / giải pháp, `+100đ` / vote)**:
   - Đồng bộ công thức `calculateContributorPoints(solutions, votes, penalty)` (`solutions * 20 + votes * 100 - penalty`) trên `/leaderboard`, `/profile`, `/profile/[id]`, `AdminModerationTab`, `GuideModal` và View `contributor_leaderboard` trong `database/supabase_migration.sql`. Giữ nguyên toàn bộ 20 mốc `RANK_TIERS`.

---

## 💛 23. THƯỞNG ĐIỂM & VINH DANH MẠNH THƯỜNG QUÂN (PHASE 4.13)
1. **Logic Tính Điểm & Huy Hiệu Supporter (`utils/supabase.ts`)**:
   - Cập nhật `calculateContributorPoints(solutions, votes, penalty = 0, totalDonated = 0)` với mức quy đổi `Math.floor(totalDonated / 1000) * 50` (`+50đ` cho mỗi `1.000đ` donate đã xác minh).
   - Helper `getSupporterBadge(totalDonated)`: `>= 500.000đ` trả về `{ label: 'Đại Mạnh Thường Quân', tier: 'diamond' }`, `> 0` trả về `{ label: 'Mạnh Thường Quân', tier: 'gold' }`, `0` trả về `null`.
2. **Liên Kết Tài Khoản & Bảng Vàng Tri Ân (`/donate` & `AdminModerationTab.tsx`)**:
   - Người dùng đăng nhập khi gửi xác nhận ủng hộ tại `app/donate/page.tsx` tự động đính kèm `user_id` và điền sẵn `ingame_name || display_name`.
   - **Bảng Vàng Tri Ân**: Hiển thị avatar qua `getUserAvatar`, huy hiệu `Mạnh Thường Quân` / `Đại Mạnh Thường Quân`, và điểm thưởng quy đổi tương ứng.
   - `AdminModerationTab.tsx` (Sub-tab `4. Duyệt Đóng Góp`): Hiển thị trạng thái liên kết tài khoản và dropdown chọn `user_id` từ danh sách `profiles` để Admin gắn/sửa cho bất kỳ khoản ủng hộ nào.
3. **Đồng Bộ Điểm & Vinh Danh Trên Leaderboard, Hồ Sơ, Hướng Dẫn & SQL**:
   - `/leaderboard`, `/profile`, `/profile/[id]` truy vấn và cộng điểm donate đã xác minh (`is_verified = true`), hiển thị huy hiệu vinh danh và viền avatar ánh vàng (`ring-2 ring-amber-400`) cho thành viên có `total_donated > 0`.
   - `GuideModal.tsx` Tab `3. Điểm & Rank` bổ sung dòng quy đổi `+50 điểm` / `1.000đ` ủng hộ.
   - `database/supabase_migration.sql` (Mục 15): Định nghĩa lại view `contributor_leaderboard` join `public.donations` (`is_verified = true AND user_id IS NOT NULL`) và bổ sung RLS Admin cập nhật `donations`.


---

## ✨ 24. HỆ THỐNG KHUNG HÌNH THOI 45° SẮC NÉT & BỐ CỤC BẢNG XẾP HẠNG RESPONSIVE (PHASE 4.14–4.17)
1. **Keyframes & Foil Shimmer (`app/globals.css`)**:
   - Cung cấp hiệu ứng `ark-diamond-cw` (20s), `ark-diamond-ccw` (26s), `ark-diamond-breathe` (3.6s), `ark-border-flow` / `ark-border-flow-silver` / `ark-border-flow-bronze`, `ark-crown-float`, `ark-card-shimmer` (đặt trong `@layer components` để không đè `position: absolute` của Tailwind v4), `ark-text-shine` và `.ark-supporter-badge` (tối ưu GPU, tương phản cao trên cả Light/Dark Mode, tôn trọng `prefers-reduced-motion`).
2. **Component `components/DecoratedAvatar.tsx` (Vương Miện 3 Đỉnh + Khung Hình Thoi Xoay Ngược Chiều)**:
   - **Khung Hình Thoi Hình Học (`GeometricDiamondCrest`)**: Loại bỏ hoàn toàn vòng nguyệt quế nhiều lá và hạt tròn quỹ đạo để chống răng cưa; dùng khung vuông xoay 45° lồng nhau xoay ngược chiều (`ark-diamond-cw` / `ark-diamond-ccw`) kết hợp nhịp thở phóng to thu nhỏ (`ark-diamond-breathe`) cho `rank === 1` (Vàng Kim – Hổ Phách + 4 điểm sáng `animate-pulse`), `rank === 2` (Bạch Kim – Xanh Băng) và `rank === 3` (Đồng Ánh Kim), kết hợp cùng **Vương Miện 3 Đỉnh** (`TopRankCrownSvg` nhấp nhô `ark-crown-float`).
   - **Mạnh Thường Quân (`totalDonated > 0`)**: Ngoài Top 3 hiển thị viền tròn kim loại kép vàng kim siêu mảnh căn đồng tâm tuyệt đối (`-inset-1`) kèm vệt sáng lướt ngang nhẹ nhàng (không gắn vương miện); nếu nằm trong Top 1–3 thì cộng hưởng ánh hào quang vàng ấm phía sau khung hình thoi.
   - Chia sẻ `SupporterBadgePill` (kèm `whitespace-nowrap`) đồng bộ trên `/leaderboard`, `/donate`, `/profile` và `/profile/[id]`.
3. **Bố Cục Top 3 Responsive, Thanh Nổi Đáy & Trang Donate**:
   - **Mobile (`< md`)**: Giữ bục vinh danh 3 cột dọc (`#2` – `#1` – `#3`); trên `/donate`, thẻ Bảng Vàng Tri Ân chuyển sang `flex-col sm:flex-row` kèm `whitespace-nowrap` để cụm tiền tệ (`self-end`) không đè lên huy hiệu Mạnh Thường Quân.
   - **Desktop (`md:`+)**: Hiển thị 3 thẻ nằm ngang (`md:grid-cols-3`) thoáng đãng kèm số thứ hạng chìm (`01`, `02`, `03`) ở góc phải, viền gradient và Foil Shimmer cho cả 3 thẻ Top 1, 2, 3.
   - **Thanh nổi đáy**: Ẩn trên Desktop (`md:hidden`) để không che tiêu đề Bảng Tổng Sắp và tránh trùng lặp banner đầu trang; tăng `pb-24 md:pb-12` trên container để không che dòng cuối trên Mobile.


---

## 🧹 25. CHUẨN HÓA TRUY VẤN MATCHUPS & DỌN DẸP CẤU TRÚC THƯ MỤC GỐC (PHASE 4.19)
1. **Loại Bỏ Truy Vấn `defense_team` Trên `matchups` (`components/matchup/GVGMatchupTab.tsx`)**:
   - Xóa bỏ nhánh fallback `.eq("defense_team", JSON.stringify(defenseNames))` (lỗi PostgreSQL `42703`), kiểm tra trùng lặp đội hình thủ hoàn toàn bằng `matchup_hash`; giữ nguyên map `defense_team` phía client trong `AdminModerationTab.tsx` và `utils/supabase.ts`.
2. **Tổ Chức Lại Thư Mục Gốc**:
   - `database/`: Lưu `supabase_schema.sql`, `supabase_migration.sql`, `supabase_rls_policies.sql`.
   - `docs/`: Lưu `ROADMAP.md`.
   - `scripts/`: Lưu `scrape_characters.py` (cập nhật đường dẫn xuất `data/characters.json`).
   - `data/`: Lưu `characters.json` (xóa bản trùng ở thư mục gốc).
   - `python_bot/`: Lưu `yolov8n.pt` (cập nhật `train_ai.py`) và `runs/` (bỏ theo dõi & ignore trong `.gitignore`).
   - Rút gọn `AGENTS.md` thành 1 dòng tham chiếu `AI_INSTRUCTIONS.md`, xóa `CLAUDE.md`, và bổ sung `tsconfig.tsbuildinfo` + `python_bot/runs/` vào `.gitignore`.


---

## 🛠️ 26. TINH CHỈNH GIAO DIỆN GÓI 1 (PHASE 4.20)
1. **Header Tối Giản & Bảo Mật Email (`components/Navbar.tsx`, `app/profile/page.tsx`)**:
   - Xóa bỏ khối khung icon chiếc khiên cạnh chữ `ARK:RECODE`, đưa logo và badge `HUB` sát lề trái.
   - Xóa hoàn toàn địa chỉ `user.email` khỏi menu thả xuống trên Header và thẻ thông tin đầu trang Hồ Sơ Cá Nhân.
2. **Sửa Dính Ghi Chú Trên Bàn Chiến Thuật (`components/matchup/GVGMatchupTab.tsx`)**:
   - Ngay sau khi lưu chiến thuật thành công hoặc khi bấm `Làm trống`, tự động reset `strategyNote` về `""` và đóng khung `showNote` (`false`).
   - Khi khung ghi chú đang tắt (`!showNote`), ép giá trị gửi lên database (và copy) thành `""` để tuyệt đối không gửi dữ liệu cũ.
3. **Cắt Gọn Tên Tướng Giữ Phần Đuôi (`utils/supabase.ts` -> `formatShortCharName`)**:
   - Bổ sung `formatShortCharName(name, maxLength = 12)` ưu tiên ranh giới từ từ phải sang trái kèm tiền tố `...` (VD: `"Spider Lily Julia"` → `"...Lily Julia"`), gắn `title={fullName}` trong `CharacterCard.tsx`, `app/profile/page.tsx`, `app/profile/[id]/page.tsx` và `AdminModerationTab.tsx`.
4. **Sửa Đè Chữ Mobile Trên Admin (`components/ui/BackButton.tsx`, `components/admin/AdminModerationTab.tsx`)**:
   - Thêm `whitespace-nowrap shrink-0` cho nút `Quay lại` và chuyển hàng tiêu đề thẻ bài chờ duyệt sang `flex-wrap items-center justify-between gap-2`.


---

## 🛠️ 27. ĐẠI TU LAYOUT BÀN CHIẾN THUẬT, GIẢI MÃ & MODAL BOND/GEAR GÓI 2 (PHASE 4.21)

- **Auto-refresh danh sách giải mã khi lưu bài mới (`components/matchup/GVGMatchupTab.tsx`):**
  - Chuyển kiểm tra cache sang `lastSearchedHashRef` & `countersCountRef`, hỗ trợ `fetchCounters(forceRefresh = false)`.
  - Sau khi insert thành công vào `counters` và `team_members`, gọi ngay `await fetchCounters(true)` để ép tải lại danh sách giải pháp cho `matchup` hiện tại kể cả khi `matchup.id` / `matchup_hash` đã tồn tại từ trước.
- **Ưu tiên Top Bond & Tối ưu Modal Bond/Gear (`components/matchup/EquipmentModal.tsx`):**
  - Bổ sung `findMatchingBondId`, `communityBondRankMap` (theo `usage_count` giảm dần) và `metaTopBondId`; ghim **Top cộng đồng** và **Meta** lên đầu danh sách Bond kèm badge nhận diện, phần còn lại xếp theo bảng chữ cái.
  - Các pill Bond trong khung *Gợi ý Build Meta* bấm chọn được trực tiếp để trang bị ngay và chuyển sang tab Bond.
  - Trên Mobile (`< md`): thu gọn header/padding modal, mặc định thu gọn *Gợi ý Build Meta* thành 1 hàng tóm tắt kèm nút `Xem gợi ý` / `Thu gọn`, thu gọn thanh *Bond Đang Chọn* & *Gear Slots Tracker* để lộ ngay danh sách Bond/Gear bên dưới.
- **Đại tu Layout Bàn Chiến Thuật & Đội Hình Giải Mã (`app/page.tsx`, `GVGMatchupTab.tsx`, `CounterList.tsx`, `DroppableSlot.tsx`):**
  - Xóa bỏ scroll trap (`max-h-[420px] overflow-y-auto` ở `CounterList.tsx` và `lg:h-[calc(100vh-100px)] lg:overflow-hidden` ở `app/page.tsx`); cột `CharacterPicker` bên phải trên Desktop dùng `lg:sticky lg:top-20 lg:self-start`.
  - Trên Mobile (`< md`): thu nhỏ tiêu đề trang + ẩn mô tả phụ, gom các nút phụ trên Bàn Chiến Thuật vào menu `Thao tác ▾` + nút `Ghi chú` gọn gàng, tối ưu khoảng cách Arena 4v4 với `hideLabelOnMobile`, sắp xếp lại footer thẻ Giải Mã (1 hàng `Tính tốc` + `Dùng đội hình này`, đưa `Bài của bạn` & vote lên hàng trên), và thêm nút nổi góc dưới bên phải nhảy nhanh giữa `#tactical-board-top` và `#counter-solutions-section`.


---

## 🛠️ 28. SỬA BÀI GIẢI MÃ, BỘ LỌC/SẮP XẾP USER & MỞ KHÓA TÍNH TỐC GVG CHO VIEWER (PHASE 4.22 - GÓI 3)

1. **Luồng Sửa Đội Hình Giải Mã Giữ Nguyên Lượt Thích & Điểm (`/?edit=<counterId>`)**:
   - **Điểm vào**: Nút `✎ Sửa` trên thẻ bài ở `/profile` (tab *Bài giải mã của tôi*, tinh gọn header Mobile gồm Mode + Ngày đăng + Vote bên trái và `Sửa` + `Xóa` bên phải), trên `CounterList.tsx` và `MetaTierListTab.tsx` (cạnh badge `Bài của bạn`).
   - **Nạp ngược & Khóa Đội Thủ (`app/page.tsx`, `GVGMatchupTab.tsx`, `DroppableSlot.tsx`)**: Bọc `MatchupPage` trong `<Suspense>`, đọc `?edit=<counterId>`, tự chuyển chế độ `GVG`/`Arena`, nạp đầy đủ Đội Thủ, Đội Công (kèm Bond & Gear), Tag và Ghi chú (tự mở nếu có nội dung). Khóa toàn bộ thao tác thay đổi Đội Thủ trong lúc sửa kèm banner thông báo và nút `Hủy sửa`.
   - **Cập nhật bảo toàn dữ liệu**: Đổi nút thành `Cập Nhật Bài`, thực thi `UPDATE` trực tiếp trên `public.counters` (`note`, `tags`) và làm mới các slot `team_type = 'offense'` trong `public.team_members` cho đúng `counter_id` — tuyệt đối không xóa/tạo lại `counters` để giữ nguyên `id`, `votes`/`user_votes` và điểm xếp hạng. Cập nhật RLS `team_members` (`INSERT`/`UPDATE`/`DELETE`) trong `database/supabase_rls_policies.sql`.
2. **Hệ Thống Lọc & Sắp Xếp Phía User**:
   - `/profile` (*Bài giải mã của tôi*): Tìm kiếm theo tên tướng (thủ/công) hoặc ghi chú/tag không dấu (`matchesVietnameseSearch`), lọc chế độ (`Tất cả`, `GVG`, `Arena`) và sắp xếp (`Mới nhất`, `Cũ nhất`, `Nhiều lượt thích nhất`, `Ít lượt thích nhất`).
   - `MetaTierListTab.tsx`: Dropdown sắp xếp (`Phổ biến nhất (Nhiều giải pháp)`, `Nhiều vote nhất`, `Mới cập nhật`, `Ít giải pháp nhất`).
   - `CounterList.tsx`: Chuyển đổi nhanh `Hữu ích nhất` (mặc định) và `Mới nhất`.
3. **Mở Khóa `Tính Tốc GVG` Cho `Viewer` (Chỉ Yêu Cầu Đăng Nhập)**:
   - Cho phép mọi tài khoản đã đăng nhập (`Viewer`, `Contributor`, `Admin`) truy cập và sử dụng đầy đủ `/gvg` (`GVGCalculator.tsx`); gỡ icon khóa trên `Navbar.tsx` đối với người dùng đã đăng nhập.
   - Khách chưa đăng nhập truy cập `/gvg` hoặc bấm nút `Tính tốc` trên Bàn Chiến Thuật / CounterList / Meta Tier List sẽ nhận hộp thoại mời đăng nhập Google miễn phí thay vì thông báo thiếu quyền Contributor.
4. **Vá Hiển Thị Trên `Meta Tier List` (`CharacterCard.tsx`, `utils/supabase.ts`, `app/globals.css`)**:
   - Bỏ `truncate` đè lên chuỗi đã rút gọn từ `formatShortCharName` trên `CharacterCard.tsx` để tên tướng dài hiển thị gọn phần đuôi (`...Lily Julia`), không bị cắt hai đầu (`...Lily J...`).
   - Chuẩn hóa HSL & biến CSS `.ark-tag-dynamic` cho Tag chiến thuật (như tag `Khắc Chế` có mã màu tối/xám) để chữ và viền luôn sáng rõ trên Dark Mode.


---

## 🎨 29. `CustomSelect` DÙNG CHUNG, TRANG HỒ SƠ GỌN & CHỐNG GIẬT KHI CHUYỂN TAB (PHASE 4.23)

1. **Component `components/ui/CustomSelect.tsx` Dùng Chung**:
   - Thay thế toàn bộ `<select>` sắp xếp (Sort) tại `MetaTierListTab.tsx` và `app/profile/page.tsx` bằng `CustomSelect` (hỗ trợ `CustomSelectOption`, icon xoay `ChevronDown`, dấu tick `Check`, đóng bằng click ngoài / `Esc`, tự tính hướng mở trái/phải theo viewport để không tràn mép Mobile, đồng bộ Dark/Light Mode).
   - **Quy ước mới:** Các bộ lọc/sắp xếp dropdown ở những gói tính năng sau (bao gồm Admin Gói 4) ưu tiên tái sử dụng `components/ui/CustomSelect.tsx` thay cho `<select>` mặc định.
2. **Thiết Kế Lại Trang Hồ Sơ Cá Nhân (`app/profile/page.tsx`)**:
   - Thu gọn thẻ thông tin đầu trang (~1/2 chiều cao cũ) với 3 chỉ số gọn (`Bài đã đăng`, `Lượt thích`, `Tổng điểm`), thanh tiến độ đột phá mảnh (`h-1.5`), bỏ thanh 2 tab và tiêu đề trùng lặp.
   - Đưa toàn bộ form chỉnh sửa Avatar/IGN/Guild/UID/Bio vào **Modal Sửa Hồ Sơ** mở từ nút `✎ Sửa hồ sơ` cạnh `Đăng xuất` (đóng bằng `X` / backdrop / `Esc`).
   - Hiển thị bộ đếm động theo bộ lọc (`Đang hiển thị X bài` hoặc `Hiển thị Y / X bài` khi lọc/tìm kiếm), giới hạn mặc định **15 bài đầu** kèm nút `Xem thêm (... bài còn lại)` (reset về 15 khi đổi bộ lọc/sort) và `loading="lazy"` cho ảnh nhân vật/bond (`CharacterCard.tsx`).
3. **Chống Giật / Nháy Loading Khi Chuyển Tab Trình Duyệt**:
   - Tại `contexts/LanguageContext.tsx`, `components/Navbar.tsx`, `app/leaderboard/page.tsx`, `app/admin/page.tsx`: giữ nguyên reference `user` cũ nếu `prev?.id === nextUser?.id`, đồng thời bỏ qua reload profile trùng lặp khi nhận `TOKEN_REFRESHED` cho cùng `user.id`.
   - Đổi dependency `useEffect` từ `[user]` sang `[user?.id]` tại `app/profile/page.tsx`, `MetaTierListTab.tsx`, `CounterList.tsx`, `Navbar.tsx`, `GVGMatchupTab.tsx`, và chỉ hiện skeleton/spinner ở lần tải đầu khi chưa có dữ liệu (`!hasLoadedCountersRef.current`).


---

## 🧩 30. ĐỒNG BỘ HỒ SƠ CÔNG KHAI, PHÂN TRANG META & `BackToTopButton` (PHASE 4.24 — GÓI 3.5)

1. **Component Hồ Sơ Dùng Chung (`components/profile/`):**
   - `ProfileOverviewCard.tsx`: Thẻ thông tin hồ sơ thu gọn dùng chung giữa `/profile` và `/profile/[id]`, hỗ trợ `metaLine` và `actionsSlot` (truyền nút `Sửa hồ sơ` + `Đăng xuất` ở trang cá nhân).
   - `ProfileCountersSection.tsx`: Khối danh sách bài giải mã dùng chung, tích hợp tìm kiếm không dấu (`matchesVietnameseSearch`), lọc `Tất cả / GVG / Arena`, sắp xếp qua `CustomSelect`, bộ đếm động (`Đang hiển thị X bài` / `Hiển thị Y / X bài`), phân trang 15 bài + nút `Xem thêm (... bài còn lại)`, và ẩn nút `Sửa / Xóa` khi không phải bài của chính mình (`currentUserId === author_id`).
   - Điều hướng thông minh ở `app/leaderboard/page.tsx` & `app/profile/[id]/page.tsx`: Nếu bấm vào chính mình (`profileId === currentUser.id`) thì tự động chuyển thẳng sang `/profile`.
   - `app/profile/[id]/page.tsx` dùng `loadedTargetIdRef` theo `[userId]` (không phụ thuộc `[user]`) để chống nháy loading khi chuyển tab trình duyệt.
2. **Phân Trang & Lazy Loading `Meta Tier List` (`components/matchup/MetaTierListTab.tsx`, `UserAvatar.tsx`):**
   - Hiển thị mặc định **15 đội hình đầu tiên** kèm nút `Xem thêm (... đội hình còn lại)` (+15 mỗi lần bấm), tự động reset về `15` khi đổi chế độ (`GVG`/`Arena`), từ khóa, Tag hoặc tiêu chí sắp xếp (`CustomSelect`). Bổ sung `loading="lazy"` trên `UserAvatar.tsx` (kết hợp `CharacterCard.tsx`).
3. **Nút Cuộn Nhanh Lên Đầu Trang (`components/ui/BackToTopButton.tsx`):**
   - Viên thuốc nổi gọn đồng bộ với nút `↑ Bàn đấu`, hiển thị mượt khi cuộn quá `350px` trên cả PC lẫn Mobile.
   - Gắn tại `MetaTierListTab.tsx`, `app/profile/page.tsx`, `app/profile/[id]/page.tsx`, `app/leaderboard/page.tsx` (đặt `bottom-20 md:bottom-6` khi có thanh sticky hạng cá nhân để tuyệt đối không đè lên nhau trên Mobile), và `AdminMasterDataTab.tsx` / `AdminModerationTab.tsx`.


---

## 🛡️ 31. BỘ LỌC, SẮP XẾP & PHÂN TRANG ADMIN TOÀN DIỆN (PHASE 4.25 — GÓI 4)

1. **Nâng cấp `components/ui/CustomSelect.tsx` Render Qua React Portal**:
   - Dropdown list render bằng `createPortal(..., document.body)` với `position: fixed`, `zIndex: 99999`, tự động bám tọa độ khi scroll/resize, kẹp ngang không tràn mép viewport và tự động đảo hướng mở lên trên (`openUpward`) khi chạm đáy màn hình — chống cắt xén hoàn toàn bên trong bảng `overflow-x-auto`.
   - Toàn bộ khu vực Admin (`AdminMasterDataTab.tsx`, `AdminModerationTab.tsx`) không còn thẻ `<select>` mặc định của trình duyệt.
2. **Quản Lý Tướng & Bond (`components/admin/AdminMasterDataTab.tsx`)**:
   - **Tab Tướng**: Tìm kiếm không dấu, lọc theo **Hệ** (`Flame`/`Water`/`Nature`/`Light`/`Dark`), **Class**, **Số sao** (`5★`/`4★`/`3★`), **Trạng thái** (`Đang bật`/`Đang ẩn`) và sắp xếp (`Tên A→Z`, `Tên Z→A`, `Sao cao→thấp`, `Sao thấp→cao`, `Theo Hệ`, `Theo Class`) bằng `CustomSelect`; hiển thị bộ đếm động `Hiển thị X / Y tướng` + nút `Đặt lại`; gỡ cuộn lồng cố định (`max-h`), phân trang **24 tướng đầu + `Xem thêm`**, `loading="lazy"` và `BackToTopButton`.
   - **Tab Bond**: Tìm kiếm song song theo tên EN & `name_vi` không dấu, lọc theo **Class**, **Trạng thái** và **Tình trạng dữ liệu** (`Thiếu ảnh`, `Thiếu tên tiếng Việt`, `Đầy đủ thông tin`), sắp xếp (`Tên A→Z`, `Tên Z→A`, `Theo Class`, `Đang ẩn lên đầu`, `Đang bật lên đầu`) bằng `CustomSelect`; hiển thị bộ đếm động + nút `Đặt lại`; gỡ cuộn lồng, phân trang **24 Bond đầu + `Xem thêm`**, `loading="lazy"` và `BackToTopButton`.
3. **Quản Lý Thành Viên & Kiểm Duyệt Counter (`components/admin/AdminModerationTab.tsx`)**:
   - **Tab Thành Viên**: Dải thống kê cơ cấu phân quyền (`X Admin • Y Contributor • Z Viewer`), tìm kiếm không dấu theo tên hiển thị/IGN/UID, lọc theo **Phân quyền**, **Liên kết UID**, **Điểm phạt**, sắp xếp đa tiêu chí (`Tên A→Z`, `Quyền`, `Điểm phạt`, `Mới tham gia`, `Tham gia lâu nhất`), bộ đếm động + nút `Đặt lại`, và đổi cột phân quyền + liên kết Donate sang `CustomSelect` Portal.
   - **Tab Kiểm Duyệt Counter**: Fetch kèm `counters.tags` và `matchups.mode`; thanh công cụ tìm kiếm (tên tướng thủ/công, tác giả, ghi chú, tag), lọc chế độ (`Tất cả`, `GVG`, `Arena`), sắp xếp (`Mới nhất`, `Cũ nhất`, `Nhiều lượt thích nhất`, `Ít lượt thích nhất`) qua `CustomSelect`, bộ đếm động + nút `Đặt lại`, phân trang **15 bài đầu + `Xem thêm`**, `loading="lazy"` và `BackToTopButton`.
4. **Hoàn Thiện UX/UI Khu Vực Quản Trị (`/admin` — Hướng 1 Gói 4)**:
   - **Header & Mobile Guard (`app/admin/page.tsx`)**: Xóa khung icon viền hồng bên trái tiêu đề, thu gọn header trên Mobile (ẩn mô tả phụ dài dòng), và bổ sung cơ chế phân tầng thông minh trên `< md` cho 2 tab nhập liệu nặng (`2. Meta & Telemetry`, `3. Dữ Liệu Game & Tag`) kèm nút `Vẫn mở trên điện thoại`; luôn mở trực tiếp *Kho Giftcode* và *Kiểm Duyệt & Thành Viên*.
   - **Form Thu Gọn & Tag Chiến Thuật (`AdminMasterDataTab.tsx`)**: Mặc định thu gọn toàn bộ form thêm mới (Tướng, Bond, Set Gear, Tag) sau nút `+ Thêm ... mới` (tự đóng sau khi lưu/hủy, tự mở khi bấm Sửa); sửa thẻ Tag dùng `flex-wrap` + `whitespace-nowrap` tránh vỡ dọc.
   - **Meta & Telemetry (`AdminTelemetryTab.tsx`)**: Áp dụng `formatShortCharName()` cho tên tướng thủ, bổ sung `CustomSelect` sắp xếp (`Mặc định`, `Chưa có % thắng lên đầu`, `Tỷ lệ thắng cao → thấp`, `Tỷ lệ thắng thấp → cao`), phân trang **15 đội hình đầu + `Xem thêm`**, `loading="lazy"` và `BackToTopButton`.
   - **Lưới Arena 4 Cột & Thẻ Thành Viên Mobile (`AdminModerationTab.tsx`)**: Bố cục thẻ bài Counter dùng `grid-cols-3` cho GVG và `grid-cols-2 sm:grid-cols-4` cho Arena (1 hàng ngang 4 cột trên PC/tablet) kèm bộ đếm `Đang hiển thị X / Y bài`; chuyển bảng Thành Viên sang dạng Thẻ dọc (Card) đầy đủ nút trên Mobile (`md:hidden`) và giữ nguyên bảng trên Desktop (`hidden md:block`).


---

## 🔥 32. HỆ THỐNG THỬ THÁCH GIẢI MÃ & CẤU HÌNH ĐỘNG (PHASE 5A — GÓI 5A)

1. **Cơ Sở Dữ Liệu & RPC (`database/migration_challenges_5a.sql`, `database/supabase_rls_policies.sql`)**:
   - `public.system_settings`: Lưu cấu hình động `challenge_config` (`max_open_per_user: 1`, `max_daily_per_user: 3`, `default_spam_penalty: 50`, `x3_boost_threshold: 3`); đọc công khai, chỉ `public.is_admin()` ghi/sửa/xóa.
   - `public.challenges`: Kèo thử thách liên kết `matchup_id` (`matchups.id`) & `author_id` (`profiles.id`), `status IN ('open', 'solved', 'closed')`, unique partial index `idx_challenges_unique_open_matchup` chống trùng kèo mở.
   - `public.challenge_boosts`: Lưu lượt `+1 Cần giải` (`PRIMARY KEY (challenge_id, user_id)`), RLS chặn tự boost kèo của chính mình hoặc boost kèo đã đóng.
   - 2 Postgres RPC `SECURITY DEFINER`: `create_challenge(p_mode, p_matchup_hash, p_defense_team, p_note)` (mở cho cả `Viewer`/`Contributor`/`Admin`, kiểm tra `char_length(note) >= 10`, quota đang mở & quota theo ngày giờ Việt Nam `Asia/Ho_Chi_Minh`, tự tạo `matchups` + `team_members` nếu chưa có) và `close_own_challenge(p_challenge_id)`.
2. **Trang Thử Thách (`/challenges`) & Navbar (`components/Navbar.tsx`)**:
   - Mục `Thử Thách` trên Navbar (Desktop & Mobile drawer) kèm badge đếm kèo `open` live qua sự kiện `ark-challenges-updated`.
   - `app/challenges/page.tsx`: Bộ lọc trạng thái (`Đang mở`, `Đã phá giải`, `Của tôi`), lọc chế độ (`Tất cả`, `GVG`, `Arena`), tìm kiếm không dấu, sắp xếp (`Mới nhất`, `Nhiều người cần nhất`, `Thưởng cao nhất (x3 → x2)`) bằng `CustomSelect`, badge thưởng `x2 (+40đ)` / `x3 (+60đ)`, toggle `+1 Cần giải`, nút `Đóng` kèm modal xác nhận, nút `⚡ Phá Giải Ngay` cho `Contributor`/`Admin`, phân trang 15 mục và `BackToTopButton`.
3. **Tích Hợp Bàn Chiến Thuật (`GVGMatchupTab.tsx`, `CounterList.tsx`, `app/page.tsx`)**:
   - Thanh nhắc 1 dòng gọn đầu `GVGMatchupTab.tsx` khi có thử thách `open`; hỗ trợ `?def=...&mode=...` và `?post_challenge=1` trên `app/page.tsx`.
   - Trong `CounterList.tsx`: tự kiểm tra `matchup_hash` đội thủ đã chọn; nếu có kèo `open` thì hiển thị trạng thái + nút `+1 Cần giải` tại chỗ; nếu chưa có thì hiển thị CTA & Modal Đăng Thử Thách (`create_challenge` RPC, ghi chú tối thiểu 10 ký tự, hiện hạn mức cá nhân đọc từ `system_settings`).
4. **Modal `Cách tính điểm` & Dọn Gọn Mobile (`ScoringRulesModal.tsx`, `app/leaderboard/page.tsx`, `ProfileOverviewCard.tsx`)**:
   - `ScoringRulesModal.tsx`: Đọc động `x3_boost_threshold` từ `system_settings`, trình bày quy đổi điểm, quy tắc chống farm điểm và 20 mốc Cảnh Giới.
   - Thay chuỗi công thức dài ở đầu `/leaderboard` và đáy `ProfileOverviewCard.tsx` bằng nút gọn `ⓘ Cách tính điểm`; ẩn hộp *Vị trí của bạn* trên Mobile (`hidden sm:flex`) tại `/leaderboard`.
   - Vá bỏ `+ ` thừa trên 4 nút thêm mới ở `AdminMasterDataTab.tsx`.


---

## ⚡ 33. PHÁ GIẢI THỬ THÁCH, THƯỞNG x2–x3 & ADMIN CẤU HÌNH ĐỘNG (PHASE 5B — GÓI 5B)

1. **Tinh Chỉnh UI 5A & Danh Xưng Thống Nhất**:
   - Đổi toàn bộ danh xưng `Chiến Thuật Gia` thành **`Chiến Lược Gia`** (`app/leaderboard/page.tsx`, `app/profile/[id]/page.tsx`, `contexts/LanguageContext.tsx`), rút gọn tiêu đề bảng dưới Top 3 tại `/leaderboard` thành `Toàn Server`.
   - Tại `app/challenges/page.tsx`: chỉ hiện nút `Đóng` cho chính tác giả (`author_id === user?.id`), bỏ emoji `⚡` thừa trên nút `Phá Giải Ngay`, và hiển thị tổng người cần giải (`1 + boosts_count`) trên nút `+1 Cần giải (X)`.
   - Làm mới `ScoringRulesModal.tsx` theo phong cách tối giản slate/zinc kết hợp màu nhấn cyan/sky cho số điểm, bỏ dòng `(penalty_points)` và thu gọn bảng 20 Cảnh Giới vào khối đóng/mở mặc định thu gọn (`Xem bảng 20 Cảnh Giới`); đồng thời xóa Tab `3. Điểm & Rank` khỏi `GuideModal.tsx`.
2. **Luồng Phá Giải Thử Thách (`/?challenge=<id>`)**:
   - `app/page.tsx` & `GVGMatchupTab.tsx` đọc `?challenge=<id>`, kiểm tra trạng thái `open`, tự chuyển đúng chế độ `GVG`/`Arena`, nạp đầy đủ Đội Thủ kèm Bond/Gear và khóa cứng Đội Thủ (`isDefenseLocked`).
   - Hiển thị **Banner Thử Thách** (tác giả, yêu cầu chi tiết, badge thưởng `x2 (+40đ)` / `x3 (+60đ)`, cảnh báo tự giải chỉ nhận +20đ cơ bản nếu `author_id === user?.id`, nút `Hủy phá giải`).
   - Đổi nút lưu thành `Lưu & Phá Giải Thử Thách`, sau khi tạo giải pháp `counters` + `team_members` (`offense`) gọi `supabase.rpc('resolve_challenge', { p_challenge_id, p_counter_id })`, phát sự kiện `ark-challenges-updated`, xóa `?challenge` và tải lại danh sách giải mã.
3. **Đồng Bộ Điểm Thưởng Trên Bảng Xếp Hạng & Hồ Sơ (`utils/supabase.ts`, `/leaderboard`, `/profile`, `/profile/[id]`)**:
   - `calculateContributorPoints()` nhận tham số thứ 5 `challengeBonusPoints`; `fetchUserChallengeBonusPoints()` tính tổng thưởng mở kèo (+20đ khi được giải) và thưởng phá giải (`+(multiplier - 1) * 20đ` khi khác tác giả) đồng bộ từ bảng `challenges` & view `contributor_leaderboard` (SQL lưu trữ tại `database/migration_challenges_5b.sql`).
4. **Tab Con Admin `4.3 Thử Thách & Cấu Hình` (`components/admin/AdminModerationTab.tsx`)**:
   - **Phần A (Cấu Hình Động)**: Chỉnh trực tiếp 4 tham số `challenge_config` trong `public.system_settings` (`max_open_per_user`, `max_daily_per_user`, `default_spam_penalty`, `x3_boost_threshold`) và bấm `Lưu Cấu Hình`.
   - **Phần B (Kiểm Duyệt Thử Thách)**: Lọc theo trạng thái (`open`/`solved`/`closed`), chế độ (`GVG`/`Arena`), tìm kiếm không dấu, hiển thị đội hình phòng thủ gọn bằng `CharacterCard` (`flex-wrap`), hỗ trợ `Xóa` (0 phạt) và `Xóa rác & Phạt` gọi RPC `admin_delete_challenge`.
5. **Hotfix 5B.1 (Đồng Bộ Trạng Thái, Khóa Cuộn Modal & Trigger Xóa Counter)**:
   - **Chống treo nạp `?challenge=` & đồng bộ Navbar**: Tách `activeChallenge` khỏi dependency của `useEffect`, dùng `challengeLoadSeqRef` + `dismissedChallengeIdsRef` và dọn `?post_challenge=1` trong `GVGMatchupTab.tsx`; `Navbar.tsx` làm mới badge `open` cả khi đổi `pathname` lẫn khi nhận sự kiện `CustomEvent("ark-challenges-updated")` từ mọi luồng tạo/đóng/xóa/phá giải.
   - **Khóa cuộn nền Modal & UI Mobile**: Khóa `document.body.style.overflow = "hidden"` và thêm `overscroll-contain` cho `ScoringRulesModal`, `GuideModal`, `ConfirmModal`, Modal Đăng Thử Thách (`CounterList`) và Modal Sửa Hồ Sơ (`/profile`); thêm `shrink-0 whitespace-nowrap` cho nút `Đã hiểu`.
   - **Tối ưu BXH & Thử Thách**: Cân đối 3 nút đầu `/leaderboard` trên Mobile (icon Làm mới cùng hàng tiêu đề, 2 nút chính chia đều `grid-cols-2`), ẩn thanh sticky đáy khi `isLoading === true`; ẩn banner/CTA Thử Thách lặp trong `CounterList` khi `isResolvingChallenge` và rút gọn nút lưu thành `Lưu & Phá Giải`; đồng bộ đếm `+1 Cần giải (1 + boosts_count)` và mốc `x3_boost_threshold` động từ `system_settings`.
   - **Trigger & Cảnh báo xóa Counter gắn Thử Thách**: Lưu SQL Trigger `BEFORE DELETE` trên `public.counters` tại `database/migration_challenges_5b1_hotfix.sql` (tự mở lại `open` nếu trong 7 ngày & không trùng, ngược lại `closed`); kiểm tra `solved_by_counter_id` và hiện cảnh báo rõ trong hộp xác nhận xóa tại `/profile` và `AdminModerationTab`.
6. **Gói 5B.2 (`Xem counter` tại chỗ trên `/challenges` & Chuẩn hóa tiêu đề BXH)**:
   - **`app/challenges/page.tsx` & `app/page.tsx`**: Truy vấn kèm đếm `counters` theo `matchup_id`, đổi nút sang `Nạp vào Bàn Chiến Thuật →` (hỗ trợ cả `?def=` và `?off=`), bổ sung accordion `Xem counter (X) ▾` tải lazy & cache theo `matchup_id`, hiển thị đội hình công + Bond/Gear + tag + ghi chú + tác giả + lượt thích + `Tính tốc GVG`; với kèo `Đã phá giải` ưu tiên đưa bài khớp `solved_by_counter_id` lên đầu kèm nhãn `Lời giải phá giải`.
   - **`app/leaderboard/page.tsx`**: Bỏ `truncate` trên `<h1>` (`text-base sm:text-2xl leading-tight`) để Mobile hiển thị trọn vẹn `BẢNG XẾP HẠNG CHIẾN LƯỢC GIA` cùng nút `Làm mới` trên cùng hàng, và đổi tiêu đề bảng dưới Top 3 thành `Bảng Xếp Hạng Toàn Server`.


---

## 📱 34. KHUNG ĐIỀU HƯỚNG MOBILE, CHỐNG NHÁY AVATAR/THEME & TỐI ƯU 4 MÀN HÌNH MOBILE (ĐỢT 6.2A & 6.2B)

1. **Chống Nháy Avatar Google & Chống Nháy Trắng FOUC (`utils/supabase.ts`, `contexts/LanguageContext.tsx`, `app/layout.tsx`, `components/Navbar.tsx`, `app/profile/page.tsx`)**:
   - Cache đường dẫn avatar đã xác nhận từ bảng `profiles` vào `localStorage` theo từng tài khoản (`ark_custom_avatar_${user.id}`); tự động xóa sạch cache khi đăng xuất (`clearCachedUserAvatar`). Khi chưa có cache và đang chờ `profiles`, hiển thị vòng tròn Skeleton `animate-pulse` đúng kích thước Avatar (`isLoading`), tuyệt đối không lấy tạm `user.user_metadata.avatar_url`.
   - Chèn inline blocking `<script>` trong `<head>` của `app/layout.tsx` đọc `localStorage.getItem('ark_theme')` (mặc định `dark` khớp `ThemeProvider`) và gắn ngay class `.dark` + `color-scheme` trước khung hình đầu tiên, chấm dứt hoàn toàn FOUC nháy trắng khi reload.
2. **Bottom Nav 5 Mục Mobile, Header Mobile Gọn & Đồng Bộ `?tab=meta` (`components/Navbar.tsx`, `app/page.tsx`, `BackToTopButton.tsx`, `ScoringRulesModal.tsx`, `app/profile/page.tsx`)**:
   - Giữ nguyên 100% bảng màu tối sâu / sáng sạch của `main`, bộ icon `lucide-react` và toàn bộ bố cục Desktop (`md:` trở lên).
   - Ẩn tạm nút tab `Đơn Mục Tiêu` (giữ nguyên code); ẩn thanh chuyển tab con đầu trang chủ trên Mobile (`hidden md:flex`), đồng bộ 2 chiều `/?tab=meta`, và thay fallback `<Suspense>` tiếng Anh (`Loading Tactical Board...`) bằng tiếng Việt (`Đang tải bàn chiến thuật...`).
   - **Mobile Bottom Navigation Bar (`md:hidden`)**: Tách `MobileBottomNavWithParams` đọc trực tiếp `useSearchParams()` trong `<Suspense>` để reload `/?tab=meta` không chớp nhầm tab `Khắc Chế`. Gồm 5 mục (`Khắc Chế`, `Meta`, `Thử Thách` kèm badge live `openChallengesCount`, `Tính Tốc`, `BXH`).
   - **Mobile Header (`Navbar.tsx`)**: Bỏ nút menu 3 gạch và bỏ icon Tim khi chưa đăng nhập; sắp xếp đúng thứ tự `[Kho Code (Gift)] → [? Hướng dẫn] → [Sáng/Tối] → [Avatar / Đăng nhập tận cùng bên phải]`.
   - `BackToTopButton.tsx` thu gọn thành nút tròn `w-10 h-10 rounded-full` ở `bottom-[76px] right-3` trên Mobile; `ScoringRulesModal.tsx` đồng bộ nút `Đã hiểu` màu Cyan khớp `GuideModal`; `app/profile/page.tsx` bỏ `truncate` trên `HỒ SƠ CÁ NHÂN` và rút gọn nút bên phải thành `Cài đặt` trên Mobile.
3. **Ưu Tiên Danh Sách Giftcode & Cơ Chế Cảnh Giới Bí Ẩn `???` (`app/codes/page.tsx`, `ScoringRulesModal.tsx`, `fetchMaxServerScore`)**:
   - `/codes`: Bỏ nút `← Quay lại`, đưa bộ lọc, tìm kiếm và thẻ Giftcode lên thẳng màn hình đầu; thu gọn hướng dẫn nhập mã thành accordion đóng mặc định bên dưới.
   - `ScoringRulesModal`: Truy vấn nhẹ `maxServerScore` công khai từ `contributor_leaderboard`; mở đầy đủ `#1` → `highestReachedIndex` cùng 1 cảnh giới kế tiếp (`Kế tiếp`), che các cảnh giới cao hơn bằng `???` / `??? đ` kèm icon `Lock` và dòng thống kê `Đã khai mở X/20 cảnh giới`.
4. **Tối Ưu 4 Màn Hình Mobile Chính (`GVGMatchupTab.tsx`, `DroppableSlot.tsx`, `CounterList.tsx`, `MetaTierListTab.tsx`, `app/challenges/page.tsx`, `app/leaderboard/page.tsx`)**:
   - **Bàn Chiến Thuật Mobile**: Chống cắt chữ `Arena 4v4` (`whitespace-nowrap shrink-0`), giữ 4 ô `Arena 4v4` trên **1 hàng ngang (`grid-cols-4 gap-1.5`)** đồng kích thước `64px` với `GVG 3v3` (`DroppableSlot.tsx`), hạ độ chói nút `Tính tốc GVG` sang nền trầm viền mảnh, gỡ nút bay `↓ Giải mã`, và bỏ khung bọc icon khiên ở `CounterList.tsx`.
   - **Meta Tier List Mobile**: Rút gọn đầu trang còn 3 hàng (`GVG (X) / Arena (Y)`, `Search + Sort` cùng 1 hàng, Tag lọc cuộn ngang 1 hàng); bỏ nhãn mode lặp và đặt `Xem counter (X)` + `Nạp vào bàn →` cùng 1 hàng ngang trong mỗi thẻ.
   - **Thử Thách Mobile**: Bỏ khung bọc icon lửa và khung lồng khung bộ lọc; dùng tab trạng thái gạch chân Cyan phẳng, `Search + Sort` cùng 1 hàng, nút chính `+ Đăng Thử Thách` tông Cyan, và bỏ nút lặp ở trạng thái trống.
   - **Bảng Xếp Hạng Mobile**: Bỏ thanh sticky đáy, đưa banner `Thứ hạng #X` nội tuyến ngay dưới ô tìm kiếm (trả `BackToTopButton` về `bottom-[76px] right-3`), và thu gọn cụm Top 3 với nền tối sâu `slate-900` + viền kim loại Vàng/Bạc/Đồng + dải sáng mỏng viền trên.
5. **Zero-Flicker Auth/Role Cache, Mượt Mobile & Vá Dứt Điểm Bố Cục Mobile (Đợt 6.2C)**:
   - **Cache `userRole` & chặn nháy OAuth (`utils/supabase.ts`, `LanguageContext.tsx`, `Navbar.tsx`, `GVGMatchupTab.tsx`, `app/page.tsx`)**: Thêm `ark_cached_role_${user.id}` (xóa sạch khi đăng xuất); chặn hiển thị `Cần Contributor` / banner vàng khi `isRoleSyncing` (hiển thị trạng thái trung tính `Đang đồng bộ...`); chỉ đồng bộ `cloudTheme` khi thiết bị chưa lưu `ark_theme`; thay fallback `<Suspense>` bằng Skeleton tĩnh không chữ.
   - **Bottom Nav Android & GPU mượt (`app/globals.css`, `app/layout.tsx`, `Navbar.tsx`)**: Dùng `overflow-x-clip` + `min-h-[100dvh]` (bỏ `overflow-x-hidden` trên `html`/`body`), gỡ `backdrop-blur` trên Mobile (`md:backdrop-blur-md` chỉ cho PC Header), thêm `prefetch={true}` cho 5 mục Bottom Nav.
   - **Chuyển tab `Khắc Chế ↔ Meta` `0ms` & `React.memo` (`app/page.tsx`, `MetaTierListTab.tsx`, `CharacterCard.tsx`)**: Giữ mount `MetaTierListTab` sau lần mở đầu qua `hidden`/`block`, cache riêng từng mode `teamsCacheRef` kèm làm mới qua sự kiện `ark-meta-updated`; tách độc lập `gvgTotalCount` / `arenaTotalCount` (nâng `.limit(100)`), rút gọn placeholder tìm kiếm thành `"Tìm tên tướng..."`; bọc `React.memo(CharacterCard)`.
   - **Vá tràn `Thao tác ▾`, giao diện liền mạch & nút cuộn đầu bàn (`GVGMatchupTab.tsx`, `CounterList.tsx`, `app/page.tsx`)**: Trên `< sm`, Hàng 1 chỉ giữ `GVG 3v3 | Arena 4v4` và `Thao tác ▾` (đưa `Ghi chú ▾` lên cùng dòng `Tag Chiến Thuật:`); bỏ khung lồng khung cho Bàn Chiến Thuật & `CounterList` trên Mobile (giữ nguyên khung thẻ & 6 nút thao tác 1-chạm trên PC); khôi phục nút tròn `↑` nhảy về `#tactical-board-top` (`bottom-[76px] right-3`) chỉ hiện khi `window.scrollY > 350`.

---

## ⚡ 35. CÂN XỨNG THỬ THÁCH, TỐI ƯU TÍNH TỐC GVG MOBILE, FIX AG 101 & PHÍM ENTER MOBILE (ĐỢT 6.3)

1. **Vá 3 Lỗi Nhỏ Cuối (`DroppableSlot.tsx`, `CharacterCard.tsx`, `MetaTierListTab.tsx`, `CounterList.tsx`)**:
   - **Khóa kích thước đồng đều 4 ô `Arena 4v4` trên Mobile**: Dùng `w-full sm:w-20` + prop `fluidOnMobile` cho cả ô trống lẫn ô có tướng (cắt gọn tên `formatShortCharName(..., 9)` kèm `overflow-hidden`), đảm bảo 4 cột `grid-cols-4 gap-1.5` bằng nhau tuyệt đối (`0px` sai lệch cả chiều rộng lẫn chiều cao), đồng thời thu gọn nút `×` (`h-4 w-4 sm:h-5 sm:w-5`) để không đè lên icon hệ góc phải.
   - **Cân bằng 2 nút `Xem counter` & bỏ emoji `👍` sót**: Gom `Tính tốc` (nền hổ phách trầm viền mảnh) và `Nạp vào bàn →` (Cyan) trên cùng 1 hàng `grid-cols-2 gap-2` trong `MetaTierListTab.tsx`; thay toàn bộ emoji `👍` trong badge `Bài của bạn` ở cả `CounterList.tsx` và `MetaTierListTab.tsx` bằng icon `ThumbsUp` (`lucide-react`).
2. **Cân Xứng Trang Thử Thách (`app/challenges/page.tsx`)**:
   - Header cân đối giống `/leaderboard` (tiêu đề trái + 1 nút `↻` duy nhất bên phải trên Mobile; 2 nút chính `ⓘ Cách tính điểm` & `+ Đăng Thử Thách` chia đều `grid-cols-2 gap-2`); hạn mức cá nhân nằm trên 1 hàng mảnh (`Đang mở` trái • `Lượt hôm nay` phải).
   - Thanh tab trạng thái giãn đều 100% chiều ngang trên Mobile (`grid-cols-2`/`grid-cols-3` gạch chân Cyan); rút gọn placeholder tìm kiếm thành `"Tìm tướng, ghi chú..."` cạnh `CustomSelect`; cân bằng `Tất cả | GVG | Arena` với `Hiển thị X / Y`; trạng thái trống hòa nền phẳng trên Mobile (`border-0 bg-transparent`).
3. **Tối Ưu Thanh Điều Phối Nhanh & Trang Tính Tốc GVG Mobile (`components/GVGCalculator.tsx`, `app/gvg/page.tsx`)**:
   - **Giữ nguyên 100% `utils/gvgMath.ts` (đóng băng)**. Thay fallback `<Suspense>` tiếng Anh bằng skeleton tĩnh.
   - **Thanh Điều Phối Nhanh (`?def=...&off=...`)**: Thiết kế thẻ tối sâu viền cyan mảnh kèm nút `×` góc trên phải, thay toàn bộ `<select>` gốc bằng `CustomSelect` (`grid-cols-2 gap-2`) + nút Cyan `Điền vào bảng`, đặt Toast ở `bottom-[76px] md:bottom-6`.
   - **Sửa dứt điểm mặc định `Ag chính = 101`**: Không gán `"101"` vào state ở bất kỳ luồng nào (`getInitialAllies`, `+ Dòng`, `Xóa nhập`, `handleApplyDispatch`); đổi toàn bộ `placeholder` thành `"100"` và chỉ fallback `100` an toàn ngay lúc gọi `computeSpeed` nếu `end` rỗng.
   - **Tối ưu Mobile GVG**: Tab 4 tháp 1 hàng (`Trên | Giữa | Dưới | Chính`) có chấm cyan báo dữ liệu, Mobile chỉ hiển thị 1 tháp đang chọn (PC giữ mở song song nhiều tháp), tự ẩn `Tính tất cả` / `Copy tất cả bảng` khi `<= 1` tháp có dữ liệu; gạt `Team trên | Team dưới` thay các nút thu gọn lồng nhau; bỏ thanh 4 nút lặp đầu tháp trên Mobile, chỉ giữ 1 hàng hành động thống nhất (`Tính Tốc Độ` Cyan + `Lưu thực chiến` hổ phách trầm viền mảnh + `Copy bảng` trung tính); thu gọn dòng nhập liệu (chỉ hiện label ở dòng đầu, nút xóa `×` mảnh `h-8 w-8`) và card kết quả phẳng 3 tầng.
4. **Phím `Enter` Tự Hạ Bàn Phím Mobile (`blur`)**:
   - Thêm `enterKeyHint="done"` + `inputMode="decimal"` / `"numeric"` cho toàn bộ ô thông số/HP và `enterKeyHint="search"` cho các ô tìm kiếm chính (`GVGCalculator.tsx`, `MetaTierListTab.tsx`, `app/challenges/page.tsx`, `app/leaderboard/page.tsx`, `app/codes/page.tsx`, `CharacterPicker.tsx`, `EquipmentModal.tsx`), xử lý `onKeyDown` nhấn `Enter` → `e.preventDefault()`, đóng dropdown (nếu có) và `e.currentTarget.blur()`.

5. **Chống Nhảy Thứ Tự Khi Vote, Cache Meta Cấp Module & Phẳng Hóa Mobile (Gói 6.3.1)**:
   - **`CounterList.tsx`**: Giữ cố định thứ tự bài theo `orderedIds` & `lastOrderContextRef` (chỉ tính lại khi đổi `defenseHash`, đổi `sortBy`, hoặc đổi tập ID); gỡ `onRefresh()` khỏi `handleToggleVote` để bấm Hữu ích / Hủy thích chỉ cập nhật số vote tại chỗ.
   - **`MetaTierListTab.tsx`**: Đưa bộ nhớ đệm (`gvg`, `arena`, `gvgTotalCount`, `arenaTotalCount`, `tacticalTags`, `lastFetchedAt`, `lastSelectedMode`) lên biến cấp module `metaModuleCache` (TTL 120s, tự xóa khi nghe `ark-meta-updated` kể cả lúc unmount) để quay lại `/?tab=meta` từ trang khác hiển thị tức thì `0ms`; chuyển thanh `GVG (X) | Arena (Y)` trên `< md` sang tab phẳng gạch chân Cyan full-width.
   - **Tối giản tiêu đề & phẳng hóa Mobile (`< md`, giữ nguyên Desktop `md:`)**: Ẩn khối tiêu đề `KHẮC CHẾ & ĐỘI HÌNH META` trên `app/page.tsx`; đổi hàng Tag trên `GVGMatchupTab.tsx` sang `flex-nowrap overflow-x-auto no-scrollbar`; ẩn tiêu đề & mô tả Monte Carlo trên `GVGCalculator.tsx`, chuyển 4 Tháp sang `grid-cols-4 border-b` gạch chân Cyan, bỏ khung card bọc `TowerCard` trên Mobile, và đồng bộ toàn bộ nút `Tính Tốc Độ` / `Tính tất cả` sang tông **Cyan** (`bg-cyan-600 hover:bg-cyan-500`, xóa sạch `bg-[#2563eb]`); ẩn câu mô tả phụ trên `< md` ở `/challenges`, `/leaderboard`, `/codes`.
6. **Hotfix 6.3.2 — Chống Nháy Tab & Ẩn Đỉnh Trang Dưới Header (`Navbar.tsx`, `app/page.tsx`, `app/layout.tsx`)**: Đồng bộ 1 khung hình giữa `Navbar` và `app/page.tsx` qua CustomEvent `ark-home-tab-change` + `window.history.replaceState` + `popstate` khi chuyển `Khắc Chế ↔ Meta` trên `/`; thêm `scroll={false}` cho toàn bộ link Bottom Nav/Header, tự gọi `window.scrollTo({ top: 0, behavior: "instant" })` khi đổi route/tab (và cuộn mượt lên đỉnh khi bấm lại tab đang active), kèm `scroll-mt-14 md:scroll-mt-16` trên container chính.
7. **Gói 6.4 — Bộ Icon Solid Tactical Ark Re:Code (`components/icons/GameIcons.tsx`)**: Tạo 10 icon SVG khối đặc chuẩn `viewBox="0 0 24 24"`, `fill="currentColor"` (`CrossedSwordsIcon`, `ShieldStarIcon`, `CombatRecordIcon`, `HuntBeastIcon`, `SpeedChevronIcon`, `RankingPodiumIcon`, `HallOfFameIcon`, `GiftBoxIcon`, `GuildCrestIcon`, `ArenaColosseumIcon`), thay đồng bộ tại 10 vị trí mặt tiền (`Navbar.tsx`, `app/page.tsx`, `GVGMatchupTab.tsx`, `CounterList.tsx`, `MetaTierListTab.tsx`, `app/challenges/page.tsx`, `app/leaderboard/page.tsx`, `ScoringRulesModal.tsx`, `app/codes/page.tsx`); giữ nguyên `lucide-react` cho icon tiện ích nhỏ.
8. **Gói 6.4.1 — Ảnh Gốc `Hunt` CSS Mask, Sửa 4 Icon & Chống Đè Chữ `GVG 3v3` Mobile**: Chuẩn hóa `public/icons/hunt-beast.png` (`128×128` RGBA trong suốt không viền trắng) và gắn vào `HuntBeastIcon` bằng CSS Mask (`bg-current`, tự đổi màu Dark/Light); nâng cấp `CrossedSwordsIcon` (bản kiếm dày lực), `HallOfFameIcon` (vương miện 3 đỉnh bỏ nguyệt quế), `GuildCrestIcon` (tháp pháo đài 3 răng cưa), `ArenaColosseumIcon` (mũ giáp đấu sĩ đối xứng), giữ nguyên 5 icon còn lại; chỉnh padding/gap nút `GVG 3v3 | Arena 4v4` và `Thao tác ▾` trên `GVGMatchupTab.tsx` để không chạm/đè nhau ở cả `360px` lẫn `390px`.
9. **Hotfix 6.4.2 — Khóa Sổ Mobile**: Bỏ overlay icon Hệ/Class trên avatar nhỏ của `EquipmentModal.tsx` (đưa icon Hệ `h-4 w-4` lên cùng hàng tên) và thu gọn badge `CharacterCard.tsx` trên Mobile; thống nhất 1 chuẩn kích thước `w-full max-w-[76px] mx-auto` + `fluidOnMobile` cho cả ô trống lẫn ô có tướng ở cả `GVG 3v3` & `Arena 4v4` (`DroppableSlot.tsx`, `CharacterCard.tsx`, sai lệch `0px`); đọc đồng bộ `window.location.search` khi khởi tạo `activeTab` trên `app/page.tsx` để hết nháy `Khắc Chế` khi vào `/?tab=meta` từ trang khác; đưa ô nhập `Ghi chú` Mobile lên ngay dưới hàng `Tag Chiến Thuật / Ghi chú ▾` (`GVGMatchupTab.tsx`); bổ sung cache cấp module cho `/leaderboard`, `/challenges` và `/codes` (TTL + tự xóa qua custom event) giúp chuyển cả 5 tab tức thì `0ms`.
10. **Gói 6.5A — Dropdown Bond Tự Lật (PC) / Modal Riêng (Mobile), Thẻ Kết Quả Mobile `/gvg` & Bảng Vàng Tri Ân (`/donate`)**: Nâng cấp `SearchableSelectInput` (`components/GVGCalculator.tsx`) dùng `visualViewport` + tự động lật mở lên trên (`openUpward`) + kẹp `maxHeight` và `minWidth >= 280` (Bond) để không bao giờ bị cắt khỏi màn hình; thêm `MobileBondPickerModal` (Portal top-anchored né bàn phím ảo, khóa cuộn nền, tìm kiếm song ngữ EN/VI không dấu, tôn trọng `hideNsfwBonds`, nút `Bỏ chọn Bond`); refactor thẻ kết quả Mobile `< md` sang 4 hàng thoáng (`Tên + Dự đoán/Trước`, `Min | Max | TB` đều 3 cột, nút chọn Bond toàn chiều ngang + nút `×`, hàng `HP` + checkbox đầy đủ `Miễn dịch`); gỡ 2 nút lặp `Tính Tốc Độ` & `Lưu thực chiến` trên header `TowerCard` Desktop và ẩn mô tả Monte Carlo phụ; làm mới thẻ `Bảng Vàng Tri Ân` (`app/donate/page.tsx`) thành bố cục 1 hàng ngang cân đối trên cả PC & Mobile, dùng `HallOfFameIcon` + `#1/#2/#3` (bỏ emoji huy chương), viền vàng hổ phách mảnh dịu đồng bộ `/leaderboard` (bỏ viền `ark-border-flow` gắt), và đổi hậu tố điểm thưởng từ `+...đ thưởng` sang `+... điểm`.
