-- ==============================================================================
-- ARK RE:CODE WEB HUB - MIGRATION GÓI 5A: HỆ THỐNG THỬ THÁCH & CẤU HÌNH ĐỘNG
-- ==============================================================================
-- Hướng dẫn: Dán toàn bộ đoạn SQL này vào Supabase Dashboard -> SQL Editor -> Run.
-- Thiết kế an toàn (idempotent): có thể chạy lại nhiều lần không gây lỗi.
-- Khớp 100% kiểu dữ liệu UUID của matchups(id), counters(id), profiles(id)
-- và các helper public.is_admin(), public.is_contributor_or_admin().
-- ==============================================================================

-- 1. BẢNG CẤU HÌNH HỆ THỐNG ĐỘNG: public.system_settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.system_settings (key, value)
VALUES (
  'challenge_config',
  '{"max_open_per_user": 1, "max_daily_per_user": 3, "default_spam_penalty": 50, "x3_boost_threshold": 3}'::jsonb
)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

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


-- 2. BẢNG THỬ THÁCH GIẢI MÃ: public.challenges
CREATE TABLE IF NOT EXISTS public.challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matchup_id uuid NOT NULL REFERENCES public.matchups(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'solved', 'closed')),
  solved_by_counter_id uuid REFERENCES public.counters(id) ON DELETE SET NULL,
  solver_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reward_multiplier integer CHECK (reward_multiplier IS NULL OR reward_multiplier IN (2, 3)),
  created_at timestamptz NOT NULL DEFAULT now(),
  solved_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_challenges_unique_open_matchup
  ON public.challenges(matchup_id)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_challenges_status_created
  ON public.challenges(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_challenges_author_created
  ON public.challenges(author_id, created_at DESC);

ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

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


-- 3. BẢNG LƯỢT +1 CẦN GIẢI: public.challenge_boosts
CREATE TABLE IF NOT EXISTS public.challenge_boosts (
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (challenge_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_challenge_boosts_user
  ON public.challenge_boosts(user_id);

ALTER TABLE public.challenge_boosts ENABLE ROW LEVEL SECURITY;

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


-- 4. RPC: public.create_challenge(...)
-- Mở cho mọi tài khoản đã đăng nhập (Viewer, Contributor, Admin).
-- Tự động kiểm tra quota từ system_settings, tạo matchup/team_members (nếu chưa có),
-- chống trùng kèo đang mở theo matchup_hash, và trả về challenge id vừa tạo.
CREATE OR REPLACE FUNCTION public.create_challenge(
  p_mode text,
  p_matchup_hash text,
  p_defense_team jsonb,
  p_note text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_mode text;
  v_required_count integer;
  v_member_count integer;
  v_clean_note text;
  v_computed_hash text;
  v_hash text;
  v_config jsonb;
  v_max_open integer := 1;
  v_max_daily integer := 3;
  v_open_count integer := 0;
  v_daily_count integer := 0;
  v_matchup_id uuid;
  v_challenge_id uuid;
BEGIN
  -- 1. Yêu cầu đăng nhập (mở cho cả Viewer, Contributor, Admin)
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập tài khoản để đăng Thử Thách!';
  END IF;

  -- 2. Kiểm tra độ dài ghi chú tối thiểu 10 ký tự
  v_clean_note := trim(regexp_replace(COALESCE(p_note, ''), '[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]', '', 'g'));
  IF char_length(v_clean_note) < 10 THEN
    RAISE EXCEPTION 'Ghi chú Thử Thách phải có ít nhất 10 ký tự!';
  END IF;
  v_clean_note := left(v_clean_note, 1000);

  -- Chuẩn hóa chế độ & kiểm tra đội hình phòng thủ
  v_mode := CASE WHEN lower(trim(COALESCE(p_mode, 'gvg'))) = 'arena' THEN 'arena' ELSE 'gvg' END;
  v_required_count := CASE WHEN v_mode = 'arena' THEN 4 ELSE 3 END;

  IF p_defense_team IS NULL OR jsonb_typeof(p_defense_team) <> 'array' THEN
    RAISE EXCEPTION 'Dữ liệu đội hình phòng thủ không hợp lệ!';
  END IF;

  SELECT
    count(*),
    string_agg(lower(trim(elem->>'character_name')), '-' ORDER BY lower(trim(elem->>'character_name')) COLLATE "C")
  INTO v_member_count, v_computed_hash
  FROM jsonb_array_elements(p_defense_team) AS elem
  WHERE trim(COALESCE(elem->>'character_name', '')) <> '';

  IF COALESCE(v_member_count, 0) < v_required_count THEN
    RAISE EXCEPTION 'Vui lòng chọn đủ % tướng phòng thủ cho chế độ %!', v_required_count, upper(v_mode);
  END IF;

  v_hash := COALESCE(NULLIF(lower(trim(COALESCE(p_matchup_hash, ''))), ''), v_computed_hash);
  IF v_hash IS NULL OR v_hash = '' THEN
    RAISE EXCEPTION 'Không thể tạo mã nhận diện đội hình (matchup_hash)!';
  END IF;

  -- 3. Đọc cấu hình động từ system_settings (fallback 1 / 3)
  SELECT value INTO v_config
  FROM public.system_settings
  WHERE key = 'challenge_config';

  v_max_open := GREATEST(1, COALESCE((v_config->>'max_open_per_user')::integer, 1));
  v_max_daily := GREATEST(1, COALESCE((v_config->>'max_daily_per_user')::integer, 3));

  -- 4. Kiểm tra quota của auth.uid() theo giờ Việt Nam (Asia/Ho_Chi_Minh)
  SELECT count(*) INTO v_open_count
  FROM public.challenges
  WHERE author_id = v_user_id
    AND status = 'open';

  IF v_open_count >= v_max_open THEN
    RAISE EXCEPTION 'Bạn đang có % thử thách chưa giải (tối đa % kèo mở cùng lúc). Hãy chờ phá giải hoặc đóng bớt kèo cũ!',
      v_open_count, v_max_open;
  END IF;

  SELECT count(*) INTO v_daily_count
  FROM public.challenges
  WHERE author_id = v_user_id
    AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;

  IF v_daily_count >= v_max_daily THEN
    RAISE EXCEPTION 'Bạn đã đạt giới hạn %/% thử thách trong ngày hôm nay (giờ Việt Nam). Vui lòng quay lại vào ngày mai!',
      v_daily_count, v_max_daily;
  END IF;

  -- 5. Tìm matchup theo matchup_hash; nếu chưa có thì tự tạo matchup + team_members phe thủ
  SELECT id INTO v_matchup_id
  FROM public.matchups
  WHERE matchup_hash = v_hash
  LIMIT 1;

  IF v_matchup_id IS NULL THEN
    INSERT INTO public.matchups (matchup_hash, mode, season_id, author_id)
    VALUES (v_hash, v_mode, 'S1', v_user_id)
    ON CONFLICT (matchup_hash) DO NOTHING
    RETURNING id INTO v_matchup_id;

    IF v_matchup_id IS NULL THEN
      SELECT id INTO v_matchup_id
      FROM public.matchups
      WHERE matchup_hash = v_hash
      LIMIT 1;
    ELSE
      INSERT INTO public.team_members (parent_id, team_type, slot_index, character_name, bond_id, gears)
      SELECT
        v_matchup_id,
        'defense',
        LEAST(4, GREATEST(1, COALESCE(NULLIF((t.elem->>'slot_index')::integer, 0), t.ord::integer))),
        trim(t.elem->>'character_name'),
        NULLIF(trim(COALESCE(t.elem->>'bond_id', '')), ''),
        COALESCE(
          ARRAY(
            SELECT jsonb_array_elements_text(
              CASE
                WHEN jsonb_typeof(t.elem->'gears') = 'array' THEN t.elem->'gears'
                ELSE '[]'::jsonb
              END
            )
          ),
          '{}'::text[]
        )
      FROM jsonb_array_elements(p_defense_team) WITH ORDINALITY AS t(elem, ord)
      WHERE trim(COALESCE(t.elem->>'character_name', '')) <> '';
    END IF;
  END IF;

  -- 6. Kiểm tra kèo mở trùng lặp trên cùng matchup_id
  IF EXISTS (
    SELECT 1 FROM public.challenges
    WHERE matchup_id = v_matchup_id
      AND status = 'open'
  ) THEN
    RAISE EXCEPTION 'Đội hình phòng thủ này đã có một Thử Thách đang mở! Hãy bấm "+1 Cần giải" thay vì tạo kèo trùng.';
  END IF;

  -- 7. Tạo thử thách mới
  BEGIN
    INSERT INTO public.challenges (matchup_id, author_id, note, status)
    VALUES (v_matchup_id, v_user_id, v_clean_note, 'open')
    RETURNING id INTO v_challenge_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'Đội hình phòng thủ này đã có một Thử Thách đang mở! Hãy bấm "+1 Cần giải" thay vì tạo kèo trùng.';
  END;

  RETURN v_challenge_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_challenge(text, text, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_challenge(text, text, jsonb, text) TO authenticated;


-- 5. RPC: public.close_own_challenge(p_challenge_id uuid)
-- Cho phép chính tác giả (hoặc Admin) đóng thử thách đang 'open' sang 'closed'.
CREATE OR REPLACE FUNCTION public.close_own_challenge(
  p_challenge_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_challenge record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập để thực hiện thao tác này!';
  END IF;

  SELECT id, author_id, status
  INTO v_challenge
  FROM public.challenges
  WHERE id = p_challenge_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy thử thách này!';
  END IF;

  IF v_challenge.author_id <> v_user_id AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Bạn không có quyền đóng thử thách của người khác!';
  END IF;

  IF v_challenge.status <> 'open' THEN
    RAISE EXCEPTION 'Chỉ có thể đóng thử thách đang ở trạng thái mở!';
  END IF;

  UPDATE public.challenges
  SET status = 'closed'
  WHERE id = p_challenge_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.close_own_challenge(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.close_own_challenge(uuid) TO authenticated;
