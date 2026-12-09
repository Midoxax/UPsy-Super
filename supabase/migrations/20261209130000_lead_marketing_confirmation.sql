-- Marketing consent from a lead form is confirmed by a click (Law 09-08:
-- consent that can be shown). The first nurture email is the one the person
-- asked for and carries a confirm button; later steps and campaign emails
-- go only to leads who clicked. Unconfirmed sequences stop after 14 days.

ALTER TABLE public.growth_leads
  ADD COLUMN IF NOT EXISTS confirm_token text NOT NULL
    DEFAULT replace(gen_random_uuid()::text, '-', ''),
  ADD COLUMN IF NOT EXISTS marketing_confirmed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS growth_leads_confirm_token_key
  ON public.growth_leads (confirm_token);

-- Leads from before this change: consent given on the form, already
-- receiving emails with an unsubscribe link. Kept, with the reason recorded.
UPDATE public.growth_leads
   SET marketing_confirmed_at = created_at
 WHERE consent_marketing IS TRUE AND marketing_confirmed_at IS NULL;

COMMENT ON COLUMN public.growth_leads.marketing_confirmed_at IS
  'Click on the confirm link. Leads created before 2026-12-09 carry their created_at (consent given on the form, before confirmation existed).';

-- One confirm link for newsletter and lead tokens (same /newsletter/confirm page).
CREATE OR REPLACE FUNCTION public.newsletter_confirm(p_token text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n int; _m int;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN RETURN false; END IF;
  UPDATE public.newsletter_subscribers
  SET status = 'subscribed', confirmed_at = now(),
      consent_evidence = consent_evidence || jsonb_build_object('confirmed_at', now())
  WHERE confirm_token = p_token AND status <> 'unsubscribed';
  GET DIAGNOSTICS _n = ROW_COUNT;
  UPDATE public.growth_leads
  SET marketing_confirmed_at = coalesce(marketing_confirmed_at, now())
  WHERE confirm_token = p_token AND consent_marketing IS TRUE;
  GET DIAGNOSTICS _m = ROW_COUNT;
  RETURN _n + _m > 0;
END $$;
REVOKE ALL ON FUNCTION public.newsletter_confirm(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.newsletter_confirm(text) TO anon, authenticated, service_role;

-- The sender gets the lead's confirm token while it is unconfirmed, and
-- lead sequences past step 0 wait for the click.
DROP FUNCTION IF EXISTS public.nurture_due(integer);
CREATE FUNCTION public.nurture_due(p_limit integer DEFAULT 50)
RETURNS TABLE (
  id uuid, sequence text, email text, full_name text, lang text,
  step integer, attempts integer, sent_count integer, flags jsonb,
  confirm_token text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT e.id, e.sequence, e.email, e.full_name, e.lang, e.step, e.attempts, e.sent_count,
    jsonb_build_object(
      'applied',
        EXISTS (SELECT 1 FROM public.psychologist_applications a
                 WHERE lower(a.email) = e.email AND a.submitted_at IS NOT NULL)
        OR EXISTS (SELECT 1 FROM public.psychologist_profiles pp
                     JOIN auth.users u ON u.id = pp.id
                    WHERE lower(u.email) = e.email),
      'booked',
        EXISTS (SELECT 1 FROM public.bookings b
                 WHERE lower(b.patient_email) = e.email
                   AND b.status IS DISTINCT FROM 'cancelled')
        OR EXISTS (SELECT 1 FROM public.bookings b
                     JOIN auth.users u ON u.id = b.patient_id
                    WHERE lower(u.email) = e.email
                      AND b.status IS DISTINCT FROM 'cancelled'),
      'photo', p.photo_url IS NOT NULL,
      'bio', length(coalesce(p.bio, '')) >= 200,
      'rate', p.hourly_rate_mad IS NOT NULL,
      'slots', EXISTS (SELECT 1 FROM public.availability_slots s
                        WHERE s.psychologist_id = e.user_id
                          AND s.is_available AND coalesce(s.is_active, true)),
      'published', coalesce(p.is_published, false)
    ),
    CASE WHEN g.marketing_confirmed_at IS NULL THEN g.confirm_token END
  FROM public.nurture_enrolments e
  LEFT JOIN public.psychologist_profiles p ON p.id = e.user_id
  LEFT JOIN public.growth_leads g ON g.id = e.lead_id
  WHERE e.status = 'active' AND e.next_at <= now()
    AND (e.lead_id IS NULL OR e.step = 0 OR g.marketing_confirmed_at IS NOT NULL)
  ORDER BY e.next_at
  LIMIT least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
REVOKE ALL ON FUNCTION public.nurture_due(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nurture_due(integer) TO service_role;

-- Called by the sender each run: lead sequences not confirmed 14 days
-- after the first email stop.
CREATE OR REPLACE FUNCTION public.nurture_expire_unconfirmed()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE _n int;
BEGIN
  UPDATE public.nurture_enrolments e
     SET status = 'stopped', last_error = 'not confirmed'
    FROM public.growth_leads g
   WHERE g.id = e.lead_id AND e.status = 'active' AND e.step >= 1
     AND g.marketing_confirmed_at IS NULL
     AND e.last_sent_at < now() - interval '14 days';
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END $$;
REVOKE ALL ON FUNCTION public.nurture_expire_unconfirmed() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nurture_expire_unconfirmed() TO service_role;

-- Campaign emails to leads: confirmed leads only. New segment members_active
-- (League members in good standing), for member announcements.
CREATE OR REPLACE FUNCTION public.campaign_segment(_segment text)
RETURNS TABLE(email text, full_name text, lang text, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT DISTINCT ON (lower(s.email)) lower(s.email), s.full_name,
         CASE WHEN s.lang IN ('fr', 'ar', 'en') THEN s.lang ELSE 'fr' END, s.user_id
  FROM (
    SELECT g.email, g.full_name, g.locale AS lang, g.converted_user_id AS user_id
    FROM public.growth_leads g
    WHERE _segment IN ('leads_lsspm', 'leads_specialist') AND g.consent_marketing
      AND g.marketing_confirmed_at IS NOT NULL
      AND g.source = CASE _segment WHEN 'leads_lsspm' THEN 'campaign_lsspm'
                                   ELSE 'campaign_specialist_recruitment' END
      AND NOT EXISTS (SELECT 1 FROM public.psychologist_applications a WHERE lower(a.email) = lower(g.email))
    UNION ALL
    SELECT n.email, NULL, n.locale, NULL FROM public.newsletter_subscribers n
    WHERE _segment = 'newsletter' AND n.status = 'subscribed'
    UNION ALL
    SELECT a.email, a.full_name, 'fr', NULL FROM public.psychologist_applications a
    WHERE _segment = 'applicants_pending' AND a.status = 'pending'
    UNION ALL
    SELECT u.email, p.full_name, 'fr', u.id
    FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE _segment = 'psychologists_not_members' AND r.role = 'psychologist'
      AND NOT public.is_league_member(u.id)
    UNION ALL
    SELECT u.email, p.full_name, 'fr', u.id
    FROM public.league_memberships m JOIN auth.users u ON u.id = m.user_id
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE _segment = 'members_pending' AND m.status = 'pending'
    UNION ALL
    SELECT u.email, p.full_name, 'fr', u.id
    FROM public.league_memberships m JOIN auth.users u ON u.id = m.user_id
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE _segment = 'members_active' AND public.is_league_member(u.id)
  ) s
  WHERE s.email LIKE '%@%' AND public.nurture_mailable(lower(s.email))
  ORDER BY lower(s.email);
$$;
