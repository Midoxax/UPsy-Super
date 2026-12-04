-- Behaviour test for 20261204083000_exam_practice.sql: separate pools, the
-- key withheld until answering, XP once per question per day, streaks, and
-- missed questions coming back first.
\set ON_ERROR_STOP 1
BEGIN;

CREATE FUNCTION pg_temp.expect(_ok boolean, _what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF NOT coalesce(_ok, false) THEN RAISE EXCEPTION 'FAILED: %', _what; END IF;
      RAISE NOTICE 'ok: %', _what; END $$;
CREATE FUNCTION pg_temp.raises(_sql text, _what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RAISE EXCEPTION 'FAILED: % (no error)', _what;
EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
  IF SQLERRM LIKE 'FAILED%' THEN RAISE; END IF;
  RAISE NOTICE 'ok: %', _what;
END $$;
CREATE FUNCTION pg_temp.as_user(_id uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', _id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', _id, 'role', 'authenticated')::text, true);
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text),
  pg_temp.as_user(uuid) TO authenticated, anon;

INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000fa0c1', 'practice@exam.test');
INSERT INTO public.exams (id, slug, title, question_count, is_published)
VALUES ('00000000-0000-0000-0000-0000000fa001', 'practice-test', 'Practice test', 1, true);
INSERT INTO public.exam_questions (id, exam_id, kind, prompt, options, correct, explanation, pool) VALUES
  ('00000000-0000-0000-0000-0000000fa101', '00000000-0000-0000-0000-0000000fa001', 'single',
   'Practice one', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]', '{a}', 'Because A.', 'practice'),
  ('00000000-0000-0000-0000-0000000fa102', '00000000-0000-0000-0000-0000000fa001', 'multiple',
   'Practice two', '[{"id":"a","text":"A"},{"id":"b","text":"B"},{"id":"c","text":"C"}]', '{a,c}', NULL, 'practice'),
  ('00000000-0000-0000-0000-0000000fa103', '00000000-0000-0000-0000-0000000fa001', 'single',
   'Exam secret', '[{"id":"a","text":"A"},{"id":"b","text":"B"}]', '{b}', NULL, 'exam');

-- Days already played: yesterday and the day before (a 2-day streak to extend).
INSERT INTO public.practice_answers (user_id, exam_id, question_id, correct, xp, day)
SELECT '00000000-0000-0000-0000-0000000fa0c1', '00000000-0000-0000-0000-0000000fa001',
       '00000000-0000-0000-0000-0000000fa102', true, 10,
       (now() AT TIME ZONE 'Africa/Casablanca')::date - d
FROM generate_series(1, 2) d;
-- and an old day, not consecutive
INSERT INTO public.practice_answers (user_id, exam_id, question_id, correct, xp, day)
VALUES ('00000000-0000-0000-0000-0000000fa0c1', '00000000-0000-0000-0000-0000000fa001',
        '00000000-0000-0000-0000-0000000fa102', false, 0,
        (now() AT TIME ZONE 'Africa/Casablanca')::date - 10);

SET LOCAL ROLE authenticated;
SELECT pg_temp.raises($$SELECT public.practice_next('00000000-0000-0000-0000-0000000fa001')$$,
  'practice needs a signed-in user');
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000fa0c1');

CREATE TEMP TABLE s AS SELECT public.practice_next('00000000-0000-0000-0000-0000000fa001') AS j;
SELECT pg_temp.expect((SELECT jsonb_array_length(j) = 2 FROM s), 'practice serves the practice pool only');
SELECT pg_temp.expect((SELECT NOT (j::text LIKE '%Exam secret%') AND NOT (j::text LIKE '%"correct"%') FROM s),
  'neither the exam bank nor the key reach practice');
SELECT pg_temp.expect((SELECT j->0->>'id' = '00000000-0000-0000-0000-0000000fa101' FROM s),
  'a question never seen comes first');

SELECT pg_temp.expect((public.practice_stats()->>'streak')::int = 2
                      AND NOT (public.practice_stats()->>'played_today')::boolean,
  'a streak survives until today is played');

CREATE TEMP TABLE a1 AS SELECT public.practice_answer('00000000-0000-0000-0000-0000000fa101', '{b}') AS j;
SELECT pg_temp.expect((SELECT NOT (j->>'correct')::boolean AND (j->>'xp')::int = 0
                              AND j->'correct_ids' = '["a"]' AND j->>'explanation' = 'Because A.' FROM a1),
  'a wrong answer shows the key and the explanation, no XP');
SELECT pg_temp.expect((public.practice_answer('00000000-0000-0000-0000-0000000fa101', '{a}')->>'xp')::int = 10,
  'a right answer earns 10 XP');
SELECT pg_temp.expect((public.practice_answer('00000000-0000-0000-0000-0000000fa101', '{a}')->>'xp')::int = 0,
  'the same question earns XP once a day');
SELECT pg_temp.expect((public.practice_answer('00000000-0000-0000-0000-0000000fa102', '{c,a}')->>'correct')::boolean,
  'multiple choice is right whatever the order');
SELECT pg_temp.raises($$SELECT public.practice_answer('00000000-0000-0000-0000-0000000fa103', '{b}')$$,
  'exam questions cannot be answered in practice');

CREATE TEMP TABLE st AS SELECT public.practice_stats() AS j;
SELECT pg_temp.expect((SELECT (j->>'streak')::int = 3 AND (j->>'today_xp')::int = 20
                              AND (j->>'xp')::int = 40 AND (j->>'goal')::int = 50 FROM st),
  'today extends the streak; XP adds up');
SELECT pg_temp.expect((SELECT (j->'exams'->'00000000-0000-0000-0000-0000000fa001'->>'mastered')::int = 2
                              AND (j->'exams'->'00000000-0000-0000-0000-0000000fa001'->>'pool')::int = 2 FROM st),
  'mastery counts questions whose last answer is right');

-- Missed questions come back before mastered ones.
SELECT public.practice_answer('00000000-0000-0000-0000-0000000fa102', '{a}');
SELECT pg_temp.expect((public.practice_next('00000000-0000-0000-0000-0000000fa001')->0->>'id')
                      = '00000000-0000-0000-0000-0000000fa102',
  'a missed question comes back first');

RESET ROLE;
SELECT pg_temp.expect((SELECT array_agg(id) FROM public.exam_questions
                       WHERE exam_id = '00000000-0000-0000-0000-0000000fa001' AND pool = 'exam')
                      = ARRAY['00000000-0000-0000-0000-0000000fa103'::uuid],
  'the exam pool stays apart');

ROLLBACK;
