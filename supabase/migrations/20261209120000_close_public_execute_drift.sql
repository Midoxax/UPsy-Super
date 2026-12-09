-- Close EXECUTE that anonymous visitors still had on SECURITY DEFINER functions.
--
-- Postgres grants EXECUTE to PUBLIC when a function is created. Earlier
-- migrations ran `REVOKE ... FROM anon` on these functions, which leaves the
-- PUBLIC grant (and anon inherits it); a few also revoked PUBLIC but production
-- still showed it. The security advisor flagged all of them as callable by
-- `anon`. None is used by a logged-out page, and the only policy calling one
-- (live_class_recordings / has_all_access) is for authenticated users.
--
-- Signed-in users keep what the app calls; publish_event stays service-only,
-- as 20260801120000_platform_events intended.

DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'check_proposal_slot', 'generate_referral_code', 'get_ai_tier',
        'get_referral_credit_balance', 'get_session_credit_balance',
        'get_specialist_earnings_summary', 'get_specialist_plan',
        'has_all_access', 'has_athlete_plus', 'has_plan_feature',
        'inspect_provisioning_state', 'invite_org_member', 'log_app_event',
        'mark_all_notifications_read', 'org_pulse_aggregate', 'publish_event',
        'quest_increment', 'replace_availability_for_day', 'skill_unlock'
      )
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', f.sig);
    IF f.proname = 'publish_event' THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', f.sig);
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig);
    END IF;
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
  END LOOP;
END
$$;
