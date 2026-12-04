-- Practice mode: short gamified sessions to prepare for a certification.
--
--   * Practice questions live in their own pool (exam_questions.pool =
--     'practice'). The exam never draws them and practice never serves the
--     exam pool, so practising cannot leak the certification bank.
--   * Each answer is checked at once, with the explanation.
--   * XP: 10 per right answer, once per question per day (no farming);
--     daily goal 50 XP; a streak counts consecutive days (Casablanca time)
--     with at least one answer. Questions missed come back first.

ALTER TABLE public.exam_questions
  ADD COLUMN IF NOT EXISTS pool text NOT NULL DEFAULT 'exam' CHECK (pool IN ('exam', 'practice'));
CREATE INDEX IF NOT EXISTS exam_questions_pool_idx ON public.exam_questions (exam_id, pool) WHERE is_active;

-- The bank size shown to admins is the exam pool only.
CREATE OR REPLACE FUNCTION public.exam_bank_size(_exam uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.has_role(auth.uid(), 'admin')
              THEN (SELECT count(*)::int FROM public.exam_questions
                    WHERE exam_id = _exam AND is_active AND pool = 'exam') END;
$$;

CREATE TABLE IF NOT EXISTS public.practice_answers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.exam_questions(id) ON DELETE CASCADE,
  correct boolean NOT NULL,
  xp integer NOT NULL DEFAULT 0,
  answered_at timestamptz NOT NULL DEFAULT now(),
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Africa/Casablanca')::date
);
CREATE INDEX IF NOT EXISTS practice_answers_user_idx ON public.practice_answers (user_id, day);
CREATE INDEX IF NOT EXISTS practice_answers_question_idx ON public.practice_answers (user_id, question_id, answered_at DESC);
CREATE INDEX IF NOT EXISTS practice_answers_exam_idx ON public.practice_answers (exam_id);
CREATE INDEX IF NOT EXISTS practice_answers_q_idx ON public.practice_answers (question_id);
ALTER TABLE public.practice_answers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS practice_answers_own ON public.practice_answers;
CREATE POLICY practice_answers_own ON public.practice_answers FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
REVOKE ALL ON public.practice_answers FROM PUBLIC, anon;
GRANT SELECT ON public.practice_answers TO authenticated;

-- A session's questions, without the key: never seen first, then those
-- last answered wrong, then the rest; random within each.
CREATE OR REPLACE FUNCTION public.practice_next(_exam uuid, _n integer DEFAULT 10)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.exams WHERE id = _exam AND is_published) THEN
    RAISE EXCEPTION 'not found';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', q.id, 'kind', q.kind, 'section', q.section, 'points', q.points,
      'prompt', q.prompt, 'prompt_ar', q.prompt_ar, 'prompt_en', q.prompt_en,
      'options', q.options) ORDER BY s.rank, s.r)
    FROM (
      SELECT q.id,
             CASE WHEN last.correct IS NULL THEN 0 WHEN NOT last.correct THEN 1 ELSE 2 END AS rank,
             random() AS r
      FROM public.exam_questions q
      LEFT JOIN LATERAL (
        SELECT pa.correct FROM public.practice_answers pa
        WHERE pa.user_id = auth.uid() AND pa.question_id = q.id
        ORDER BY pa.answered_at DESC, pa.id DESC LIMIT 1) last ON true
      WHERE q.exam_id = _exam AND q.pool = 'practice' AND q.is_active
      ORDER BY 2, 3
      LIMIT least(greatest(coalesce(_n, 10), 1), 30)
    ) s JOIN public.exam_questions q ON q.id = s.id), '[]'::jsonb);
END $$;

-- Your stats: XP, today's XP against the goal, streak, and per exam how
-- much of the practice pool you have mastered (last answer right).
CREATE OR REPLACE FUNCTION public.practice_stats()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH me AS (SELECT auth.uid() AS uid, (now() AT TIME ZONE 'Africa/Casablanca')::date AS today),
  days AS (
    SELECT DISTINCT pa.day FROM public.practice_answers pa, me WHERE pa.user_id = me.uid),
  -- Consecutive days ending today, or yesterday (today not played yet).
  streak AS (
    SELECT count(*)::int AS n FROM (
      SELECT d.day, (SELECT max(day) FROM days) - d.day AS back,
             row_number() OVER (ORDER BY d.day DESC) - 1 AS k
      FROM days d) x, me
    WHERE (SELECT max(day) FROM days) >= me.today - 1 AND x.back = x.k)
  SELECT jsonb_build_object(
    'xp', coalesce((SELECT sum(xp) FROM public.practice_answers, me WHERE user_id = me.uid), 0),
    'today_xp', coalesce((SELECT sum(xp) FROM public.practice_answers, me
                          WHERE user_id = me.uid AND day = me.today), 0),
    'goal', 50,
    'streak', coalesce((SELECT n FROM streak), 0),
    'played_today', EXISTS (SELECT 1 FROM days, me WHERE days.day = me.today),
    'answered', (SELECT count(*) FROM public.practice_answers, me WHERE user_id = me.uid),
    'exams', coalesce((
      SELECT jsonb_object_agg(e.id, jsonb_build_object(
        'pool', (SELECT count(*) FROM public.exam_questions q
                 WHERE q.exam_id = e.id AND q.pool = 'practice' AND q.is_active),
        'mastered', (SELECT count(*) FROM public.exam_questions q, me
                     WHERE q.exam_id = e.id AND q.pool = 'practice' AND q.is_active
                       AND (SELECT pa.correct FROM public.practice_answers pa
                            WHERE pa.user_id = me.uid AND pa.question_id = q.id
                            ORDER BY pa.answered_at DESC, pa.id DESC LIMIT 1))))
      FROM public.exams e WHERE e.is_published), '{}'::jsonb));
$$;

-- Answer one practice question: right or wrong, the key, the explanation,
-- the XP earned.
CREATE OR REPLACE FUNCTION public.practice_answer(_question uuid, _choice text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE q public.exam_questions; _ok boolean; _xp integer := 0; _today date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  SELECT * INTO q FROM public.exam_questions
   WHERE id = _question AND pool = 'practice' AND is_active
     AND EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.is_published);
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  _today := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  _ok := (SELECT coalesce(array_agg(DISTINCT x ORDER BY x), '{}') FROM unnest(coalesce(_choice, '{}')) x)
       = (SELECT array_agg(c ORDER BY c) FROM unnest(q.correct) c);
  IF _ok AND NOT EXISTS (SELECT 1 FROM public.practice_answers
                         WHERE user_id = auth.uid() AND question_id = q.id AND day = _today AND xp > 0) THEN
    _xp := 10;
  END IF;
  -- A flood of answers is not practice.
  IF (SELECT count(*) FROM public.practice_answers
       WHERE user_id = auth.uid() AND answered_at > now() - interval '1 minute') >= 40 THEN
    RAISE EXCEPTION 'slow down';
  END IF;
  INSERT INTO public.practice_answers (user_id, exam_id, question_id, correct, xp, day)
  VALUES (auth.uid(), q.exam_id, q.id, _ok, _xp, _today);
  RETURN jsonb_build_object('correct', _ok, 'correct_ids', to_jsonb(q.correct),
                            'explanation', q.explanation, 'xp', _xp);
END $$;

REVOKE ALL ON FUNCTION public.practice_next(uuid, integer), public.practice_stats(),
  public.practice_answer(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.practice_next(uuid, integer), public.practice_stats(),
  public.practice_answer(uuid, text[]) TO authenticated;
