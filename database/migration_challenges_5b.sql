-- =========================================================================
-- ARK RE:CODE WEB HUB - PHASE 5B: CHALLENGE RESOLUTION, BONUS REWARDS & MODERATION
-- Ghi chú: File lưu trữ SQL đối chiếu cho các hàm RPC và View đã triển khai trên Supabase Live.
-- =========================================================================

-- 1. RPC Chốt phá giải Thử Thách (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.resolve_challenge(
  p_challenge_id uuid,
  p_counter_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_challenge public.challenges%ROWTYPE;
  v_counter_author uuid;
  v_config jsonb;
  v_x3_threshold integer := 3;
  v_boosts_count integer := 0;
  v_total_needs integer := 1;
  v_multiplier integer := 2;
  v_is_self_solve boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_challenge
  FROM public.challenges
  WHERE id = p_challenge_id
  FOR UPDATE;

  IF NOT FOUND OR v_challenge.status <> 'open' THEN
    RETURN jsonb_build_object(
      'resolved', false,
      'reason', 'already_solved'
    );
  END IF;

  SELECT author_id INTO v_counter_author
  FROM public.counters
  WHERE id = p_counter_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Counter not found';
  END IF;

  SELECT value INTO v_config
  FROM public.system_settings
  WHERE key = 'challenge_config';

  v_x3_threshold := GREATEST(2, COALESCE((v_config->>'x3_boost_threshold')::integer, 3));

  SELECT count(*)::integer INTO v_boosts_count
  FROM public.challenge_boosts
  WHERE challenge_id = p_challenge_id;

  v_total_needs := 1 + COALESCE(v_boosts_count, 0);
  v_is_self_solve := (v_challenge.author_id = COALESCE(v_counter_author, v_user_id));

  IF v_is_self_solve THEN
    v_multiplier := 1;
  ELSIF v_total_needs >= v_x3_threshold THEN
    v_multiplier := 3;
  ELSE
    v_multiplier := 2;
  END IF;

  UPDATE public.challenges
  SET
    status = 'solved',
    solved_by_counter_id = p_counter_id,
    solver_id = COALESCE(v_counter_author, v_user_id),
    reward_multiplier = v_multiplier,
    solved_at = now()
  WHERE id = p_challenge_id
    AND status = 'open';

  RETURN jsonb_build_object(
    'resolved', true,
    'multiplier', v_multiplier,
    'self_solve', v_is_self_solve
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_challenge(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_challenge(uuid, uuid) TO authenticated;

-- 2. RPC Admin xóa Thử Thách & tùy chọn phạt điểm chống spam
CREATE OR REPLACE FUNCTION public.admin_delete_challenge(
  p_challenge_id uuid,
  p_penalty_points integer DEFAULT 0
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_author_id uuid;
  v_penalty integer := GREATEST(0, COALESCE(p_penalty_points, 0));
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can execute admin_delete_challenge';
  END IF;

  SELECT author_id INTO v_author_id
  FROM public.challenges
  WHERE id = p_challenge_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  DELETE FROM public.challenges
  WHERE id = p_challenge_id;

  IF v_penalty > 0 AND v_author_id IS NOT NULL THEN
    UPDATE public.profiles
    SET penalty_points = COALESCE(penalty_points, 0) + v_penalty
    WHERE id = v_author_id;
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_challenge(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_challenge(uuid, integer) TO authenticated;

-- 3. Cập nhật View contributor_leaderboard tích hợp challenge_bonus_points
DROP VIEW IF EXISTS public.contributor_leaderboard;

CREATE VIEW public.contributor_leaderboard AS
WITH counter_stats AS (
  SELECT
    author_id,
    COUNT(id)::integer AS total_counters,
    COALESCE(SUM(votes), 0)::integer AS total_upvotes
  FROM public.counters
  WHERE author_id IS NOT NULL
  GROUP BY author_id
),
donation_stats AS (
  SELECT
    user_id,
    COALESCE(SUM(amount), 0)::bigint AS total_donated
  FROM public.donations
  WHERE is_verified = true AND user_id IS NOT NULL
  GROUP BY user_id
),
challenge_author_bonus AS (
  SELECT
    author_id AS user_id,
    COUNT(id)::integer * 20 AS bonus_points
  FROM public.challenges
  WHERE status = 'solved' AND author_id IS NOT NULL
  GROUP BY author_id
),
challenge_solver_bonus AS (
  SELECT
    solver_id AS user_id,
    COALESCE(SUM(GREATEST(0, COALESCE(reward_multiplier, 2) - 1) * 20), 0)::integer AS bonus_points
  FROM public.challenges
  WHERE status = 'solved'
    AND solver_id IS NOT NULL
    AND solver_id <> author_id
  GROUP BY solver_id
),
challenge_stats AS (
  SELECT
    user_id,
    SUM(bonus_points)::integer AS challenge_bonus_points
  FROM (
    SELECT user_id, bonus_points FROM challenge_author_bonus
    UNION ALL
    SELECT user_id, bonus_points FROM challenge_solver_bonus
  ) combined
  GROUP BY user_id
)
SELECT
  p.id,
  p.display_name,
  p.avatar_url,
  p.custom_avatar_url,
  p.player_id,
  p.ingame_name,
  p.guild_name,
  p.bio,
  p.custom_title,
  COALESCE(p.penalty_points, 0)::integer AS penalty_points,
  COALESCE(ds.total_donated, 0)::bigint AS total_donated,
  COALESCE(cs.total_counters, 0)::integer AS total_counters,
  COALESCE(cs.total_upvotes, 0)::integer AS total_upvotes,
  COALESCE(chs.challenge_bonus_points, 0)::integer AS challenge_bonus_points,
  GREATEST(
    0,
    (COALESCE(cs.total_counters, 0)::integer * 20)
    + (COALESCE(cs.total_upvotes, 0)::integer * 100)
    + (FLOOR(COALESCE(ds.total_donated, 0)::numeric / 1000)::integer * 50)
    + COALESCE(chs.challenge_bonus_points, 0)::integer
    - COALESCE(p.penalty_points, 0)::integer
  )::integer AS total_points
FROM public.profiles p
LEFT JOIN counter_stats cs ON cs.author_id = p.id
LEFT JOIN donation_stats ds ON ds.user_id = p.id
LEFT JOIN challenge_stats chs ON chs.user_id = p.id
WHERE COALESCE(cs.total_counters, 0) > 0
   OR COALESCE(ds.total_donated, 0) > 0
   OR COALESCE(chs.challenge_bonus_points, 0) > 0
ORDER BY total_points DESC, total_upvotes DESC, total_counters DESC;

GRANT SELECT ON public.contributor_leaderboard TO anon, authenticated;
