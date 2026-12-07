-- ==============================================================================
-- ARK RE:CODE WEB HUB - SUPABASE SQL SCHEMA
-- Dán đoạn mã này vào SQL Editor trong Supabase Dashboard và bấm "RUN"
-- ==============================================================================

-- 1. Bật extension tạo UUID (thường đã được bật sẵn trên Supabase)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. BẢNG MATCHUPS (Đề bài: Đội hình thủ tháp GVG / Arena của địch)
CREATE TABLE IF NOT EXISTS public.matchups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    defense_team JSONB NOT NULL, -- Mảng 4 tên tướng địch, ví dụ: ["Shani", "Feliz", "Noclyn", ""]
    matchup_hash TEXT,           -- Hash chuẩn hóa để tìm kiếm không phân biệt hoán vị hàng trước
    mode TEXT DEFAULT 'gvg',     -- Chế độ: 'gvg' (tối đa 3 tướng) hoặc 'arena' (4 tướng)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Cập nhật cột nếu bảng đã tồn tại trước đó (Migration an toàn)
ALTER TABLE public.matchups ADD COLUMN IF NOT EXISTS matchup_hash TEXT;
ALTER TABLE public.matchups ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'gvg';

-- Index hỗ trợ tìm kiếm nhanh theo đội hình thủ và mã hash
CREATE INDEX IF NOT EXISTS idx_matchups_defense_team ON public.matchups USING gin (defense_team);
CREATE UNIQUE INDEX IF NOT EXISTS idx_matchups_hash_unique ON public.matchups (matchup_hash);
CREATE INDEX IF NOT EXISTS idx_matchups_mode ON public.matchups (mode);

-- 3. BẢNG COUNTERS (Đáp án: Đội hình công giải mã + Ghi chú chiến thuật)
CREATE TABLE IF NOT EXISTS public.counters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    matchup_id UUID NOT NULL REFERENCES public.matchups(id) ON DELETE CASCADE,
    counter_team JSONB NOT NULL, -- Mảng 4 tên tướng ta, ví dụ: ["Rosalie", "Naranthir", "", ""]
    note TEXT DEFAULT ''::text,  -- Ghi chú kỹ năng, thứ tự dồn damage
    votes INTEGER DEFAULT 0 NOT NULL, -- Số lượt bình chọn hữu ích
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index hỗ trợ lấy danh sách đáp án theo matchup_id và sắp xếp theo số vote
CREATE INDEX IF NOT EXISTS idx_counters_matchup_id ON public.counters(matchup_id);
CREATE INDEX IF NOT EXISTS idx_counters_votes ON public.counters(votes DESC);

-- 4. BẬT BẢO MẬT ROW LEVEL SECURITY (RLS)
ALTER TABLE public.matchups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;

-- 5. CHÍNH SÁCH BẢO MẬT (POLICIES) CHO PHÉP TRUY CẬP CỘNG ĐỒNG (CROWDSOURCING)
-- Cho phép mọi người (kể cả khách chưa đăng nhập / anon) xem dữ liệu
CREATE POLICY "Cho phép đọc công khai bảng matchups" 
ON public.matchups FOR SELECT 
TO anon, authenticated 
USING (true);

CREATE POLICY "Cho phép đọc công khai bảng counters" 
ON public.counters FOR SELECT 
TO anon, authenticated 
USING (true);

-- Cho phép người dùng thêm đề bài mới
CREATE POLICY "Cho phép thêm matchup mới" 
ON public.matchups FOR INSERT 
TO anon, authenticated 
WITH CHECK (true);

-- Cho phép người dùng thêm lời giải mới
CREATE POLICY "Cho phép thêm counter mới" 
ON public.counters FOR INSERT 
TO anon, authenticated 
WITH CHECK (true);

-- Cho phép cập nhật điểm votes
CREATE POLICY "Cho phép cập nhật vote cho counter" 
ON public.counters FOR UPDATE 
TO anon, authenticated 
USING (true)
WITH CHECK (true);

