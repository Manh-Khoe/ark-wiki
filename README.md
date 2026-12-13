# 🛡️ ARK RE:CODE WEB HUB

Hệ sinh thái các công cụ tiện ích và sa bàn chiến thuật dành riêng cho cộng đồng game thủ **Ark Re:Code**.

---

## 📌 1. TỔNG QUAN DỰ ÁN & TECH STACK

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router) + React 19
- **Ngôn ngữ**: TypeScript
- **Styling**: Tailwind CSS v4 + `next-themes` (Hỗ trợ Dark/Light Mode toàn diện)
- **Kéo & Thả (Drag & Drop)**: `@dnd-kit/core` (Tương thích mượt mà cả Chuột trên PC và Cảm ứng trên Mobile)
- **Backend & Cơ sở dữ liệu**: [Supabase](https://supabase.com/) (PostgreSQL trên Cloud)
- **Data Scraping Tool**: Python + BeautifulSoup4 (`scripts/scrape_characters.py` → `data/characters.json`)

---

## ⚠️ 2. NGUYÊN TẮC VÀ GIỚI HẠN CỐT LÕI (STRICT CONSTRAINTS)

1. **Đóng Băng Module Tính Tốc GVG (Freeze Rule)**:
   - Toàn bộ code logic toán học tại `utils/gvgMath.ts` và component `components/GVGCalculator.tsx` **tuyệt đối không chỉnh sửa**, giữ nguyên như một module độc lập.
2. **Nguyên Tắc Hybrid Data (Tối ưu hóa Database & Tốc độ)**:
   - Cơ sở dữ liệu Supabase **chỉ lưu mảng Tên (Name)** của các nhân vật (ví dụ: `["Shani", "Feliz", "Noclyn", ""]`).
   - Frontend tự động đối chiếu tên nhân vật với cơ sở dữ liệu cục bộ tại `data/characters.json` để render ảnh avatar, biểu tượng Hệ, Vai trò, Số sao.
   - Giúp tiết kiệm 95% chi phí lưu trữ/băng thông database và tăng tốc độ tải trang tức thì.

---

## 📂 3. CẤU TRÚC THƯ MỤC DỰ ÁN

```text
ark-wiki/
├── app/
│   ├── layout.tsx                # Khung giao diện toàn trang (Navbar, Theme Provider)
│   ├── page.tsx                  # Hub Dashboard (Menu chọn các công cụ)
│   ├── gvg/page.tsx              # Công cụ Tính Tốc GVG
│   ├── matchup/page.tsx          # Sa bàn Khắc Chế & Đội Hình Meta (DndContext id="matchup-dnd-context")
│   └── redeem-code/page.tsx      # Kho Giftcode Game (Coming Soon)
├── components/
│   ├── GVGCalculator.tsx         # [ĐÓNG BĂNG] Giao diện máy tính tốc độ
│   └── matchup/
│       ├── CharacterCard.tsx     # Thẻ tướng chuẩn: Avatar + Icon Role + Icon Hệ + 5★ (dark:invert)
│       ├── CharacterPicker.tsx   # Kho tướng với thanh tìm kiếm & bộ lọc 1 hàng (Hệ, Role, 5★-4★-3★)
│       ├── DroppableSlot.tsx     # Ô kéo thả vị trí (4 Địch - 4 Ta)
│       ├── GVGMatchupTab.tsx     # Sa bàn GVG 8 ô, ghi chú, sao chép & nút "Lưu Chiến Thuật" lên Supabase
│       ├── SingleCounterTab.tsx  # Phân tích khắc chế đơn mục tiêu (1 vs 3 Khắc / 3 Bị khắc)
│       └── MetaTierListTab.tsx   # Bảng xếp hạng tháp thủ Meta & nút nạp nhanh vào Sa bàn
├── data/
│   ├── characters.json           # Dữ liệu 210 nhân vật cào từ Miraheze Wiki
│   └── mockCharacters.ts         # Types, cấu hình Ngũ hành (Hỏa/Thủy/Mộc/Quang/Ám) & danh sách tướng
├── public/icons/                 # Bộ icon chuẩn PNG từ game (flame, water, defender, warrior...)
├── utils/
│   ├── gvgMath.ts                # [ĐÓNG BĂNG] Logic toán học tính tốc GVG
│   └── supabase.ts               # Khởi tạo Supabase Client & Types
├── database/
│   └── supabase_schema.sql       # File mã SQL khởi tạo bảng, view & phân quyền RLS
├── docs/
│   └── ROADMAP.md                # Lộ trình phát triển các tính năng dự án
├── scripts/
│   └── scrape_characters.py      # Script cào dữ liệu nhân vật ra data/characters.json
├── python_bot/                   # Công cụ YOLO nhận diện đội hình (yolov8n.pt, train_ai.py)
├── .env.local                    # Chứa Supabase URL & Anon Key (không commit lên Git)
└── .env.local.example            # Mẫu biến môi trường
```

---

## 🗄️ 4. CƠ CHẾ SUPABASE: DỮ LIỆU LƯU Ở ĐÂU VÀ USER XEM NHƯ THẾ NÀO?

### 4.1. Dữ liệu được lưu ở đâu?
Khi người dùng bấm **"Lưu Chiến Thuật"** trên Sa bàn, dữ liệu sẽ được đẩy trực tiếp lên **PostgreSQL của dự án Supabase** của bạn:

1. **Bảng `public.matchups` (Đề bài)**:
   - `id`: Mã UUID của đề bài.
   - `defense_team`: Mảng JSON chứa 4 tên tướng địch (VD: `["Shani", "Feliz", "Noclyn", ""]`).
   - `matchup_hash`: Mã Hash chuẩn hóa A-Z không phân biệt vị trí (VD: `"aoi-chloe-lily"`) giúp nhận diện hoán vị toàn đội hình.
   - `mode`: Chế độ trận đấu (`gvg` - tối đa 3 tướng thủ, hoặc `arena` - 4 tướng thủ).
   - Có ràng buộc `UNIQUE` trên `matchup_hash` tránh tạo trùng đề bài.
2. **Bảng `public.counters` (Đáp án & Giải pháp)**:
   - `id`: Mã UUID của đáp án.
   - `matchup_id`: Khóa ngoại tham chiếu đến đề bài ở bảng `matchups`.
   - `counter_team`: Mảng JSON chứa 4 tên tướng ta dùng để giải mã.
   - `note`: Lời dặn dò, thứ tự dồn sát thương, mẹo đánh.
   - `votes`: Điểm bình chọn hữu ích (mặc định 0).

> 💡 **Xem dữ liệu quản trị**: Bạn truy cập [Supabase Dashboard](https://supabase.com/dashboard) ➔ chọn dự án ➔ vào mục **Table Editor** ➔ bấm vào bảng `matchups` hoặc `counters` để xem toàn bộ dữ liệu người dùng đã gửi lên.

### 4.2. User khác sẽ xem dữ liệu này như thế nào?
Quy trình hiển thị cho người dùng (Crowdsourcing UX):
1. **Tra cứu tự động (Auto-Search)**: Khi một người dùng xếp đủ 3 tướng địch (với GVG) hoặc 4 tướng (với Arena), hệ thống tự động tính toán `matchup_hash`.
2. **Fetch dữ liệu**: Web gửi câu truy vấn lên Supabase:
   ```ts
   // Tìm đề bài theo mã hash:
   const { data: matchup } = await supabase.from('matchups').select('id').eq('matchup_hash', hash).maybeSingle();
   // Lấy các cách giải cộng đồng theo số vote cao nhất:
   const { data: counters } = await supabase.from('counters').select('*').eq('matchup_id', matchup.id).order('votes', { ascending: false });
   ```
3. **Hiển thị (Hybrid Render & Interactive)**: Web render component `CounterList` bên dưới sa bàn. Người dùng có thể bấm nút **[👍 Hữu ích]** để cộng điểm vote hoặc bấm **[Dùng đội hình này]** để điền ngay 4 tướng giải mã vào phe Ta!

---

## 🚀 5. HƯỚNG DẪN CÀI ĐẶT & CHẠY DỰ ÁN

### Bước 1: Cài đặt dependencies
```bash
npm install
```

### Bước 2: Thiết lập biến môi trường
Tạo file `.env.local` ở thư mục gốc:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```

### Bước 3: Thiết lập Database trên Supabase
Mở **SQL Editor** trên Supabase Dashboard, copy toàn bộ nội dung file [`database/supabase_schema.sql`](./database/supabase_schema.sql) và bấm **Run**.

### Bước 4: Khởi chạy môi trường phát triển
```bash
npm run dev
```
Truy cập: [http://localhost:3000](http://localhost:3000)

---

## 🛠️ 6. NHỮNG VIỆC ĐÃ HOÀN THÀNH

- [x] Chuyển đổi Single Page thành Hub Dashboard đa công cụ (`/gvg`, `/matchup`, `/redeem-code`).
- [x] Setup Dark Mode & Light Mode đồng bộ toàn trang.
- [x] Xây dựng Sa bàn chiến thuật kéo thả 8 ô bằng `@dnd-kit` (đã fix Hydration Mismatch bằng `id="matchup-dnd-context"`).
- [x] Cào dữ liệu thực 210 nhân vật game từ Miraheze Wiki (`data/characters.json`).
- [x] Bộ icon chuẩn PNG cho Hệ (Lửa, Nước, Mộc, Quang, Ám) và Vai trò (Warrior, Defender, Vanguard, Sniper, Caster, Medic) có `dark:invert` tự đảo màu khi nền tối.
- [x] Tối ưu thẻ nhân vật chuẩn: Avatar bo góc, Icon Role góc trái, Icon Hệ góc phải, Badge `5★` góc phải dưới.
- [x] Thanh bộ lọc dàn ngang gọn gàng 1 hàng kèm lọc sao theo thứ tự `5★ ➔ 4★ ➔ 3★`.
- [x] Thiết kế Schema SQL Supabase & Tích hợp client `@supabase/supabase-js`.
- [x] Nút "Lưu Chiến Thuật" kiểm tra và lưu đề bài/đáp án lên Supabase.
- [x] Phân lập chế độ GVG (3 ô) vs Arena (4 ô), tự động đồng bộ số ô theo mode và loại bỏ hoàn toàn logic khóa ô.
- [x] Thuật toán chuẩn hóa đội hình `generateMatchupHash` (sort A-Z bỏ qua vị trí, ví dụ: `"aoi-chloe-lily"`).
- [x] Tái cấu trúc giao diện Matchup thành bố cục Split-Pane 2 cột độc lập (Cột Trái Sa bàn + CounterList, Cột Phải Kho tướng).
- [x] Tính năng Auto-Search: Tự động lắng nghe sa bàn và tìm kiếm các đội hình giải mã từ Supabase khi xếp đủ tướng.
- [x] Component `CounterList`: Hiển thị danh sách giải pháp theo votes DESC, nút Upvote [👍 Hữu ích] và nút [Dùng đội hình này] điền thẳng vào phe Ta.
- [x] Chuyển đổi Meta Tier List thành Hub dữ liệu động: Fetch từ Supabase, ô Search tra cứu theo tên tướng, nút [Nạp vào Sa bàn ->] liên kết trực tiếp kích hoạt Auto-Search.
