-- One inbox for everything that waits on a person.
--
-- Applications, payments to verify, messages and League files used to sit in
-- a dozen screens; nothing told the founder that a psychologist had applied.
-- inbox_items() gathers every waiting item for the caller:
--   * U.Psy admins see the U.Psy queue (applications, payments, messages,
--     support, privacy requests, recruitment files);
--   * League reviewers see the League queue (memberships, dues, legalized
--     commitments, contributions, passport entries).
-- The two never mix: an account cannot hold both roles
-- (20261028091000_league_separate_from_admin).
--
-- inbox_triage adds what the source tables lack: who owns an item, a short
-- note, and "done" for items with no status of their own (a contact message).
-- New applications and messages now alert admins by notification and email.

CREATE TABLE IF NOT EXISTS public.inbox_triage (
  kind text NOT NULL,
  item_id uuid NOT NULL,
  assignee uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  note text CHECK (note IS NULL OR length(note) <= 1000),
  done_at timestamptz,
  done_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, item_id)
);
ALTER TABLE public.inbox_triage ENABLE ROW LEVEL SECURITY;
-- No policies: read and written only through the functions below.
REVOKE ALL ON public.inbox_triage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.inbox_triage TO service_role;

-- A message sent from the League's public page is tagged 'league' and goes
-- to League reviewers instead.
ALTER TABLE public.contact_submissions
  ADD COLUMN IF NOT EXISTS topic text NOT NULL DEFAULT 'general'
  CHECK (topic IN ('general', 'league'));

-- Which queue a kind belongs to.
CREATE OR REPLACE FUNCTION public.inbox_section(_kind text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _kind IN ('league_membership', 'league_payment', 'league_commitment',
                   'league_contribution', 'passport_entry', 'league_exam_review',
                   'league_contact') THEN 'league'
    WHEN _kind IN ('psy_application', 'org_application', 'proposal_request',
                   'contact_message', 'support_ticket', 'data_request',
                   'payment_proof', 'webinar_payment', 'exam_payment', 'exam_review',
                   'publication_order', 'recruitment_file') THEN 'upsy'
    ELSE NULL END
$$;

CREATE OR REPLACE FUNCTION public.inbox_can(_uid uuid, _section text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE _section
    WHEN 'upsy' THEN public.has_role(_uid, 'admin'::app_role)
    WHEN 'league' THEN public.is_league_reviewer(_uid)
    ELSE false END
$$;
REVOKE ALL ON FUNCTION public.inbox_can(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.inbox_items()
RETURNS TABLE (
  kind text, item_id uuid, section text, title text, detail text, contact text,
  amount_mad numeric, created_at timestamptz, due_at timestamptz, link text,
  assignee uuid, assignee_name text, note text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _upsy boolean := public.inbox_can(_uid, 'upsy');
  _league boolean := public.inbox_can(_uid, 'league');
BEGIN
  IF NOT (_upsy OR _league) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  -- Columns: kind, id, title, detail, contact (an email to reply to),
  -- amount, arrived, due, where to act on it.
  RETURN QUERY
  WITH raw AS (
    -- U.Psy queue -------------------------------------------------------
    SELECT 'psy_application'::text k, a.id, a.full_name t,
      concat_ws(' · ', a.city, a.years_experience || ' ans d''expérience',
        CASE a.auto_check_status WHEN 'needs_manual_check' THEN 'vérification manuelle'
          WHEN 'failed' THEN 'contrôle automatique en échec' END) d,
      a.email ct, NULL::numeric amt, coalesce(a.submitted_at, a.created_at) at,
      NULL::timestamptz due, '/admin?tab=accreditation'::text lnk
    FROM public.psychologist_applications a
    WHERE _upsy AND a.status = 'pending'
    UNION ALL
    SELECT 'org_application', o.id, o.organization_name,
      concat_ws(' · ', o.contact_name, o.city, o.desired_seats || ' places'),
      o.contact_email, NULL, o.created_at, NULL, '/admin?tab=org-applications'
    FROM public.organization_applications o
    WHERE _upsy AND coalesce(o.status, 'pending') IN ('pending', 'submitted', 'new')
    UNION ALL
    SELECT 'proposal_request', p.id, p.organization_name,
      concat_ws(' · ', p.contact_name, p.service_interest, left(p.message, 200)),
      p.email, NULL, p.created_at, NULL, '/admin/crm'
    FROM public.proposal_requests p
    WHERE _upsy AND coalesce(p.status, 'new') IN ('new', 'pending')
    UNION ALL
    SELECT 'contact_message', c.id, c.name, left(c.message, 600), c.email, NULL,
      c.created_at, NULL, NULL
    FROM public.contact_submissions c
    WHERE _upsy AND c.topic <> 'league' AND c.created_at > now() - interval '120 days'
    UNION ALL
    -- Messages sent from the League's public page go to League reviewers.
    SELECT 'league_contact', c.id, c.name, left(c.message, 600), c.email, NULL,
      c.created_at, NULL, NULL
    FROM public.contact_submissions c
    WHERE _league AND c.topic = 'league' AND c.created_at > now() - interval '120 days'
    UNION ALL
    SELECT 'support_ticket', s.id, s.subject, concat_ws(' · ', s.category, s.priority),
      NULL, NULL, coalesce(s.last_message_at, s.created_at), NULL, '/admin?tab=support'
    FROM public.support_tickets s
    WHERE _upsy AND s.status IN ('open', 'pending_admin')
    UNION ALL
    SELECT 'data_request', r.id, coalesce(r.reference, r.request_type),
      concat_ws(' · ', r.request_type, r.channel), r.email, NULL, r.created_at, r.due_at,
      '/admin/audit'
    FROM public.data_subject_requests r
    WHERE _upsy AND r.status IN ('received', 'in_progress')
    UNION ALL
    SELECT 'payment_proof', pp.id, coalesce(pr0.full_name, 'Preuve de paiement'),
      concat_ws(' · ', 'Séance', pp.method, pp.reference), NULL, pp.amount_mad,
      pp.created_at, NULL, '/admin?tab=transactions'
    FROM public.payment_proofs pp
    LEFT JOIN public.profiles pr0 ON pr0.id = pp.patient_id
    WHERE _upsy AND pp.status = 'submitted'
    UNION ALL
    SELECT 'webinar_payment', lr.id, coalesce(pr1.full_name, 'Inscription webinaire'),
      concat_ws(' · ', lc.title, lr.payer_reference), NULL, lr.amount_mad,
      lr.registered_at, lc.starts_at, '/admin?tab=learning'
    FROM public.live_class_registrations lr
    JOIN public.live_classes lc ON lc.id = lr.class_id
    LEFT JOIN public.profiles pr1 ON pr1.id = lr.user_id
    WHERE _upsy AND lr.payment_status = 'submitted' AND lr.cancelled_at IS NULL
    UNION ALL
    SELECT 'exam_payment', er.id, coalesce(pr8.full_name, 'Inscription à un examen'),
      concat_ws(' · ', ex.title, er.payer_reference), NULL, er.amount_mad,
      er.registered_at, ew.opens_at, '/admin/exams'
    FROM public.exam_registrations er
    JOIN public.exams ex ON ex.id = er.exam_id
    JOIN public.exam_windows ew ON ew.id = er.window_id
    LEFT JOIN public.profiles pr8 ON pr8.id = er.user_id
    WHERE _upsy AND er.payment_status = 'submitted' AND er.cancelled_at IS NULL
    UNION ALL
    -- Papers with integrity signals, waiting for a human (League exams go
    -- to the League's reviewers).
    SELECT CASE WHEN ex2.organizer = 'lsspm' THEN 'league_exam_review' ELSE 'exam_review' END,
      ea.id, coalesce(pr9.full_name, 'Copie d''examen'),
      concat_ws(' · ', ex2.title, trim(to_char(ea.score_pct, 'FM990.##')) || ' %'), NULL, NULL,
      ea.submitted_at, NULL, '/admin/exams/room/' || er2.window_id
    FROM public.exam_attempts ea
    JOIN public.exams ex2 ON ex2.id = ea.exam_id
    JOIN public.exam_registrations er2 ON er2.id = ea.registration_id
    LEFT JOIN public.profiles pr9 ON pr9.id = ea.user_id
    WHERE ea.status = 'under_review'
      AND ((ex2.organizer = 'lsspm' AND _league) OR (ex2.organizer <> 'lsspm' AND _upsy))
    UNION ALL
    SELECT 'publication_order', po.id, coalesce(po.ship_name, 'Commande de publication'),
      concat_ws(' · ', po.quantity || ' × ' || po.format, po.ship_city, po.pay_reference), NULL,
      po.total_mad, po.created_at, NULL, '/admin?tab=publications'
    FROM public.publication_orders po
    WHERE _upsy AND po.status = 'payment_submitted'
    UNION ALL
    SELECT 'recruitment_file', ra.id, coalesce(pr2.full_name, 'Batterie de recrutement'),
      array_to_string(ra.niches, ', '), NULL, NULL, ra.completed_at, NULL,
      '/admin?tab=accreditation'
    FROM public.recruitment_assessments ra
    LEFT JOIN public.profiles pr2 ON pr2.id = ra.user_id
    WHERE _upsy AND ra.completed_at IS NOT NULL AND ra.committee_at IS NULL
    -- League queue ------------------------------------------------------
    UNION ALL
    SELECT 'league_membership', m.id, coalesce(pr3.full_name, 'Adhésion à la Ligue'),
      coalesce(m.category, 'Catégorie à confirmer'), NULL, NULL, m.created_at, NULL, '/league'
    FROM public.league_memberships m
    LEFT JOIN public.profiles pr3 ON pr3.id = m.user_id
    WHERE _league AND m.status = 'pending'
    UNION ALL
    SELECT 'league_payment', lp.id, coalesce(pr4.full_name, 'Paiement Ligue'),
      concat_ws(' · ', lp.nature, lp.method, lp.payer_reference), NULL, lp.amount_mad,
      lp.created_at, NULL, '/league'
    FROM public.league_payments lp
    LEFT JOIN public.profiles pr4 ON pr4.id = lp.user_id
    WHERE _league AND lp.status = 'submitted'
    UNION ALL
    SELECT 'league_commitment', lc2.id, coalesce(lc2.signer_name, pr5.full_name, 'Document légalisé'),
      lc2.doc || ' · ' || lc2.version, NULL, NULL, lc2.accepted_at, NULL, '/league'
    FROM public.league_commitments lc2
    LEFT JOIN public.profiles pr5 ON pr5.id = lc2.user_id
    WHERE _league AND lc2.status = 'legalized_submitted'
    UNION ALL
    SELECT 'league_contribution', ct.id, ct.title,
      concat_ws(' · ', pr6.full_name, ct.kind, to_char(ct.happened_on, 'DD/MM/YYYY')), NULL, NULL,
      ct.created_at, NULL, '/league'
    FROM public.league_contributions ct
    LEFT JOIN public.profiles pr6 ON pr6.id = ct.user_id
    WHERE _league AND ct.status = 'submitted'
    UNION ALL
    SELECT 'passport_entry', pe.id, pe.title,
      concat_ws(' · ', pr7.full_name, pe.kind, pe.organization), NULL, NULL, pe.created_at, NULL,
      '/league'
    FROM public.passport_entries pe
    LEFT JOIN public.profiles pr7 ON pr7.id = pe.user_id
    WHERE _league AND pe.status = 'submitted'
  )
  SELECT raw.k, raw.id, public.inbox_section(raw.k), raw.t, nullif(raw.d, ''), raw.ct,
    raw.amt, raw.at, raw.due, raw.lnk,
    tr.assignee, pr.full_name, tr.note
  FROM raw
  LEFT JOIN public.inbox_triage tr ON tr.kind = raw.k AND tr.item_id = raw.id
  LEFT JOIN public.profiles pr ON pr.id = tr.assignee
  WHERE tr.done_at IS NULL
  ORDER BY coalesce(raw.due, 'infinity'::timestamptz), raw.at ASC;
END $$;
REVOKE ALL ON FUNCTION public.inbox_items() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inbox_items() TO authenticated;

-- Assign, annotate, or mark done (archive) one item.
-- _assignee: NULL leaves it unchanged unless _clear_assignee.
CREATE OR REPLACE FUNCTION public.inbox_triage_set(
  _kind text, _item uuid, _assignee uuid DEFAULT NULL, _clear_assignee boolean DEFAULT false,
  _note text DEFAULT NULL, _done boolean DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _section text := public.inbox_section(_kind);
BEGIN
  IF _section IS NULL THEN RAISE EXCEPTION 'unknown kind'; END IF;
  IF NOT public.inbox_can(_uid, _section) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF _assignee IS NOT NULL AND NOT public.inbox_can(_assignee, _section) THEN
    RAISE EXCEPTION 'assignee is not on this team';
  END IF;
  INSERT INTO public.inbox_triage AS t (kind, item_id, assignee, note, done_at, done_by, updated_by)
  VALUES (_kind, _item, _assignee, nullif(trim(_note), ''),
    CASE WHEN _done THEN now() END, CASE WHEN _done THEN _uid END, _uid)
  ON CONFLICT (kind, item_id) DO UPDATE SET
    assignee = CASE WHEN _clear_assignee THEN NULL ELSE coalesce(_assignee, t.assignee) END,
    note = CASE WHEN _note IS NULL THEN t.note ELSE nullif(trim(_note), '') END,
    done_at = CASE WHEN _done IS NULL THEN t.done_at WHEN _done THEN now() ELSE NULL END,
    done_by = CASE WHEN _done IS NULL THEN t.done_by WHEN _done THEN _uid ELSE NULL END,
    updated_by = _uid,
    updated_at = now();
END $$;
REVOKE ALL ON FUNCTION public.inbox_triage_set(text, uuid, uuid, boolean, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inbox_triage_set(text, uuid, uuid, boolean, text, boolean) TO authenticated;

-- The caller's teammates, for the "assign to" menu.
CREATE OR REPLACE FUNCTION public.inbox_team()
RETURNS TABLE (user_id uuid, full_name text, section text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT r.user_id, coalesce(p.full_name, 'Membre de l''équipe'),
    CASE r.role WHEN 'admin'::app_role THEN 'upsy' ELSE 'league' END
  FROM public.user_roles r
  LEFT JOIN public.profiles p ON p.id = r.user_id
  WHERE (r.role = 'admin'::app_role AND public.inbox_can(auth.uid(), 'upsy'))
     OR (r.role = 'league'::app_role AND public.is_league_reviewer(r.user_id)
         AND public.inbox_can(auth.uid(), 'league'))
$$;
REVOKE ALL ON FUNCTION public.inbox_team() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.inbox_team() TO authenticated;

-- Alert admins when something new lands in the U.Psy queue. League items
-- already notify League reviewers through their own triggers.
CREATE OR REPLACE FUNCTION public.inbox_alert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _title text; _body text;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'psychologist_applications' THEN
      IF NEW.status IS DISTINCT FROM 'pending' THEN RETURN NEW; END IF;
      _title := 'Nouvelle candidature psychologue';
      _body := concat_ws(' · ', NEW.full_name, NEW.city);
    WHEN 'organization_applications' THEN
      _title := 'Nouvelle demande d''organisation';
      _body := concat_ws(' · ', NEW.organization_name, NEW.contact_name);
    WHEN 'proposal_requests' THEN
      _title := 'Nouvelle demande de proposition';
      _body := concat_ws(' · ', NEW.organization_name, NEW.contact_name);
    WHEN 'contact_submissions' THEN
      IF NEW.topic = 'league' THEN
        PERFORM public.notify_league_staff('Nouveau message pour la Ligue',
          concat_ws(' · ', NEW.name, left(NEW.message, 120)), '/inbox');
        RETURN NEW;
      END IF;
      _title := 'Nouveau message de contact';
      _body := concat_ws(' · ', NEW.name, left(NEW.message, 120));
    WHEN 'data_subject_requests' THEN
      _title := 'Nouvelle demande RGPD / loi 09-08';
      _body := NEW.request_type;
    ELSE RETURN NEW;
  END CASE;
  PERFORM public.notify_admins(_title, _body, '/inbox');
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- An alert must never block the submission itself.
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.inbox_alert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS inbox_alert ON public.psychologist_applications;
CREATE TRIGGER inbox_alert AFTER INSERT ON public.psychologist_applications
  FOR EACH ROW EXECUTE FUNCTION public.inbox_alert();
DROP TRIGGER IF EXISTS inbox_alert ON public.organization_applications;
CREATE TRIGGER inbox_alert AFTER INSERT ON public.organization_applications
  FOR EACH ROW EXECUTE FUNCTION public.inbox_alert();
DROP TRIGGER IF EXISTS inbox_alert ON public.proposal_requests;
CREATE TRIGGER inbox_alert AFTER INSERT ON public.proposal_requests
  FOR EACH ROW EXECUTE FUNCTION public.inbox_alert();
DROP TRIGGER IF EXISTS inbox_alert ON public.contact_submissions;
CREATE TRIGGER inbox_alert AFTER INSERT ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.inbox_alert();
DROP TRIGGER IF EXISTS inbox_alert ON public.data_subject_requests;
CREATE TRIGGER inbox_alert AFTER INSERT ON public.data_subject_requests
  FOR EACH ROW EXECUTE FUNCTION public.inbox_alert();

-- Contact messages carry no status: admins read them through the inbox.
CREATE INDEX IF NOT EXISTS contact_submissions_created_idx
  ON public.contact_submissions (created_at DESC);
