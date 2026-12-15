-- ==============================================================================
-- ARK RE:CODE WEB HUB - ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
-- Hướng dẫn: Mở Supabase Dashboard -> Vào mục "SQL Editor" -> Dán toàn bộ nội dung file này và bấm "Run".
-- File này thiết lập RLS chặt chẽ:
-- 1. Cho phép tất cả mọi người (Public: anon + authenticated) ĐỌC dữ liệu Sa bàn và Meta.
-- 2. Chỉ cho phép người dùng ĐÃ ĐĂNG NHẬP (authenticated) được THÊM MỚI (INSERT) chiến thuật.
-- 3. Bảo vệ tính toàn vẹn của team_members: Chỉ cho phép insert thành viên đội hình nếu parent_id
--    thuộc về matchup hoặc counter mà người dùng có quyền tạo.
-- ==============================================================================

-- 1. BẬT ROW LEVEL SECURITY (RLS) CHO CÁC BẢNG SA BÀN
ALTER TABLE public.matchups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Bật RLS cho các bảng master data
ALTER TABLE public.master_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_bonds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_gears ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 2. POLICIES CHO BẢNG: MATCHUPS
-- ==============================================================================

-- Dọn dẹp legacy policy
DROP POLICY IF EXISTS "Cho phep them matchup moi" ON public.matchups;
DROP POLICY IF EXISTS "Cho phep update matchup" ON public.matchups;

-- Policy SELECT: Tất cả mọi người đều có thể tra cứu và xem đề bài phòng thủ
DROP POLICY IF EXISTS "Cho phep doc cong khai matchups" ON public.matchups;
CREATE POLICY "Cho phep doc cong khai matchups"
ON public.matchups FOR SELECT
TO anon, authenticated
USING (true);

-- Helper Functions kiểm tra quyền Admin / Contributor an toàn (tránh đệ quy RLS)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_contributor_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('contributor', 'admin')
  );
$$;

-- Policy INSERT: Chỉ Contributor hoặc Admin mới được thêm đề bài mới
DROP POLICY IF EXISTS "Cho phep authenticated insert matchup" ON public.matchups;
CREATE POLICY "Cho phep authenticated insert matchup"
ON public.matchups FOR INSERT
TO authenticated
WITH CHECK (
    public.is_contributor_or_admin()
    AND (author_id IS NULL OR author_id = auth.uid())
);

-- Policy UPDATE: Tác giả hoặc Admin có thể cập nhật thông tin bổ sung (ví dụ season/hash)
DROP POLICY IF EXISTS "Cho phep authenticated update matchup" ON public.matchups;
CREATE POLICY "Cho phep authenticated update matchup"
ON public.matchups FOR UPDATE
TO authenticated
USING (author_id = auth.uid() OR public.is_admin())
WITH CHECK (author_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Cho phep admin xoa matchups" ON public.matchups;
CREATE POLICY "Cho phep admin xoa matchups"
ON public.matchups FOR DELETE
TO authenticated
USING (public.is_admin());


-- ==============================================================================
-- 3. POLICIES CHO BẢNG: COUNTERS
-- ==============================================================================

-- Dọn dẹp legacy policy
DROP POLICY IF EXISTS "Cho phep them counter moi" ON public.counters;
DROP POLICY IF EXISTS "Cho phep cap nhat votes" ON public.counters;
DROP POLICY IF EXISTS "Cho phep authenticated update counter" ON public.counters;

-- Policy SELECT: Tất cả mọi người đều có thể đọc giải pháp giải mã
DROP POLICY IF EXISTS "Cho phep doc cong khai counters" ON public.counters;
CREATE POLICY "Cho phep doc cong khai counters"
ON public.counters FOR SELECT
TO anon, authenticated
USING (true);

-- Policy INSERT: Chỉ Contributor hoặc Admin mới được lưu giải pháp khắc chế
DROP POLICY IF EXISTS "Cho phep authenticated insert counter" ON public.counters;
CREATE POLICY "Cho phep authenticated insert counter"
ON public.counters FOR INSERT
TO authenticated
WITH CHECK (
    public.is_contributor_or_admin()
    AND (author_id IS NULL OR author_id = auth.uid())
);

-- Policy UPDATE: Chỉ cho phép người dùng đã đăng nhập bình chọn (votes) hoặc tác giả/admin chỉnh sửa ghi chú
DROP POLICY IF EXISTS "Cho phep cap nhat votes hoac ghi chu" ON public.counters;
CREATE POLICY "Cho phep cap nhat votes hoac ghi chu"
ON public.counters FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

-- Trigger bảo vệ chống IDOR khi UPDATE bảng counters:
-- Người dùng không phải tác giả/admin chỉ được cập nhật trường votes, không thể sửa note/tags/author_id
CREATE OR REPLACE FUNCTION public.protect_counter_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NOT public.is_admin() AND (OLD.author_id IS DISTINCT FROM auth.uid()) THEN
    NEW.note := OLD.note;
    NEW.tags := OLD.tags;
    NEW.author_id := OLD.author_id;
    NEW.matchup_id := OLD.matchup_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_counter_update ON public.counters;
CREATE TRIGGER trg_protect_counter_update
BEFORE UPDATE ON public.counters
FOR EACH ROW
EXECUTE FUNCTION public.protect_counter_update();


-- ==============================================================================
-- 4. POLICIES CHO BẢNG: TEAM_MEMBERS
-- ==============================================================================

-- Dọn dẹp legacy policy
DROP POLICY IF EXISTS "Cho phep them team_members" ON public.team_members;
DROP POLICY IF EXISTS "Cho phep update team_members" ON public.team_members;

-- Policy SELECT: Tất cả mọi người đều có thể đọc chi tiết tướng, Bond và Gear của từng slot
DROP POLICY IF EXISTS "Cho phep doc cong khai team_members" ON public.team_members;
CREATE POLICY "Cho phep doc cong khai team_members"
ON public.team_members FOR SELECT
TO anon, authenticated
USING (true);

-- Policy INSERT: Contributor/Admin tạo đề bài & giải pháp mới, hoặc Tác giả/Admin cập nhật lại tướng phe công khi sửa bài giải mã
DROP POLICY IF EXISTS "Cho phep authenticated insert team_members" ON public.team_members;
CREATE POLICY "Cho phep authenticated insert team_members"
ON public.team_members FOR INSERT
TO authenticated
WITH CHECK (
    (
        team_type = 'defense'
        AND public.is_contributor_or_admin()
        AND EXISTS (
            SELECT 1 FROM public.matchups m
            WHERE m.id = team_members.parent_id
            AND (m.author_id IS NULL OR m.author_id = auth.uid() OR public.is_admin())
        )
    )
    OR
    (
        team_type = 'offense'
        AND EXISTS (
            SELECT 1 FROM public.counters c
            WHERE c.id = team_members.parent_id
            AND (
                c.author_id = auth.uid()
                OR public.is_admin()
                OR (public.is_contributor_or_admin() AND c.author_id IS NULL)
            )
        )
    )
);

-- Policy UPDATE: Cho phép Tác giả hoặc Admin cập nhật các slot tướng phe công thuộc bài giải mã của mình
DROP POLICY IF EXISTS "Cho phep tac gia hoac admin update team_members" ON public.team_members;
CREATE POLICY "Cho phep tac gia hoac admin update team_members"
ON public.team_members FOR UPDATE
TO authenticated
USING (
    team_type = 'offense'
    AND (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.counters c
            WHERE c.id = team_members.parent_id
            AND c.author_id = auth.uid()
        )
    )
)
WITH CHECK (
    team_type = 'offense'
    AND (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.counters c
            WHERE c.id = team_members.parent_id
            AND c.author_id = auth.uid()
        )
    )
);


-- ==============================================================================
-- 5. POLICIES CHO MASTER DATA (CHARACTERS, BONDS, GEARS)
-- ==============================================================================

DROP POLICY IF EXISTS "Cho phep doc cong khai master_characters" ON public.master_characters;
CREATE POLICY "Cho phep doc cong khai master_characters"
ON public.master_characters FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep doc cong khai master_bonds" ON public.master_bonds;
CREATE POLICY "Cho phep doc cong khai master_bonds"
ON public.master_bonds FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep doc cong khai master_gears" ON public.master_gears;
CREATE POLICY "Cho phep doc cong khai master_gears"
ON public.master_gears FOR SELECT
TO anon, authenticated
USING (true);

-- ==============================================================================
-- 6. POLICIES VÀ RÀNG BUỘC CHO BẢNG: PROFILES (TÁC GIẢ CHIẾN THUẬT)
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai profiles" ON public.profiles;
CREATE POLICY "Cho phep doc cong khai profiles"
ON public.profiles FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep nguoi dung sua profile cua minh" ON public.profiles;
CREATE POLICY "Cho phep nguoi dung sua profile cua minh"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Trigger ngăn chặn leo thang đặc quyền (Privilege Escalation):
-- User thường không thể tự sửa role, custom_title hoặc penalty_points của chính mình
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.custom_title := OLD.custom_title;
    NEW.penalty_points := OLD.penalty_points;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_sensitive_columns
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_columns();

DROP POLICY IF EXISTS "Cho phep nguoi dung tao profile cua minh" ON public.profiles;
CREATE POLICY "Cho phep nguoi dung tao profile cua minh"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

-- Ràng buộc Foreign Key giúp Supabase PostgREST tự động JOIN: counters -> profiles
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public' 
        AND table_name = 'counters' 
        AND constraint_name = 'fk_counters_author_profile'
    ) THEN
        ALTER TABLE public.counters
        ADD CONSTRAINT fk_counters_author_profile
        FOREIGN KEY (author_id) REFERENCES public.profiles(id)
        ON DELETE SET NULL;
    END IF;
END $$;

-- ==============================================================================
-- 7. POLICIES CHO BẢNG: USER_VOTES (BÌNH CHỌN / TOGGLE UPVOTE)
-- ==============================================================================

ALTER TABLE public.user_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai user_votes" ON public.user_votes;
CREATE POLICY "Cho phep doc cong khai user_votes"
ON public.user_votes FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep authenticated insert user_votes" ON public.user_votes;
CREATE POLICY "Cho phep authenticated insert user_votes"
ON public.user_votes FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Cho phep authenticated delete user_votes cua minh" ON public.user_votes;
CREATE POLICY "Cho phep authenticated delete user_votes cua minh"
ON public.user_votes FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Ràng buộc Unique Constraint chống spam/trùng vote
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public' 
        AND table_name = 'user_votes' 
        AND constraint_name = 'unique_user_counter_vote'
    ) THEN
        ALTER TABLE public.user_votes
        ADD CONSTRAINT unique_user_counter_vote
        UNIQUE (user_id, counter_id);
    END IF;
END $$;

-- ==============================================================================
-- 8. POLICIES CHO BẢNG: DONATIONS (ỦNG HỘ DỰ ÁN)
-- ==============================================================================

ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;

-- 1. Cho phép đọc công khai các khoản donate đã được xác minh (is_verified = true)
DROP POLICY IF EXISTS "Cho phep doc cong khai donations da xac minh" ON public.donations;
CREATE POLICY "Cho phep doc cong khai donations da xac minh"
ON public.donations FOR SELECT
TO anon, authenticated
USING (is_verified = true);

-- 2. Cho phép người dùng gửi thông tin xác nhận ủng hộ mới (is_verified = false, không được giả mạo user_id khác)
DROP POLICY IF EXISTS "Cho phep gui xac nhan ung ho donations" ON public.donations;
CREATE POLICY "Cho phep gui xac nhan ung ho donations"
ON public.donations FOR INSERT
TO anon, authenticated
WITH CHECK (
    is_verified = false
    AND (user_id IS NULL OR user_id = auth.uid())
);

-- 3. Chỉ Admin được phép xác minh hoặc xóa donations
DROP POLICY IF EXISTS "Cho phep admin quan ly donations" ON public.donations;
CREATE POLICY "Cho phep admin quan ly donations"
ON public.donations FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ==============================================================================
-- 9. POLICIES CHO BẢNG: REDEEM_CODES (KHO GIFTCODE GAME)
-- ==============================================================================

ALTER TABLE public.redeem_codes ENABLE ROW LEVEL SECURITY;

-- 1. Cho phép tất cả mọi người đọc danh sách giftcode công khai
DROP POLICY IF EXISTS "Cho phep doc cong khai redeem_codes" ON public.redeem_codes;
CREATE POLICY "Cho phep doc cong khai redeem_codes"
ON public.redeem_codes FOR SELECT
TO anon, authenticated
USING (true);

-- 2. Chỉ Admin mới được phép thêm, sửa, xóa mã giftcode
DROP POLICY IF EXISTS "Cho phep authenticated quan ly redeem_codes" ON public.redeem_codes;
DROP POLICY IF EXISTS "Cho phep admin quan ly redeem_codes" ON public.redeem_codes;
CREATE POLICY "Cho phep admin quan ly redeem_codes"
ON public.redeem_codes FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- ==============================================================================
-- 10. POLICIES QUẢN TRỊ ADMIN (MASTER DATA, MATCHUPS, COUNTERS, PROFILES)
-- ==============================================================================

-- 1. Cho phép Admin quản lý master_characters (Thêm / Sửa build / Xóa)
DROP POLICY IF EXISTS "Cho phep admin quan ly master_characters" ON public.master_characters;
CREATE POLICY "Cho phep admin quan ly master_characters"
ON public.master_characters FOR ALL
TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
)
WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- 2. Cho phép Admin quản lý master_bonds
DROP POLICY IF EXISTS "Cho phep admin quan ly master_bonds" ON public.master_bonds;
CREATE POLICY "Cho phep admin quan ly master_bonds"
ON public.master_bonds FOR ALL
TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
)
WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- 3. Cho phép Admin quản lý master_gears
DROP POLICY IF EXISTS "Cho phep admin quan ly master_gears" ON public.master_gears;
CREATE POLICY "Cho phep admin quan ly master_gears"
ON public.master_gears FOR ALL
TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
)
WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- 4. Cho phép Tác giả hoặc Admin xóa counters
DROP POLICY IF EXISTS "Cho phep admin xoa counters" ON public.counters;
DROP POLICY IF EXISTS "Cho phep tac gia hoac admin xoa counters" ON public.counters;
CREATE POLICY "Cho phep tac gia hoac admin xoa counters"
ON public.counters FOR DELETE
TO authenticated
USING (
    author_id = auth.uid()
    OR public.is_admin()
);

-- 4b. Cho phép Tác giả hoặc Admin xóa team_members phe công thuộc bài giải mã của mình (phục vụ xóa bài hoặc cập nhật đội hình công)
DROP POLICY IF EXISTS "Cho phep tac gia hoac admin xoa team_members" ON public.team_members;
CREATE POLICY "Cho phep tac gia hoac admin xoa team_members"
ON public.team_members FOR DELETE
TO authenticated
USING (
    public.is_admin()
    OR (
        team_type = 'offense'
        AND EXISTS (
            SELECT 1 FROM public.counters c
            WHERE c.id = team_members.parent_id
            AND c.author_id = auth.uid()
        )
    )
);

-- 5. Cho phép Admin cập nhật phân quyền và vinh danh custom_title cho profiles
DROP POLICY IF EXISTS "Cho phep admin quan ly profiles" ON public.profiles;
CREATE POLICY "Cho phep admin quan ly profiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
)
WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- ==============================================================================
-- 11. CẤU HÌNH BUCKET LƯU TRỮ ẢNH GAME (GAME-ASSETS STORAGE)
-- ==============================================================================

-- 1. Tạo bucket 'game-assets' công khai (public = true) nếu chưa tồn tại
INSERT INTO storage.buckets (id, name, public)
VALUES ('game-assets', 'game-assets', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- 2. Cho phép mọi người đọc ảnh công khai từ bucket game-assets
DROP POLICY IF EXISTS "Cho phep doc cong khai game-assets" ON storage.objects;
CREATE POLICY "Cho phep doc cong khai game-assets"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'game-assets');

-- 3. Chỉ Admin mới được tải ảnh lên, cập nhật hoặc xóa ảnh trong bucket game-assets
DROP POLICY IF EXISTS "Cho phep authenticated upload game-assets" ON storage.objects;
DROP POLICY IF EXISTS "Cho phep admin quan ly game-assets" ON storage.objects;
CREATE POLICY "Cho phep admin quan ly game-assets"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'game-assets' AND public.is_admin())
WITH CHECK (bucket_id = 'game-assets' AND public.is_admin());

-- ==============================================================================
-- 12. POLICIES CHO BẢNG: CHARACTER_TELEMETRY (DỮ LIỆU THỰC CHIẾN GVG)
-- ==============================================================================

ALTER TABLE public.character_telemetry ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai character_telemetry" ON public.character_telemetry;
CREATE POLICY "Cho phep doc cong khai character_telemetry"
ON public.character_telemetry FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep authenticated insert character_telemetry" ON public.character_telemetry;
CREATE POLICY "Cho phep authenticated insert character_telemetry"
ON public.character_telemetry FOR INSERT
TO authenticated
WITH CHECK (
    public.is_contributor_or_admin()
    AND author_id = auth.uid()
);

DROP POLICY IF EXISTS "Cho phep admin quan ly character_telemetry" ON public.character_telemetry;
CREATE POLICY "Cho phep admin quan ly character_telemetry"
ON public.character_telemetry FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Cho phep admin xoa character_telemetry" ON public.character_telemetry;
CREATE POLICY "Cho phep admin xoa character_telemetry"
ON public.character_telemetry FOR DELETE
TO authenticated
USING (public.is_admin());

-- ==============================================================================
-- 10. POLICIES CHO BẢNG: MASTER_TAGS (TAG CHIẾN THUẬT QUẢN TRỊ)
-- ==============================================================================

ALTER TABLE public.master_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai master_tags" ON public.master_tags;
CREATE POLICY "Cho phep doc cong khai master_tags"
ON public.master_tags FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep admin toan quyen master_tags" ON public.master_tags;
CREATE POLICY "Cho phep admin toan quyen master_tags"
ON public.master_tags FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);


-- ==============================================================================
-- 11. CẤU HÌNH BUCKET LƯU TRỮ AVATAR TÙY CHỈNH (AVATARS STORAGE)
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Cho phep doc cong khai avatars" ON storage.objects;
CREATE POLICY "Cho phep doc cong khai avatars"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Cho phep user tai len avatar cua minh" ON storage.objects;
CREATE POLICY "Cho phep user tai len avatar cua minh"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Cho phep user cap nhat avatar cua minh" ON storage.objects;
CREATE POLICY "Cho phep user cap nhat avatar cua minh"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'avatars'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Cho phep user xoa avatar cua minh" ON storage.objects;
CREATE POLICY "Cho phep user xoa avatar cua minh"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND auth.uid()::text = (storage.foldername(name))[1]
);


-- ==============================================================================
-- 12. POLICIES CHO HỆ THỐNG THỬ THÁCH & CẤU HÌNH ĐỘNG (GÓI 5A)
-- ==============================================================================

ALTER TABLE IF EXISTS public.system_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai system_settings" ON public.system_settings;
CREATE POLICY "Cho phep doc cong khai system_settings"
ON public.system_settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep admin quan ly system_settings" ON public.system_settings;
CREATE POLICY "Cho phep admin quan ly system_settings"
ON public.system_settings FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

ALTER TABLE IF EXISTS public.challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai challenges" ON public.challenges;
CREATE POLICY "Cho phep doc cong khai challenges"
ON public.challenges FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep admin xoa challenges" ON public.challenges;
CREATE POLICY "Cho phep admin xoa challenges"
ON public.challenges FOR DELETE
TO authenticated
USING (public.is_admin());

ALTER TABLE IF EXISTS public.challenge_boosts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc cong khai challenge_boosts" ON public.challenge_boosts;
CREATE POLICY "Cho phep doc cong khai challenge_boosts"
ON public.challenge_boosts FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Cho phep authenticated insert challenge_boosts" ON public.challenge_boosts;
CREATE POLICY "Cho phep authenticated insert challenge_boosts"
ON public.challenge_boosts FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.challenges c
    WHERE c.id = challenge_boosts.challenge_id
      AND c.status = 'open'
      AND c.author_id <> auth.uid()
  )
);

DROP POLICY IF EXISTS "Cho phep user hoac admin delete challenge_boosts" ON public.challenge_boosts;
CREATE POLICY "Cho phep user hoac admin delete challenge_boosts"
ON public.challenge_boosts FOR DELETE
TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_admin()
);


-- ==============================================================================
-- HOÀN TẤT: KIỂM TRA TRẠNG THÁI RLS
-- ==============================================================================
-- Bạn có thể chạy query sau để kiểm tra xem RLS đã bật cho toàn bộ các bảng chưa:
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
