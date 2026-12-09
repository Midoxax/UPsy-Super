-- Behaviour test for 20261209160000_training_cohorts.sql: who sees a
-- programme, trainers' special access, QR check-in, attendance summary,
-- invites attached at sign-up.
\set ON_ERROR_STOP 1
BEGIN;

CREATE FUNCTION pg_temp.expect(_ok boolean, _what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF NOT coalesce(_ok, false) THEN RAISE EXCEPTION 'FAILED: %', _what; END IF;
      RAISE NOTICE 'ok: %', _what; END $$;
CREATE FUNCTION pg_temp.raises(_sql text, _what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RAISE EXCEPTION 'FAILED: % (no error)', _what;
EXCEPTION WHEN OTHERS THEN
  IF SQLERRM LIKE 'FAILED%' THEN RAISE; END IF;
  RAISE NOTICE 'ok: %', _what;
END $$;
CREATE FUNCTION pg_temp.as_user(_id uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', _id::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', _id, 'role', 'authenticated')::text, true);
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text), pg_temp.as_user(uuid) TO authenticated;

-- a admin · t trainer · p participant · q second participant · x outsider
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000c0a01', 'co-admin@test.ma'),
  ('00000000-0000-0000-0000-0000000c0a02', 'co-trainer@test.ma'),
  ('00000000-0000-0000-0000-0000000c0a03', 'co-part@test.ma'),
  ('00000000-0000-0000-0000-0000000c0a04', 'co-part2@test.ma'),
  ('00000000-0000-0000-0000-0000000c0a05', 'co-out@test.ma');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-0000000c0a01', 'admin');

-- A past session (held) and a session running now.
INSERT INTO public.cohort_programs (id, title, organizer, partner, created_by, attestation_pct)
VALUES ('00000000-0000-0000-0000-0000000c0b01', 'Psychothérapies intégratives', 'lsspm',
        'HB International Institute', '00000000-0000-0000-0000-0000000c0a01', 50);
INSERT INTO public.cohort_sessions (id, program_id, title, starts_at, ends_at, mode, meeting_url) VALUES
  ('00000000-0000-0000-0000-0000000c0c01', '00000000-0000-0000-0000-0000000c0b01', 'Schémas N2 — jour 1',
   now() - interval '7 days', now() - interval '7 days' + interval '7 hours', 'presentiel', NULL),
  ('00000000-0000-0000-0000-0000000c0c02', '00000000-0000-0000-0000-0000000c0b01', 'Schémas N2 — jour 2',
   now() - interval '1 hour', now() + interval '5 hours', 'hybride', 'https://meet.google.com/abc-defg-hij');
SELECT pg_temp.expect((SELECT count(*) = 2 FROM public.cohort_session_secrets
                        WHERE session_id IN ('00000000-0000-0000-0000-0000000c0c01', '00000000-0000-0000-0000-0000000c0c02')),
  'each session gets a check-in secret');

SET LOCAL ROLE authenticated;

-- The admin adds people; one has no account yet.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a01');
SELECT pg_temp.expect(public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'CO-Trainer@test.ma', 'trainer') = 'added',
  'admin adds a trainer by email (case-insensitive)');
SELECT pg_temp.expect(public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'co-part@test.ma', 'participant') = 'added',
  'admin adds a participant');
SELECT pg_temp.expect(public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'co-part2@test.ma', 'participant') = 'added',
  'admin adds a second participant');
SELECT pg_temp.expect(public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'new.person@test.ma', 'participant') = 'invited',
  'someone without an account is invited');

-- An outsider sees nothing and cannot add people.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a05');
SELECT pg_temp.expect(NOT EXISTS (SELECT 1 FROM public.cohort_programs), 'outsider sees no programme');
SELECT pg_temp.expect(NOT EXISTS (SELECT 1 FROM public.cohort_sessions), 'outsider sees no session or link');
SELECT pg_temp.raises($$SELECT public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'co-out@test.ma', 'trainer')$$,
  'outsider cannot add themselves as trainer');
SELECT pg_temp.raises($$SELECT * FROM public.cohort_roster('00000000-0000-0000-0000-0000000c0b01')$$,
  'outsider cannot read the participant list');

-- The participant sees the programme, sessions and link, not the list or the code.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a03');
SELECT pg_temp.expect((SELECT count(*) = 2 FROM public.cohort_sessions), 'participant sees the sessions');
SELECT pg_temp.expect((SELECT meeting_url FROM public.cohort_sessions WHERE id = '00000000-0000-0000-0000-0000000c0c02')
                        = 'https://meet.google.com/abc-defg-hij', 'participant sees the Meet link');
SELECT pg_temp.expect((SELECT role FROM public.cohort_my_programs()) = 'participant', 'my programmes shows my role');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM public.cohort_members), 'participant sees only their own membership');
SELECT pg_temp.raises($$SELECT * FROM public.cohort_roster('00000000-0000-0000-0000-0000000c0b01')$$,
  'participant cannot read the participant list');
SELECT pg_temp.raises($$SELECT * FROM public.cohort_checkin_code('00000000-0000-0000-0000-0000000c0c02')$$,
  'participant cannot read the check-in code');
SELECT pg_temp.raises($$SELECT * FROM public.cohort_session_secrets$$, 'session secrets are unreadable');
SELECT pg_temp.raises($$INSERT INTO public.cohort_attendance (session_id, user_id, method)
                        VALUES ('00000000-0000-0000-0000-0000000c0c02', '00000000-0000-0000-0000-0000000c0a03', 'qr')$$,
  'participant cannot write attendance directly');
SELECT pg_temp.raises($$SELECT public.cohort_check_in('00000000-0000-0000-0000-0000000c0c02', 'ZZZZZZ')$$,
  'a wrong code is refused');
SELECT pg_temp.raises($$SELECT public.cohort_check_in('00000000-0000-0000-0000-0000000c0c01', 'ZZZZZZ')$$,
  'check-in is closed for a past session');

-- The trainer: list, code, notes, materials; not session editing.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a02');
SELECT pg_temp.expect((SELECT count(*) = 4 FROM public.cohort_roster('00000000-0000-0000-0000-0000000c0b01')),
  'trainer sees members and the waiting invite');
CREATE TEMP TABLE code_now AS SELECT code FROM public.cohort_checkin_code('00000000-0000-0000-0000-0000000c0c02');
SELECT pg_temp.expect((SELECT length(code) = 6 FROM code_now), 'trainer gets the current check-in code');
SELECT pg_temp.expect(public.cohort_post_note('00000000-0000-0000-0000-0000000c0b01', 'Apportez vos cas cliniques.') IS NOT NULL,
  'trainer posts a note');
INSERT INTO public.cohort_materials (program_id, title, url, created_by)
VALUES ('00000000-0000-0000-0000-0000000c0b01', 'Questionnaire YSQ', 'https://example.org/ysq.pdf',
        '00000000-0000-0000-0000-0000000c0a02');
SELECT pg_temp.expect(true, 'trainer adds a material');
SELECT public.cohort_mark_attendance('00000000-0000-0000-0000-0000000c0c01', '00000000-0000-0000-0000-0000000c0a03', true);
SELECT pg_temp.expect(true, 'trainer marks a participant present by hand');
SELECT pg_temp.raises($$SELECT public.cohort_mark_attendance('00000000-0000-0000-0000-0000000c0c01', '00000000-0000-0000-0000-0000000c0a02', true)$$,
  'only participants are marked');
SELECT pg_temp.raises($$SELECT public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'co-out@test.ma', 'participant')$$,
  'a trainer cannot add people');
UPDATE public.cohort_sessions SET title = 'changed' WHERE id = '00000000-0000-0000-0000-0000000c0c02';
SELECT pg_temp.expect((SELECT title FROM public.cohort_sessions WHERE id = '00000000-0000-0000-0000-0000000c0c02') <> 'changed',
  'a trainer cannot edit sessions');

-- The participant scans the code.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a03');
SELECT pg_temp.expect(public.cohort_check_in('00000000-0000-0000-0000-0000000c0c02', lower((SELECT code FROM code_now))) = 'ok',
  'participant checks in with the current code');
SELECT pg_temp.expect(public.cohort_check_in('00000000-0000-0000-0000-0000000c0c02', (SELECT code FROM code_now)) = 'already',
  'a second scan changes nothing');
SELECT pg_temp.expect((SELECT attended = 2 AND held = 2 AND pct = 100 AND attestation
                         FROM public.cohort_attendance_summary('00000000-0000-0000-0000-0000000c0b01')),
  'participant sees their own attendance (2/2, attestation reached)');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM public.cohort_attendance_summary('00000000-0000-0000-0000-0000000c0b01')),
  'and only their own line');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM public.cohort_notes), 'participant reads the note');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM public.cohort_materials), 'participant sees the material');
SELECT pg_temp.raises($$INSERT INTO public.cohort_materials (program_id, title, url, created_by)
                        VALUES ('00000000-0000-0000-0000-0000000c0b01', 'x', 'https://x.org',
                                '00000000-0000-0000-0000-0000000c0a03')$$,
  'participant cannot add materials');

-- Trainer view of the summary: the absent participant is below the threshold.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a02');
SELECT pg_temp.expect((SELECT NOT attestation AND attended = 0
                         FROM public.cohort_attendance_summary('00000000-0000-0000-0000-0000000c0b01')
                        WHERE email = 'co-part2@test.ma'),
  'trainer sees who is below the attestation threshold');

-- Trainer dashboard overview (20261209200000_cohort_trainer_dashboard.sql).
SELECT pg_temp.expect((SELECT role = 'trainer' AND participants = 2 AND pending_invites = 1 AND held = 2
                              AND upcoming = 0 AND avg_pct = 50 AND below = 1 AND materials = 1
                              AND next_session_id = '00000000-0000-0000-0000-0000000c0c02'
                         FROM public.cohort_staff_overview()),
  'trainer overview: counts, average, below threshold, current session next');
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a03');
SELECT pg_temp.expect((SELECT count(*) = 0 FROM public.cohort_staff_overview()),
  'participants get no staff overview');
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000c0a01');
SELECT pg_temp.expect((SELECT role = 'manager' FROM public.cohort_staff_overview()),
  'admin without membership sees the programme as manager');
SELECT pg_temp.expect(public.cohort_add_member('00000000-0000-0000-0000-0000000c0b01', 'co-out@test.ma', 'trainer', false) = 'added',
  'adding with _notify = false (the edge function sends its own email)');

RESET ROLE;
SELECT pg_temp.expect((SELECT action_url = '/learn/formateur' FROM public.notifications
                        WHERE user_id = '00000000-0000-0000-0000-0000000c0a05' AND type = 'training'),
  'a trainer''s notification points to the trainer dashboard');
SELECT pg_temp.expect((SELECT count(*) = 2 FROM public.notifications
                        WHERE type = 'training' AND user_id = '00000000-0000-0000-0000-0000000c0a03'),
  'participant was notified of enrolment and the note');

-- The invited person signs up and is in the programme.
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-0000-0000-0000000c0a06', 'New.Person@test.ma');
SELECT pg_temp.expect(public.cohort_role('00000000-0000-0000-0000-0000000c0b01', '00000000-0000-0000-0000-0000000c0a06') = 'participant'
  AND NOT EXISTS (SELECT 1 FROM public.cohort_invites WHERE email = 'new.person@test.ma'),
  'an invite becomes a membership at sign-up');

ROLLBACK;
