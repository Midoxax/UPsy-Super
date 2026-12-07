-- Campaign desk: one place for the U.Psy and League (LSSPM) teams to run the
-- membership and recruitment campaign.
--
--   campaign_tickets   the work: one ticket per task, with status, owner,
--                      channel and due date
--   campaign_messages  the team chat, general or under a ticket; the AI
--                      assistant writes here too (author_id null)
--   campaign_actions   what the assistant proposes to do (email a segment,
--                      post on a network). Nothing goes out until a staff
--                      member approves; the campaign-desk function then
--                      sends it and records the result
--   campaign_assets    carousels and reels made in the studio; files in the
--                      public campaign-assets bucket (networks fetch images
--                      by URL)
--
-- Staff = U.Psy admins and League reviewers. Email segments only reach
-- people who consented or who have an account on the platform, and every
-- email goes through the marketing pipeline (suppression list,
-- unsubscribe link).

CREATE OR REPLACE FUNCTION public.campaign_staff(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _uid IS NOT NULL AND (public.has_role(_uid, 'admin') OR public.has_role(_uid, 'league'));
$$;
REVOKE ALL ON FUNCTION public.campaign_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.campaign_staff(uuid) TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.campaign_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  body text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'doing', 'review', 'done')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
  channel text NOT NULL DEFAULT 'other'
    CHECK (channel IN ('email', 'instagram', 'facebook', 'linkedin', 'whatsapp', 'event', 'press', 'other')),
  team text NOT NULL DEFAULT 'upsy' CHECK (team IN ('upsy', 'league')),
  assignee_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  due_on date,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaign_tickets_status_idx ON public.campaign_tickets (status, due_on);

CREATE TABLE IF NOT EXISTS public.campaign_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid REFERENCES public.campaign_tickets(id) ON DELETE CASCADE,
  -- null = the AI assistant
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  -- a message to the assistant is answered by it; a team message is not
  to_assistant boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 8000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaign_messages_ticket_idx ON public.campaign_messages (ticket_id, created_at);
CREATE INDEX IF NOT EXISTS campaign_messages_created_idx ON public.campaign_messages (created_at);

CREATE TABLE IF NOT EXISTS public.campaign_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('carousel', 'reel')),
  title text NOT NULL,
  lang text NOT NULL DEFAULT 'fr' CHECK (lang IN ('fr', 'ar', 'en')),
  template text NOT NULL,
  spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- paths in the campaign-assets bucket, in slide order
  files text[] NOT NULL DEFAULT '{}',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campaign_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid REFERENCES public.campaign_tickets(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('email_segment', 'social_post')),
  title text NOT NULL,
  -- email_segment: {segment, subject:{fr,ar,en}, body:{fr,ar,en}, cta_label, cta_url}
  -- social_post:   {network, caption, link, asset_id}
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'approved', 'running', 'done', 'rejected', 'failed')),
  proposed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_at timestamptz,
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS campaign_actions_status_idx ON public.campaign_actions (status, created_at);

DROP TRIGGER IF EXISTS campaign_tickets_updated_at ON public.campaign_tickets;
CREATE TRIGGER campaign_tickets_updated_at BEFORE UPDATE ON public.campaign_tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS campaign_actions_updated_at ON public.campaign_actions;
CREATE TRIGGER campaign_actions_updated_at BEFORE UPDATE ON public.campaign_actions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.campaign_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.campaign_tickets, public.campaign_messages, public.campaign_assets,
  public.campaign_actions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_tickets TO authenticated;
GRANT SELECT, INSERT ON public.campaign_messages TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.campaign_assets TO authenticated;
GRANT SELECT ON public.campaign_actions TO authenticated;
GRANT ALL ON public.campaign_tickets, public.campaign_messages, public.campaign_assets,
  public.campaign_actions TO service_role;

DROP POLICY IF EXISTS "Staff manage campaign tickets" ON public.campaign_tickets;
CREATE POLICY "Staff manage campaign tickets" ON public.campaign_tickets FOR ALL TO authenticated
  USING ((SELECT public.campaign_staff((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.campaign_staff((SELECT auth.uid()))));

DROP POLICY IF EXISTS "Staff read campaign messages" ON public.campaign_messages;
CREATE POLICY "Staff read campaign messages" ON public.campaign_messages FOR SELECT TO authenticated
  USING ((SELECT public.campaign_staff((SELECT auth.uid()))));
DROP POLICY IF EXISTS "Staff post as themselves" ON public.campaign_messages;
CREATE POLICY "Staff post as themselves" ON public.campaign_messages FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.campaign_staff((SELECT auth.uid()))) AND author_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Staff manage campaign assets" ON public.campaign_assets;
CREATE POLICY "Staff manage campaign assets" ON public.campaign_assets FOR ALL TO authenticated
  USING ((SELECT public.campaign_staff((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.campaign_staff((SELECT auth.uid()))) AND created_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Staff read campaign actions" ON public.campaign_actions;
CREATE POLICY "Staff read campaign actions" ON public.campaign_actions FOR SELECT TO authenticated
  USING ((SELECT public.campaign_staff((SELECT auth.uid()))));

-- Approve or reject a proposal. Approved actions are then sent by the
-- campaign-desk function (called by the page right after approval).
CREATE OR REPLACE FUNCTION public.campaign_decide_action(_id uuid, _approve boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _status text;
BEGIN
  IF NOT public.campaign_staff(auth.uid()) THEN RAISE EXCEPTION 'not allowed'; END IF;
  UPDATE public.campaign_actions
  SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
      decided_by = auth.uid(), decided_at = now()
  WHERE id = _id AND status = 'proposed'
  RETURNING status INTO _status;
  IF _status IS NULL THEN RAISE EXCEPTION 'already decided'; END IF;
  RETURN _status;
END $$;
REVOKE ALL ON FUNCTION public.campaign_decide_action(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.campaign_decide_action(uuid, boolean) TO authenticated;

-- Who an email segment reaches. Service role only (the function sends);
-- staff see sizes through campaign_funnel.
--   leads_lsspm / leads_specialist  campaign page leads with marketing
--                                   consent who have not applied
--   newsletter                      confirmed newsletter subscribers
--   applicants_pending              applications not decided yet
--   psychologists_not_members       psychologist accounts with no active
--                                   League membership
--   members_pending                 League memberships awaiting payment
CREATE OR REPLACE FUNCTION public.campaign_segment(_segment text)
RETURNS TABLE (email text, full_name text, lang text, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT ON (lower(s.email)) lower(s.email), s.full_name,
         CASE WHEN s.lang IN ('fr', 'ar', 'en') THEN s.lang ELSE 'fr' END, s.user_id
  FROM (
    SELECT g.email, g.full_name, g.locale AS lang, g.converted_user_id AS user_id
    FROM public.growth_leads g
    WHERE _segment IN ('leads_lsspm', 'leads_specialist') AND g.consent_marketing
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
  ) s
  WHERE s.email LIKE '%@%' AND public.nurture_mailable(lower(s.email))
  ORDER BY lower(s.email);
$$;
REVOKE ALL ON FUNCTION public.campaign_segment(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.campaign_segment(text) TO service_role;

-- The campaign in numbers, for the desk and the assistant.
CREATE OR REPLACE FUNCTION public.campaign_funnel()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _r jsonb;
BEGIN
  IF NOT (public.campaign_staff(auth.uid()) OR coalesce(auth.role(), '') = 'service_role') THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT jsonb_build_object(
    'leads_lsspm', (SELECT count(*) FROM public.growth_leads WHERE source = 'campaign_lsspm'),
    'leads_specialist', (SELECT count(*) FROM public.growth_leads WHERE source = 'campaign_specialist_recruitment'),
    'leads_7d', (SELECT count(*) FROM public.growth_leads
                 WHERE source IN ('campaign_lsspm', 'campaign_specialist_recruitment')
                   AND created_at > now() - interval '7 days'),
    'applications_pending', (SELECT count(*) FROM public.psychologist_applications WHERE status = 'pending'),
    'applications_approved', (SELECT count(*) FROM public.psychologist_applications WHERE status = 'approved'),
    'applications_7d', (SELECT count(*) FROM public.psychologist_applications WHERE created_at > now() - interval '7 days'),
    'psychologists', (SELECT count(*) FROM public.user_roles WHERE role = 'psychologist'),
    'published', (SELECT count(*) FROM public.psychologist_profiles WHERE is_published),
    'members_active', (SELECT count(*) FROM public.league_memberships WHERE status = 'active'),
    'members_pending', (SELECT count(*) FROM public.league_memberships WHERE status = 'pending'),
    'payments_to_verify', (SELECT count(*) FROM public.league_payments WHERE status = 'submitted'),
    'newsletter', (SELECT count(*) FROM public.newsletter_subscribers WHERE status = 'subscribed'),
    'tickets_open', (SELECT count(*) FROM public.campaign_tickets WHERE status <> 'done'),
    'tickets_overdue', (SELECT count(*) FROM public.campaign_tickets
                        WHERE status <> 'done' AND due_on < current_date),
    'actions_waiting', (SELECT count(*) FROM public.campaign_actions WHERE status = 'proposed'),
    'segments', (SELECT jsonb_object_agg(s, (SELECT count(*) FROM public.campaign_segment(s)))
                 FROM unnest(ARRAY['leads_lsspm', 'leads_specialist', 'newsletter', 'applicants_pending',
                                   'psychologists_not_members', 'members_pending']) s)
  ) INTO _r;
  RETURN _r;
END $$;
REVOKE ALL ON FUNCTION public.campaign_funnel() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.campaign_funnel() TO authenticated, service_role;

-- Studio files: public read (Instagram and Facebook fetch images by URL),
-- staff write.
INSERT INTO storage.buckets (id, name, public) VALUES ('campaign-assets', 'campaign-assets', true)
ON CONFLICT (id) DO UPDATE SET public = true;
DROP POLICY IF EXISTS "Staff upload campaign assets" ON storage.objects;
CREATE POLICY "Staff upload campaign assets" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'campaign-assets' AND public.campaign_staff(auth.uid()));
DROP POLICY IF EXISTS "Staff delete campaign assets" ON storage.objects;
CREATE POLICY "Staff delete campaign assets" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'campaign-assets' AND public.campaign_staff(auth.uid()));

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.campaign_messages;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.campaign_actions;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END $$;
