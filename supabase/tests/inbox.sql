-- Behaviour test for 20261204090000_inbox.sql: admins see the U.Psy queue,
-- League reviewers the League queue, nobody else anything; triage assigns
-- within a team only; done items leave the inbox; new applications alert
-- admins.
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
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text), pg_temp.as_user(uuid) TO authenticated, anon;

-- a1, a2: U.Psy admins · l: League reviewer · u: ordinary user
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000ab001', 'ib-admin1@inbox.test'),
  ('00000000-0000-0000-0000-0000000ab002', 'ib-admin2@inbox.test'),
  ('00000000-0000-0000-0000-0000000ab003', 'ib-league@inbox.test'),
  ('00000000-0000-0000-0000-0000000ab004', 'ib-user@inbox.test');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-0000000ab001', 'admin'),
  ('00000000-0000-0000-0000-0000000ab002', 'admin'),
  ('00000000-0000-0000-0000-0000000ab003', 'league');

-- Work arriving: two applications, one contact message, one League contribution.
INSERT INTO public.psychologist_applications (id, email, full_name, city, status)
VALUES ('00000000-0000-0000-0000-0000000ab101', 'cand@inbox.test', 'Candidate One', 'Rabat', 'pending'),
       ('00000000-0000-0000-0000-0000000ab102', 'old@inbox.test', 'Already Approved', 'Fès', 'approved');
INSERT INTO public.contact_submissions (id, name, email, message)
VALUES ('00000000-0000-0000-0000-0000000ab201', 'Visitor', 'v@inbox.test', 'Bonjour, une question.');
-- A message from the League's public page.
INSERT INTO public.contact_submissions (id, name, email, message, topic)
VALUES ('00000000-0000-0000-0000-0000000ab202', 'Confrère', 'c@inbox.test', 'Question pour la Ligue.', 'league');
INSERT INTO public.league_contributions (id, user_id, kind, title, happened_on, status)
VALUES ('00000000-0000-0000-0000-0000000ab301', '00000000-0000-0000-0000-0000000ab004',
        'event', 'Conférence au club', current_date, 'submitted');

SELECT pg_temp.expect(
  (SELECT count(*) FROM public.notifications
    WHERE user_id = '00000000-0000-0000-0000-0000000ab001'
      AND title = 'Nouvelle candidature psychologue' AND action_url = '/inbox') = 1,
  'a pending application alerts each admin once');
SELECT pg_temp.expect(
  (SELECT count(*) FROM public.notifications
    WHERE user_id = '00000000-0000-0000-0000-0000000ab002'
      AND title = 'Nouveau message de contact') = 1,
  'a contact message alerts admins');
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.notifications
    WHERE user_id = '00000000-0000-0000-0000-0000000ab003' AND action_url = '/inbox'
      AND title <> 'Nouveau message pour la Ligue'),
  'League reviewers get no U.Psy alerts');
SELECT pg_temp.expect(
  (SELECT count(*) FROM public.notifications
    WHERE user_id = '00000000-0000-0000-0000-0000000ab003'
      AND title = 'Nouveau message pour la Ligue') = 1
  AND NOT EXISTS (SELECT 1 FROM public.notifications
    WHERE user_id = '00000000-0000-0000-0000-0000000ab001'
      AND title = 'Nouveau message pour la Ligue'),
  'a message for the League alerts League staff, not U.Psy admins');

SET LOCAL ROLE authenticated;

-- Admin sees the U.Psy queue only.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ab001');
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab202'
                AND section = 'upsy'),
  'a message sent to the League stays out of the U.Psy queue');
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab101'
            AND kind = 'psy_application' AND section = 'upsy'),
  'admin sees the pending application');
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab102'),
  'approved applications are not in the inbox');
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.inbox_items() WHERE section = 'league'),
  'admin does not see League items');

-- Assign within the team; not to a League reviewer.
SELECT public.inbox_triage_set('psy_application', '00000000-0000-0000-0000-0000000ab101',
  '00000000-0000-0000-0000-0000000ab002', false, 'Appeler jeudi', NULL);
SELECT pg_temp.expect(
  (SELECT assignee FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab101')
    = '00000000-0000-0000-0000-0000000ab002'
  AND (SELECT note FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab101')
    = 'Appeler jeudi',
  'admin assigns an item to a teammate with a note');
SELECT pg_temp.raises($$SELECT public.inbox_triage_set('psy_application',
  '00000000-0000-0000-0000-0000000ab101', '00000000-0000-0000-0000-0000000ab003')$$,
  'cannot assign a U.Psy item to a League reviewer');
SELECT pg_temp.raises($$SELECT public.inbox_triage_set('league_contribution',
  '00000000-0000-0000-0000-0000000ab301', NULL, false, NULL, true)$$,
  'admin cannot triage League items');
SELECT pg_temp.expect(
  (SELECT count(*) FROM public.inbox_team()) = 2
  AND NOT EXISTS (SELECT 1 FROM public.inbox_team() WHERE user_id = '00000000-0000-0000-0000-0000000ab003'),
  'admin team lists the two admins only');

-- Done = gone; undo brings it back.
SELECT public.inbox_triage_set('contact_message', '00000000-0000-0000-0000-0000000ab201',
  NULL, false, NULL, true);
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab201'),
  'a message marked done leaves the inbox');
SELECT public.inbox_triage_set('contact_message', '00000000-0000-0000-0000-0000000ab201',
  NULL, false, NULL, false);
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab201'),
  'undo returns it');
SELECT pg_temp.expect(
  (SELECT assignee FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab101')
    = '00000000-0000-0000-0000-0000000ab002',
  'triage without an assignee keeps the existing one');

-- League reviewer sees the League queue only.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ab003');
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab301'
            AND section = 'league'),
  'League reviewer sees the submitted contribution');
SELECT pg_temp.expect(
  NOT EXISTS (SELECT 1 FROM public.inbox_items() WHERE section = 'upsy'),
  'League reviewer does not see U.Psy items');
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.inbox_items() WHERE item_id = '00000000-0000-0000-0000-0000000ab202'
            AND kind = 'league_contact' AND contact = 'c@inbox.test'),
  'a message sent to the League reaches League reviewers');
SELECT pg_temp.raises($$SELECT public.inbox_triage_set('psy_application',
  '00000000-0000-0000-0000-0000000ab101', NULL, true)$$,
  'League reviewer cannot triage U.Psy items');

-- Ordinary user: nothing.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000ab004');
SELECT pg_temp.raises($$SELECT * FROM public.inbox_items()$$, 'ordinary user cannot open the inbox');
SELECT pg_temp.raises($$SELECT * FROM public.inbox_triage$$, 'triage table is not readable directly');

RESET ROLE;
ROLLBACK;
