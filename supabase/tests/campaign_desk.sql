-- Behaviour test for 20261206120000_campaign_desk.sql: only U.Psy admins and
-- League reviewers use the desk; staff post as themselves; proposals are
-- decided once; segments keep to consenting or registered people; the
-- funnel counts.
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
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text), pg_temp.as_user(uuid) TO authenticated, anon;

-- a: admin · l: League reviewer · u: ordinary user · p: psychologist (no membership)
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000cd001', 'cd-admin@desk.ma'),
  ('00000000-0000-0000-0000-0000000cd002', 'cd-league@desk.ma'),
  ('00000000-0000-0000-0000-0000000cd003', 'cd-user@desk.ma'),
  ('00000000-0000-0000-0000-0000000cd004', 'cd-psy@desk.ma');
INSERT INTO public.user_roles (user_id, role) VALUES
  ('00000000-0000-0000-0000-0000000cd001', 'admin'),
  ('00000000-0000-0000-0000-0000000cd002', 'league'),
  ('00000000-0000-0000-0000-0000000cd004', 'psychologist');

-- Leads: one consenting League lead, one without consent, one who applied.
INSERT INTO public.growth_leads (email, full_name, source, locale, consent_marketing) VALUES
  ('yes@lead.ma', 'Yes Lead', 'campaign_lsspm', 'ar', true),
  ('no@lead.ma', 'No Consent', 'campaign_lsspm', 'fr', false),
  ('applied@lead.ma', 'Applied Lead', 'campaign_lsspm', 'fr', true),
  ('unconfirmed@lead.ma', 'Unconfirmed Lead', 'campaign_lsspm', 'fr', true);
-- Consent counts once the lead clicks the confirm link (same RPC as the newsletter).
SELECT pg_temp.expect(
  public.newsletter_confirm((SELECT confirm_token FROM public.growth_leads WHERE email = 'yes@lead.ma')),
  'a lead confirms marketing consent with their token');
SELECT pg_temp.expect(
  NOT public.newsletter_confirm('not-a-real-token-at-all'),
  'an unknown token confirms nothing');
INSERT INTO public.psychologist_applications (email, full_name, city, status)
VALUES ('applied@lead.ma', 'Applied Lead', 'Rabat', 'pending');

SELECT pg_temp.expect(
  (SELECT array_agg(email ORDER BY email) FROM public.campaign_segment('leads_lsspm')) = ARRAY['yes@lead.ma'],
  'League leads segment: confirmed consent and not applied only');
SELECT pg_temp.expect(
  (SELECT lang FROM public.campaign_segment('leads_lsspm')) = 'ar',
  'a lead keeps their language');
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.campaign_segment('applicants_pending') WHERE email = 'applied@lead.ma'),
  'pending applicants segment');
SELECT pg_temp.expect(
  EXISTS (SELECT 1 FROM public.campaign_segment('psychologists_not_members') WHERE email = 'cd-psy@desk.ma'),
  'psychologists without membership segment');

SET LOCAL ROLE authenticated;

-- An ordinary user sees and does nothing.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000cd003');
SELECT pg_temp.raises($$INSERT INTO public.campaign_tickets (title) VALUES ('nope')$$,
  'a non-staff user cannot open a ticket');
SELECT pg_temp.raises($$SELECT public.campaign_funnel()$$, 'a non-staff user cannot read the funnel');
SELECT pg_temp.raises($$SELECT * FROM public.campaign_segment('newsletter')$$,
  'clients cannot list a segment');

-- The League reviewer opens a ticket and writes in the chat.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000cd002');
INSERT INTO public.campaign_tickets (id, title, channel, team)
VALUES ('00000000-0000-0000-0000-0000000cd101', 'Relancer les adhésions', 'email', 'league');
INSERT INTO public.campaign_messages (ticket_id, author_id, body)
VALUES ('00000000-0000-0000-0000-0000000cd101', '00000000-0000-0000-0000-0000000cd002', 'Je m''en occupe.');
SELECT pg_temp.raises($$INSERT INTO public.campaign_messages (author_id, body)
  VALUES ('00000000-0000-0000-0000-0000000cd001', 'faux')$$,
  'staff cannot post as someone else');
SELECT pg_temp.raises($$INSERT INTO public.campaign_messages (author_id, body) VALUES (NULL, 'assistant?')$$,
  'staff cannot post as the assistant');
SELECT pg_temp.raises($$INSERT INTO public.campaign_actions (kind, title, payload)
  VALUES ('social_post', 'x', '{}')$$, 'proposals are only written by the assistant');

-- The funnel counts.
SELECT pg_temp.expect((public.campaign_funnel() ->> 'tickets_open')::int = 1, 'funnel counts open tickets');
SELECT pg_temp.expect((public.campaign_funnel() -> 'segments' ->> 'leads_lsspm')::int = 1,
  'funnel shows segment sizes');

-- The user still sees nothing.
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000cd003');
SELECT pg_temp.expect((SELECT count(*) FROM public.campaign_tickets) = 0
  AND (SELECT count(*) FROM public.campaign_messages) = 0, 'a non-staff user reads nothing');

-- A proposal is decided once.
RESET ROLE;
INSERT INTO public.campaign_actions (id, kind, title, payload)
VALUES ('00000000-0000-0000-0000-0000000cd201', 'email_segment', 'Relance',
        '{"segment":"members_pending"}');
SET LOCAL ROLE authenticated;
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000cd003');
SELECT pg_temp.raises($$SELECT public.campaign_decide_action('00000000-0000-0000-0000-0000000cd201', true)$$,
  'a non-staff user cannot approve');
SELECT pg_temp.as_user('00000000-0000-0000-0000-0000000cd001');
SELECT pg_temp.expect(public.campaign_decide_action('00000000-0000-0000-0000-0000000cd201', true) = 'approved',
  'an admin approves a proposal');
SELECT pg_temp.raises($$SELECT public.campaign_decide_action('00000000-0000-0000-0000-0000000cd201', false)$$,
  'a decided proposal cannot be decided again');
SELECT pg_temp.expect((SELECT decided_by FROM public.campaign_actions
                       WHERE id = '00000000-0000-0000-0000-0000000cd201') = '00000000-0000-0000-0000-0000000cd001',
  'the approver is recorded');

ROLLBACK;
