-- Behaviour test for 20261204080000_exam_centre.sql: who may sit an exam
-- (profile, training, League membership, attempts, certificate), windows
-- and capacity, paid registration with numbered receipts, the Inbox entry,
-- and the answer key staying out of candidates' reach.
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
CREATE FUNCTION pg_temp.reasons(_uid uuid) RETURNS text[] LANGUAGE sql AS $$
  SELECT array(SELECT jsonb_array_elements_text(
    public.exam_eligibility('00000000-0000-0000-0000-0000000ec001', _uid)->'reasons') ORDER BY 1);
$$;
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text),
  pg_temp.as_user(uuid) TO authenticated, anon;

-- a: admin · p, q: psychologists · m: psychologist + League member · u: user
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000ec0a1', 'ex-admin@exam.test'),
  ('00000000-0000-0000-0000-0000000ec0b1', 'ex-psy@exam.test'),
  ('00000000-0000-0000-0000-0000000ec0b2', 'ex-psy2@exam.test'),
  ('00000000-0000-0000-0000-0000000ec0c1', 'ex-member@exam.test'),
  ('00000000-0000-0000-0000-0000000ec0d1', 'ex-user@exam.test');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-0000000ec0a1', 'admin'),
  ('00000000-0000-0000-0000-0000000ec0b1', 'psychologist'),
  ('00000000-0000-0000-0000-0000000ec0b2', 'psychologist'),
  ('00000000-0000-0000-0000-0000000ec0c1', 'psychologist');
INSERT INTO public.league_memberships (user_id, plan_id, status, member_number, starts_on, ends_on)
  SELECT '00000000-0000-0000-0000-0000000ec0c1', (SELECT id FROM public.league_membership_plans
                                                   WHERE code = 'praticien'),
         'active', 'LSSPM-EX-1', current_date - 30, current_date + 300;

-- A one-course training the exam requires.
INSERT INTO public.courses (id, slug, title, is_published)
VALUES ('00000000-0000-0000-0000-0000000ec101', 'exam-test-course', 'Exam test course', true);
INSERT INTO public.course_modules (id, course_id, title, order_index)
VALUES ('00000000-0000-0000-0000-0000000ec102', '00000000-0000-0000-0000-0000000ec101', 'Only module', 1);
INSERT INTO public.trainings (id, slug, title, is_published)
VALUES ('00000000-0000-0000-0000-0000000ec103', 'exam-test-training', 'Exam test training', true);
INSERT INTO public.training_courses (training_id, course_id, position)
VALUES ('00000000-0000-0000-0000-0000000ec103', '00000000-0000-0000-0000-0000000ec101', 1);

INSERT INTO public.exams (id, slug, title, criteria, profiles_allowed, training_id, training_rule,
                          price_mad, member_price_mad, max_attempts, is_published)
VALUES ('00000000-0000-0000-0000-0000000ec001', 'exam-test', 'Certification test',
        'QCM, 70 % requis', '{psychologist}', '00000000-0000-0000-0000-0000000ec103', 'completed',
        500, 300, 2, true),
       ('00000000-0000-0000-0000-0000000ec002', 'exam-draft', 'Draft exam', NULL, '{}', NULL, 'none',
        0, NULL, 1, false);
-- w1: in two days, two seats · w0: open now (registration closed) · w2: next month
INSERT INTO public.exam_windows (id, exam_id, opens_at, closes_at, capacity) VALUES
  ('00000000-0000-0000-0000-0000000ec201', '00000000-0000-0000-0000-0000000ec001',
   now() + interval '2 days', now() + interval '3 days', 2),
  ('00000000-0000-0000-0000-0000000ec200', '00000000-0000-0000-0000-0000000ec001',
   now() - interval '1 hour', now() + interval '1 hour', NULL),
  ('00000000-0000-0000-0000-0000000ec202', '00000000-0000-0000-0000-0000000ec001',
   now() + interval '30 days', now() + interval '31 days', NULL);

INSERT INTO public.exam_questions (exam_id, kind, prompt, options, correct) VALUES
  ('00000000-0000-0000-0000-0000000ec001', 'single', 'Question secrète',
   '[{"id":"a","text":"Oui"},{"id":"b","text":"Non"}]', '{a}');

SELECT pg_temp.raises($q$
  INSERT INTO public.exam_questions (exam_id, kind, prompt, options, correct) VALUES
  ('00000000-0000-0000-0000-0000000ec001', 'single', 'Deux bonnes réponses ?',
   '[{"id":"a","text":"A"},{"id":"b","text":"B"}]', '{a,b}') $q$,
  'a single-answer question cannot have two correct options');
SELECT pg_temp.raises($q$
  INSERT INTO public.exam_questions (exam_id, kind, prompt, options, correct) VALUES
  ('00000000-0000-0000-0000-0000000ec001', 'multiple', 'Réponse inconnue',
   '[{"id":"a","text":"A"},{"id":"b","text":"B"}]', '{c}') $q$,
  'the answer key must name existing options');

-- Signed out: the catalogue shows published exams only, and asks to sign in.
SET LOCAL ROLE anon;
SELECT pg_temp.expect(
  (SELECT count(*) FROM jsonb_array_elements(public.exam_catalog()) x
    WHERE x->>'slug' IN ('exam-test', 'exam-draft')) = 1,
  'the catalogue lists published exams only');
SELECT pg_temp.expect(
  (SELECT x->'eligibility'->'reasons' FROM jsonb_array_elements(public.exam_catalog()) x
    WHERE x->>'slug' = 'exam-test') = '["sign_in"]'::jsonb,
  'signed out, eligibility asks to sign in');
SELECT pg_temp.expect(
  (SELECT jsonb_array_length(x->'windows') FROM jsonb_array_elements(public.exam_catalog()) x
    WHERE x->>'slug' = 'exam-test') = 3,
  'open and upcoming windows are listed');
SELECT pg_temp.expect(public.exam_catalog()::text NOT LIKE '%Question secrète%',
  'the catalogue never carries questions');
RESET ROLE;

-- Eligibility by profile and training.
SELECT pg_temp.expect(pg_temp.reasons('00000000-0000-0000-0000-0000000ec0d1')
                      = ARRAY['profile', 'training_completed'],
  'a plain user lacks the profile and the training');
SELECT pg_temp.expect(pg_temp.reasons('00000000-0000-0000-0000-0000000ec0b1') = ARRAY['training_completed'],
  'a psychologist still needs the training');

SET LOCAL ROLE authenticated;
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0d1');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec201') = 'not_eligible',
  'an ineligible user cannot register');
SELECT pg_temp.expect((SELECT count(*) FROM public.exam_questions) = 0,
  'candidates cannot read the question bank');
RESET ROLE;

INSERT INTO public.course_enrollments (user_id, course_id, completed_modules)
SELECT u, '00000000-0000-0000-0000-0000000ec101', ARRAY['00000000-0000-0000-0000-0000000ec102'::uuid]
FROM (VALUES ('00000000-0000-0000-0000-0000000ec0b1'::uuid), ('00000000-0000-0000-0000-0000000ec0b2'),
             ('00000000-0000-0000-0000-0000000ec0c1')) v(u);
SELECT pg_temp.expect(cardinality(pg_temp.reasons('00000000-0000-0000-0000-0000000ec0b1')) = 0,
  'training completed: eligible');

-- Registration, price and capacity.
SET LOCAL ROLE authenticated;
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0b1');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec200') = 'closed',
  'registration closes when the window opens');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec201') = 'payment_required',
  'a paid exam asks for payment');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec201') = 'payment_required',
  'registering twice keeps the same seat');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec202') = 'already_registered',
  'one live seat per exam');
SELECT pg_temp.expect((SELECT amount_mad FROM public.exam_registrations
                        WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1') = 500,
  'non-members pay the full price');
SELECT pg_temp.expect((public.exam_payment_info((SELECT id FROM public.exam_registrations
                        WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'))->>'reference') LIKE 'EXM-%',
  'payment info gives a transfer reference');

SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0c1');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec201') = 'payment_required',
  'the member registers');
SELECT pg_temp.expect((SELECT amount_mad FROM public.exam_registrations
                        WHERE user_id = '00000000-0000-0000-0000-0000000ec0c1') = 300,
  'League members pay the member price');

SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0b2');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec201') = 'full',
  'a full window refuses a third seat');
SELECT pg_temp.expect(
  (SELECT (w->>'seats_left')::int FROM jsonb_array_elements(public.exam_catalog()) x,
          jsonb_array_elements(x->'windows') w
    WHERE x->>'slug' = 'exam-test' AND w->>'id' = '00000000-0000-0000-0000-0000000ec201') = 0,
  'the catalogue shows seats left');

-- Payment: submitted, then verified by U.Psy with a numbered receipt.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0b1');
SELECT public.submit_exam_payment((SELECT id FROM public.exam_registrations
  WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'), 'VIR-123456');
SELECT pg_temp.raises($q$ SELECT public.verify_exam_payment((SELECT id FROM public.exam_registrations
  WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'), true) $q$,
  'a candidate cannot verify a payment');
RESET ROLE;
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.notifications WHERE user_id = '00000000-0000-0000-0000-0000000ec0a1'
           AND title = 'Paiement d''examen à vérifier' AND action_url = '/inbox'),
  'a submitted transfer alerts admins');

SET LOCAL ROLE authenticated;
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0a1');
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.inbox_items() WHERE kind = 'exam_payment' AND amount_mad = 500),
  'the transfer waits in the Inbox');
SELECT pg_temp.raises($q$ SELECT public.verify_exam_payment((SELECT id FROM public.exam_registrations
  WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'), false, '') $q$,
  'a refusal needs a reason');
SELECT pg_temp.expect(
  public.verify_exam_payment((SELECT id FROM public.exam_registrations
    WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'), true) ~ '^EXM-[0-9]{4}-[0-9]{4}$',
  'a verified payment gets a numbered receipt');
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.inbox_items() WHERE kind = 'exam_payment'),
  'a verified transfer leaves the Inbox');
SELECT pg_temp.expect(
  (SELECT count(*) FROM public.exam_window_roster('00000000-0000-0000-0000-0000000ec201')) = 2,
  'the window roster lists both seats');
RESET ROLE;
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.notifications WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'
           AND title LIKE 'Paiement confirmé%' AND email_status = 'pending'),
  'the candidate is emailed the confirmation');

-- Cancelling: a paid seat stays; an unpaid one frees the place.
SET LOCAL ROLE authenticated;
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0b1');
SELECT pg_temp.raises($q$ SELECT public.cancel_exam_registration((SELECT id FROM public.exam_registrations
  WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1')) $q$,
  'a candidate cannot cancel a paid seat');
SELECT pg_temp.expect(
  (SELECT x->'registrations'->0->>'receipt_number' FROM jsonb_array_elements(public.exam_catalog()) x
    WHERE x->>'slug' = 'exam-test') LIKE 'EXM-%',
  'the candidate sees the receipt in the exam centre');
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0c1');
SELECT public.cancel_exam_registration((SELECT id FROM public.exam_registrations
  WHERE user_id = '00000000-0000-0000-0000-0000000ec0c1'));
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ec0b2');
SELECT pg_temp.expect(public.register_exam('00000000-0000-0000-0000-0000000ec201') = 'payment_required',
  'a cancelled seat frees the place');
RESET ROLE;

-- Attempts and certificates close the door.
INSERT INTO public.exam_attempts (registration_id, exam_id, user_id, deadline_at, question_ids, status)
SELECT id, exam_id, user_id, now(), '{}', 'failed' FROM public.exam_registrations
 WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1';
INSERT INTO public.exam_registrations (exam_id, window_id, user_id)
VALUES ('00000000-0000-0000-0000-0000000ec001', '00000000-0000-0000-0000-0000000ec200',
        '00000000-0000-0000-0000-0000000ec0b1');
INSERT INTO public.exam_attempts (registration_id, exam_id, user_id, deadline_at, question_ids, status)
SELECT id, exam_id, user_id, now(), '{}', 'failed' FROM public.exam_registrations
 WHERE user_id = '00000000-0000-0000-0000-0000000ec0b1'
   AND window_id = '00000000-0000-0000-0000-0000000ec200';
SELECT pg_temp.expect(pg_temp.reasons('00000000-0000-0000-0000-0000000ec0b1') = ARRAY['attempts_used'],
  'used attempts close eligibility');

INSERT INTO public.certificates (user_id, certificate_type, title, recipient_name, reference_id)
VALUES ('00000000-0000-0000-0000-0000000ec0c1', 'exam_certification', 'Certification test',
        'Member', '00000000-0000-0000-0000-0000000ec001');
SELECT pg_temp.expect(pg_temp.reasons('00000000-0000-0000-0000-0000000ec0c1') = ARRAY['certified'],
  'a certified candidate does not sit the exam again');

ROLLBACK;
