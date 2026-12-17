-- =========================================================================
-- ARK RE:CODE WEB HUB - HOTFIX 5B.1: COUNTER DELETE -> REOPEN/CLOSE CHALLENGE TRIGGER
-- Ghi chú: File lưu trữ SQL đối chiếu cho Trigger BEFORE DELETE trên public.counters
-- đã triển khai trên Supabase Live Database.
-- =========================================================================

CREATE OR REPLACE FUNCTION public.handle_challenge_on_counter_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_challenge RECORD;
  v_has_other_open boolean := false;
BEGIN
  FOR v_challenge IN
    SELECT id, matchup_id, created_at
    FROM public.challenges
    WHERE solved_by_counter_id = OLD.id
      AND status = 'solved'
  LOOP
    -- Kiểm tra xem matchup này đã có kèo 'open' nào khác chưa (tránh vi phạm idx_challenges_unique_open_matchup)
    SELECT EXISTS (
      SELECT 1
      FROM public.challenges
      WHERE matchup_id = v_challenge.matchup_id
        AND status = 'open'
        AND id <> v_challenge.id
    ) INTO v_has_other_open;

    -- Nếu trong vòng 7 ngày và chưa trùng kèo mở -> mở lại thành 'open'; ngược lại chuyển 'closed'
    IF v_challenge.created_at >= (now() - interval '7 days') AND NOT v_has_other_open THEN
      UPDATE public.challenges
      SET
        status = 'open',
        solved_by_counter_id = NULL,
        solver_id = NULL,
        reward_multiplier = NULL,
        solved_at = NULL
      WHERE id = v_challenge.id;
    ELSE
      UPDATE public.challenges
      SET
        status = 'closed',
        solved_by_counter_id = NULL,
        solver_id = NULL,
        reward_multiplier = NULL,
        solved_at = NULL
      WHERE id = v_challenge.id;
    END IF;
  END LOOP;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_challenge_on_counter_delete ON public.counters;

CREATE TRIGGER trg_challenge_on_counter_delete
  BEFORE DELETE ON public.counters
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_challenge_on_counter_delete();
