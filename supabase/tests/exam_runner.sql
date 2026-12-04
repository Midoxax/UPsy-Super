-- Behaviour test for 20261204085000_exam_runner.sql: starting and resuming,
-- saves that arrive out of order, integrity signals, scoring, review by a
-- human, the certificate, the monitoring room and closing expired attempts.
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
CREATE FUNCTION pg_temp.as_user(_id uuid, _ip text DEFAULT '196.200.1.1') RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', _id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', _id, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.headers', json_build_object('cf-connecting-ip', _ip,
    'cf-ipcountry', 'ma', 'user-agent', 'test-browser')::text, true);
END $$;
-- The right answers for an attempt, as the page would send them.
CREATE FUNCTION pg_temp.key(_attempt uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER AS $$
  SELECT jsonb_object_agg(q.id, to_jsonb(q.correct))
  FROM public.exam_attempts a JOIN public.exam_questions q ON q.id = ANY (a.question_ids)
  WHERE a.id = _attempt;
$$;
CREATE FUNCTION pg_temp.attempt(_reg uuid) RETURNS uuid LANGUAGE sql SECURITY DEFINER AS $$
  SELECT id FROM public.exam_attempts WHERE registration_id = _reg;
$$;
-- Candidates cannot read attempts directly; the checks look through this.
CREATE FUNCTION pg_temp.attempts() RETURNS SETOF public.exam_attempts LANGUAGE sql SECURITY DEFINER AS $$
  SELECT * FROM public.exam_attempts;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.attempts() TO authenticated;
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text),
  pg_temp.as_user(uuid, text), pg_temp.key(uuid), pg_temp.attempt(uuid) TO authenticated, anon;

-- a: admin · c, d, e: candidates · x: someone else
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000ee0a1', 'run-admin@exam.test'),
  ('00000000-0000-0000-0000-0000000ee0c1', 'run-c@exam.test'),
  ('00000000-0000-0000-0000-0000000ee0d1', 'run-d@exam.test'),
  ('00000000-0000-0000-0000-0000000ee0e1', 'run-e@exam.test'),
  ('00000000-0000-0000-0000-0000000ee0f1', 'run-x@exam.test');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-0000000ee0a1', 'admin');

INSERT INTO public.exams (id, slug, title, question_count, duration_minutes, pass_mark_pct,
                          max_attempts, price_mad, is_published)
VALUES ('00000000-0000-0000-0000-0000000ee001', 'runner-test', 'Runner test', 3, 30, 60, 1, 0, true);
INSERT INTO public.exam_windows (id, exam_id, opens_at, closes_at, registration_closes_at) VALUES
  ('00000000-0000-0000-0000-0000000ee201', '00000000-0000-0000-0000-0000000ee001',
   now() - interval '10 minutes', now() + interval '2 hours', now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000ee202', '00000000-0000-0000-0000-0000000ee001',
   now() + interval '1 day', now() + interval '2 days', now() + interval '12 hours');
INSERT INTO public.exam_questions (exam_id, kind, prompt, options, correct, points) VALUES
  ('00000000-0000-0000-0000-0000000ee001', 'single', 'Question 1',
   '[{"id":"a","text":"A"},{"id":"b","text":"B"}]', '{a}', 1),
  ('00000000-0000-0000-0000-0000000ee001', 'multiple', 'Question 2',
   '[{"id":"a","text":"A"},{"id":"b","text":"B"},{"id":"c","text":"C"}]', '{a,c}', 2),
  ('00000000-0000-0000-0000-0000000ee001', 'true_false', 'Question 3',
   '[{"id":"a","text":"Vrai"},{"id":"b","text":"Faux"}]', '{b}', 1);
INSERT INTO public.exam_registrations (id, exam_id, window_id, user_id, payment_status) VALUES
  ('00000000-0000-0000-0000-0000000ee301', '00000000-0000-0000-0000-0000000ee001',
   '00000000-0000-0000-0000-0000000ee201', '00000000-0000-0000-0000-0000000ee0c1', 'none'),
  ('00000000-0000-0000-0000-0000000ee302', '00000000-0000-0000-0000-0000000ee001',
   '00000000-0000-0000-0000-0000000ee201', '00000000-0000-0000-0000-0000000ee0d1', 'none'),
  ('00000000-0000-0000-0000-0000000ee303', '00000000-0000-0000-0000-0000000ee001',
   '00000000-0000-0000-0000-0000000ee201', '00000000-0000-0000-0000-0000000ee0e1', 'none'),
  ('00000000-0000-0000-0000-0000000ee304', '00000000-0000-0000-0000-0000000ee001',
   '00000000-0000-0000-0000-0000000ee202', '00000000-0000-0000-0000-0000000ee0f1', 'none'),
  ('00000000-0000-0000-0000-0000000ee305', '00000000-0000-0000-0000-0000000ee001',
   '00000000-0000-0000-0000-0000000ee201', '00000000-0000-0000-0000-0000000ee0f1', 'submitted');

SET LOCAL ROLE authenticated;

-- Starting ------------------------------------------------------------------------
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0f1');
SELECT pg_temp.raises($$SELECT public.exam_start('00000000-0000-0000-0000-0000000ee304')$$,
  'a window that has not opened cannot be started');
SELECT pg_temp.raises($$SELECT public.exam_start('00000000-0000-0000-0000-0000000ee305')$$,
  'an unpaid registration cannot be started');
SELECT pg_temp.raises($$SELECT public.exam_start('00000000-0000-0000-0000-0000000ee301')$$,
  'nobody starts someone else''s registration');

SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0c1');
CREATE TEMP TABLE p1 AS SELECT public.exam_start('00000000-0000-0000-0000-0000000ee301',
                                                 '11111111-1111-1111-1111-111111111111') AS j;
SELECT pg_temp.expect((SELECT jsonb_array_length(j->'questions') = 3 FROM p1),
  'the attempt draws the exam''s number of questions');
SELECT pg_temp.expect((SELECT NOT (j::text LIKE '%"correct"%') FROM p1),
  'the answer key never reaches the page');
SELECT pg_temp.expect((SELECT (j->>'deadline_at')::timestamptz BETWEEN now() + interval '29 minutes'
                                                               AND now() + interval '31 minutes' FROM p1),
  'the server fixes the deadline at start');
SELECT pg_temp.expect((SELECT (public.exam_start('00000000-0000-0000-0000-0000000ee301'))->>'attempt_id'
                       = (SELECT j->>'attempt_id' FROM p1)),
  'starting again resumes the same attempt');

-- Saving --------------------------------------------------------------------------
CREATE TEMP TABLE ids AS SELECT pg_temp.attempt('00000000-0000-0000-0000-0000000ee301') AS c;
SELECT public.exam_save((SELECT c FROM ids), pg_temp.key((SELECT c FROM ids)), 5,
                        '11111111-1111-1111-1111-111111111111');
SELECT public.exam_save((SELECT c FROM ids), '{}'::jsonb, 3, '11111111-1111-1111-1111-111111111111');
SELECT pg_temp.expect((SELECT answers = pg_temp.key(id) AND answers_seq = 5
                       FROM pg_temp.attempts() WHERE id = (SELECT c FROM ids)),
  'an older save arriving late does not overwrite a newer one');
SELECT public.exam_save((SELECT c FROM ids),
  pg_temp.key((SELECT c FROM ids)) || '{"00000000-0000-0000-0000-000000000000":["a"],"junk":1}', 6,
  '11111111-1111-1111-1111-111111111111');
SELECT pg_temp.expect((SELECT (SELECT count(*) FROM jsonb_object_keys(answers)) = 3
                       FROM pg_temp.attempts() WHERE id = (SELECT c FROM ids)),
  'answers to questions outside the attempt are dropped');

SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0d1');
SELECT pg_temp.raises(format($$SELECT public.exam_save(%L, '{}'::jsonb, 99)$$, (SELECT c FROM ids)),
  'nobody saves into someone else''s attempt');

-- Signals ------------------------------------------------------------------------
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0c1');
SELECT public.exam_events((SELECT c FROM ids),
  '[{"kind":"window_blur","at":"2026-12-04T10:00:00Z"},{"kind":"drop_table"},{"kind":"online"}]',
  '11111111-1111-1111-1111-111111111111');
SELECT pg_temp.raises('SELECT count(*) FROM public.exam_integrity_events',
  'candidates cannot read the signal log');

-- Hand in: all right, one minor signal → passed with a certificate.
CREATE TEMP TABLE s1 AS SELECT public.exam_submit((SELECT c FROM ids), pg_temp.key((SELECT c FROM ids)),
                                                  7, '11111111-1111-1111-1111-111111111111') AS j;
SELECT pg_temp.expect((SELECT j->>'status' = 'passed' AND (j->>'score_pct')::numeric = 100 FROM s1),
  'a full paper with no serious signal passes at 100 %');
SELECT pg_temp.expect((SELECT j->'certificate'->>'number' LIKE 'UPSY-%' FROM s1),
  'passing issues the certificate');
SELECT pg_temp.expect((SELECT jsonb_array_length(j->'questions') = 0 FROM s1),
  'questions are no longer served once handed in');
SELECT pg_temp.expect((SELECT (public.exam_save((SELECT c FROM ids), '{}'::jsonb, 50))->>'status' = 'passed'),
  'a closed attempt accepts no more answers');

-- Second candidate: half right, changes network mid-exam → review.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0d1', '41.250.0.1');
SELECT public.exam_start('00000000-0000-0000-0000-0000000ee302', '22222222-2222-2222-2222-222222222222');
INSERT INTO ids SELECT pg_temp.attempt('00000000-0000-0000-0000-0000000ee302');
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0d1', '105.66.0.9');
-- another device takes over the same attempt
SELECT public.exam_save(pg_temp.attempt('00000000-0000-0000-0000-0000000ee302'), '{}'::jsonb, 1,
                        '33333333-3333-3333-3333-333333333333');
CREATE TEMP TABLE s2 AS SELECT public.exam_submit(pg_temp.attempt('00000000-0000-0000-0000-0000000ee302'),
  (SELECT jsonb_object_agg(k, v) FROM jsonb_each(pg_temp.key(pg_temp.attempt('00000000-0000-0000-0000-0000000ee302'))) e(k, v)
    JOIN public.exam_questions q ON q.id = k::uuid WHERE q.prompt = 'Question 2'),
  2, '33333333-3333-3333-3333-333333333333') AS j;
SELECT pg_temp.expect((SELECT j->>'status' = 'under_review' AND j->'score_pct' = 'null'::jsonb FROM s2),
  'a change of network sends the paper to review, score held back');

-- Third candidate: starts, then disappears.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0e1');
SELECT public.exam_start('00000000-0000-0000-0000-0000000ee303');

-- The monitoring room and review -------------------------------------------------------
SELECT pg_temp.raises($$SELECT public.exam_room('00000000-0000-0000-0000-0000000ee201')$$,
  'candidates cannot open the monitoring room');
SELECT pg_temp.raises(format('SELECT * FROM public.exam_attempt_events(%L)',
                             pg_temp.attempt('00000000-0000-0000-0000-0000000ee302')),
  'candidates cannot read a timeline');

SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ee0a1');
CREATE TEMP TABLE room AS SELECT public.exam_room('00000000-0000-0000-0000-0000000ee201') AS j;
SELECT pg_temp.expect((SELECT jsonb_array_length(j->'candidates') = 4 FROM room),
  'the room lists everyone registered for the session');
SELECT pg_temp.expect((SELECT x->>'ip' = '105.66.0.9' AND x->>'start_ip' = '41.250.0.1'
                              AND x->>'country' = 'MA' AND (x->'signals'->>'ip_change')::int = 1
                              AND (x->'signals'->>'dual_session')::int = 1
                       FROM room, jsonb_array_elements(j->'candidates') x
                       WHERE x->>'email' = 'run-d@exam.test'),
  'the room shows addresses, country and the signals');
SELECT pg_temp.expect((SELECT x->>'status' = 'not_started'
                       FROM room, jsonb_array_elements(j->'candidates') x
                       WHERE x->>'payment_status' = 'submitted'),
  'a candidate who has not started shows as such');
SELECT pg_temp.expect((SELECT count(*) >= 4 FROM public.exam_attempt_events(
                         pg_temp.attempt('00000000-0000-0000-0000-0000000ee302'))),
  'the reviewer reads the timeline');
SELECT pg_temp.expect(EXISTS (SELECT 1 FROM public.inbox_items()
                              WHERE kind = 'exam_review'
                                AND item_id = pg_temp.attempt('00000000-0000-0000-0000-0000000ee302')),
  'the paper waits in the Inbox');

SELECT pg_temp.raises(format($$SELECT public.exam_review(%L, false, '')$$,
                             pg_temp.attempt('00000000-0000-0000-0000-0000000ee302')),
  'voiding needs a reason');
SELECT pg_temp.expect(public.exam_review(pg_temp.attempt('00000000-0000-0000-0000-0000000ee302'), true,
                                         'Changement de réseau expliqué') = 'failed',
  'validated after review, the score decides (2 of 4 points is under 60 %)');
SELECT pg_temp.expect((SELECT certificate_id IS NULL AND reviewed_by IS NOT NULL
                       FROM pg_temp.attempts()
                       WHERE id = pg_temp.attempt('00000000-0000-0000-0000-0000000ee302')),
  'no certificate below the pass mark; the reviewer is recorded');
SELECT pg_temp.raises(format($$SELECT public.exam_review(%L, true)$$,
                             pg_temp.attempt('00000000-0000-0000-0000-0000000ee302')),
  'a review is closed once');

RESET ROLE;

-- Housekeeping --------------------------------------------------------------------------
UPDATE public.exam_attempts SET deadline_at = now() - interval '40 minutes'
 WHERE registration_id = '00000000-0000-0000-0000-0000000ee303';
SELECT pg_temp.expect(public.exam_tick() = 1, 'the tick closes an attempt left open past its deadline');
SELECT pg_temp.expect((SELECT status = 'failed' AND score_pct = 0 FROM pg_temp.attempts()
                       WHERE registration_id = '00000000-0000-0000-0000-0000000ee303'),
  'an abandoned blank paper is scored, not lost');

UPDATE public.exam_attempts SET submitted_at = now() - interval '200 days'
 WHERE registration_id = '00000000-0000-0000-0000-0000000ee302';
UPDATE public.exam_integrity_events SET created_at = now() - interval '200 days'
 WHERE attempt_id = pg_temp.attempt('00000000-0000-0000-0000-0000000ee302');
SELECT public.exam_tick();
SELECT pg_temp.expect((SELECT last_ip IS NULL AND start_ip IS NULL AND user_agent IS NULL
                       FROM pg_temp.attempts()
                       WHERE registration_id = '00000000-0000-0000-0000-0000000ee302'),
  'network data is erased after 180 days');
SELECT pg_temp.expect(NOT EXISTS (SELECT 1 FROM public.exam_integrity_events
                                  WHERE attempt_id = pg_temp.attempt('00000000-0000-0000-0000-0000000ee302')
                                    AND (ip IS NOT NULL OR detail ?| ARRAY['from', 'to', 'ua'])),
  'and from the signal log');

ROLLBACK;
