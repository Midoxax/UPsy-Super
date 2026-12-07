-- Behaviour test for 20261207090000_league_member_benefits.sql: League
-- members pay 15% less commission and rank higher; the two 0% offers apply;
-- a psychologist reads only their own rate.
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
GRANT EXECUTE ON FUNCTION pg_temp.expect(boolean, text), pg_temp.raises(text, text), pg_temp.as_user(uuid)
  TO authenticated, anon;

-- m: member · n: not a member · f: member in the free first-membership months
-- · r: recent profile (first 3 months on U.Psy). All otherwise identical.
INSERT INTO auth.users (id, email) SELECT ('00000000-0000-0000-0000-00000000b' || x || '01')::uuid, x || '@benefits.test'
  FROM unnest(ARRAY['a','b','c','d']) x;
INSERT INTO public.psychologist_profiles
  (id, full_name, slug, city, is_published, is_accredited, offers_online, created_at)
VALUES
  ('00000000-0000-0000-0000-00000000ba01', 'Benefit Member', 'benefit-m', 'Fès', true, true, true, now() - interval '1 year'),
  ('00000000-0000-0000-0000-00000000bb01', 'Benefit Other', 'benefit-n', 'Fès', true, true, true, now() - interval '1 year'),
  ('00000000-0000-0000-0000-00000000bc01', 'Benefit Free', 'benefit-f', 'Fès', true, true, true, now() - interval '1 year'),
  ('00000000-0000-0000-0000-00000000bd01', 'Benefit New', 'benefit-r', 'Fès', true, true, true, now() - interval '10 days');
INSERT INTO public.league_memberships (user_id, plan_id, status, member_number, starts_on, ends_on, commission_free_until)
SELECT u, (SELECT id FROM public.league_membership_plans LIMIT 1), 'active', n,
       current_date - 30, current_date + 300, f
FROM (VALUES ('00000000-0000-0000-0000-00000000ba01'::uuid, 'BEN-1', current_date - 1),
             ('00000000-0000-0000-0000-00000000bc01'::uuid, 'BEN-2', current_date + 30)) v(u, n, f);

-- Commission, as the booking function (service role) reads it.
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true);
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bb01') = 20,
  'a non-member pays the platform rate');
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000ba01') = 17,
  'a member pays 15% less (17%)');
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bc01') = 0,
  'free first-membership months: 0%');
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bd01') = 0,
  'first 3 months on U.Psy: 0%');
RESET ROLE;

-- Plan rates: Pro 12%, Elite 8%; the member 15% stacks on the plan.
INSERT INTO public.subscriptions (psychologist_id, plan_type, status) VALUES
  ('00000000-0000-0000-0000-00000000ba01', 'pro', 'active'),
  ('00000000-0000-0000-0000-00000000bb01', 'elite', 'active');
SET LOCAL ROLE service_role;
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bb01') = 8,
  'Elite pays 8%');
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000ba01') = 10.2,
  'a Pro member pays 12% less 15% (10.2%)');
RESET ROLE;
UPDATE public.subscriptions SET plan_type = 'premium' WHERE psychologist_id = '00000000-0000-0000-0000-00000000ba01';
UPDATE public.subscriptions SET plan_type = 'basic' WHERE psychologist_id = '00000000-0000-0000-0000-00000000bb01';
SET LOCAL ROLE service_role;
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000ba01') = 6.8,
  'an Elite (legacy premium) member pays 6.8%');
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bb01') = 12,
  'Pro (legacy basic) pays 12%');
RESET ROLE;
UPDATE public.subscriptions SET status = 'cancelled';
SET LOCAL ROLE service_role;
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bb01') = 20,
  'a cancelled plan falls back to the platform rate');
RESET ROLE;
DELETE FROM public.subscriptions WHERE psychologist_id IN
  ('00000000-0000-0000-0000-00000000ba01', '00000000-0000-0000-0000-00000000bb01');

-- An expired membership is no longer discounted.
UPDATE public.league_memberships SET ends_on = current_date - 1 WHERE member_number = 'BEN-1';
SET LOCAL ROLE service_role;
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000ba01') = 20,
  'an expired membership pays the platform rate');
RESET ROLE;
UPDATE public.league_memberships SET ends_on = current_date + 300 WHERE member_number = 'BEN-1';

-- A psychologist reads their own rate, not a colleague's.
SET LOCAL ROLE authenticated;
SELECT pg_temp.as_user('00000000-0000-0000-0000-00000000ba01');
SELECT pg_temp.expect(public.psychologist_commission_rate('00000000-0000-0000-0000-00000000ba01') = 17,
  'a psychologist reads their own rate');
SELECT pg_temp.raises($$SELECT public.psychologist_commission_rate('00000000-0000-0000-0000-00000000bb01')$$,
  'a psychologist cannot read another rate');
RESET ROLE;

-- Search: the member outranks the identical non-member.
SET LOCAL ROLE anon;
SELECT pg_temp.expect(
  (SELECT score FROM public.rank_psychologists(p_city => 'Fès') WHERE slug = 'benefit-m')
  - (SELECT score FROM public.rank_psychologists(p_city => 'Fès') WHERE slug = 'benefit-n') = 10,
  'members get +10 in the recommended score');
SELECT pg_temp.expect(
  (SELECT slug FROM public.rank_psychologists(p_city => 'Fès', p_query => 'Benefit') LIMIT 1)
  IN ('benefit-m', 'benefit-f'),
  'a member comes first among otherwise equal profiles');

ROLLBACK;
