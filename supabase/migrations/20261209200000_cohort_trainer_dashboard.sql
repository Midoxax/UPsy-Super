-- Trainer dashboard and access links for cohort trainings.
--
-- 1. cohort_add_member gains _notify (default true). The cohort-invite edge
--    function adds people with _notify = false because it sends its own
--    email carrying a sign-in link; the in-app notification stays.
-- 2. cohort_staff_overview(): one row per programme the caller manages or
--    trains in, with the figures the trainer dashboard shows.

DROP FUNCTION IF EXISTS public.cohort_add_member(uuid, text, text);
CREATE OR REPLACE FUNCTION public.cohort_add_member(
  _program uuid, _email text, _role text, _notify boolean DEFAULT true)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _me uuid := auth.uid();
  _addr text := lower(btrim(_email));
  _uid uuid;
  _title text;
BEGIN
  IF NOT public.cohort_can_manage(_program, _me) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF _role NOT IN ('coordinator', 'trainer', 'participant') THEN
    RAISE EXCEPTION 'unknown role' USING ERRCODE = '22023';
  END IF;
  IF _addr !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'invalid email' USING ERRCODE = '22023';
  END IF;
  SELECT title INTO _title FROM public.cohort_programs WHERE id = _program;
  SELECT id INTO _uid FROM auth.users WHERE lower(email) = _addr LIMIT 1;
  IF _uid IS NULL THEN
    INSERT INTO public.cohort_invites (program_id, email, role, added_by)
    VALUES (_program, _addr, _role, _me)
    ON CONFLICT (program_id, email) DO UPDATE SET role = EXCLUDED.role;
    RETURN 'invited';
  END IF;
  INSERT INTO public.cohort_members (program_id, user_id, role, added_by)
  VALUES (_program, _uid, _role, _me)
  ON CONFLICT (program_id, user_id) DO UPDATE SET role = EXCLUDED.role;
  PERFORM public.notify_user(_uid, 'training',
    CASE _role WHEN 'participant' THEN 'Inscription : ' ELSE 'Accès formateur : ' END || _title,
    'Votre espace de formation est ouvert : programme, liens, supports et présence.',
    CASE _role WHEN 'participant' THEN '/learn/programmes/' || _program ELSE '/learn/formateur' END,
    _notify);
  RETURN 'added';
END $$;
REVOKE ALL ON FUNCTION public.cohort_add_member(uuid, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cohort_add_member(uuid, text, text, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cohort_staff_overview()
RETURNS TABLE (
  id uuid, title text, title_ar text, organizer text, partner text, role text,
  attestation_pct integer, participants integer, pending_invites integer,
  held integer, upcoming integer, avg_pct integer, below integer,
  materials integer, next_session_id uuid, next_session_at timestamptz,
  next_session_title text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH progs AS (
    SELECT p.*, coalesce(m.role, 'manager') AS my_role
      FROM public.cohort_programs p
      LEFT JOIN public.cohort_members m ON m.program_id = p.id AND m.user_id = auth.uid()
     WHERE public.cohort_is_staff(p.id, auth.uid())),
  held AS (
    SELECT s.program_id, count(*)::integer AS n
      FROM public.cohort_sessions s JOIN progs ON progs.id = s.program_id
     WHERE s.starts_at <= now() GROUP BY s.program_id),
  per_person AS (
    SELECT m.program_id, m.user_id,
           count(s.id) AS attended
      FROM public.cohort_members m
      JOIN progs ON progs.id = m.program_id
      LEFT JOIN public.cohort_attendance a ON a.user_id = m.user_id
      LEFT JOIN public.cohort_sessions s
        ON s.id = a.session_id AND s.program_id = m.program_id AND s.starts_at <= now()
     WHERE m.role = 'participant'
     GROUP BY m.program_id, m.user_id)
  SELECT p.id, p.title, p.title_ar, p.organizer, p.partner, p.my_role, p.attestation_pct,
    (SELECT count(*)::integer FROM per_person x WHERE x.program_id = p.id),
    (SELECT count(*)::integer FROM public.cohort_invites i WHERE i.program_id = p.id),
    coalesce(h.n, 0),
    (SELECT count(*)::integer FROM public.cohort_sessions s
      WHERE s.program_id = p.id AND s.starts_at > now()),
    CASE WHEN coalesce(h.n, 0) = 0 THEN NULL ELSE
      (SELECT round(avg(100.0 * x.attended / h.n))::integer FROM per_person x WHERE x.program_id = p.id) END,
    CASE WHEN coalesce(h.n, 0) = 0 THEN 0 ELSE
      (SELECT count(*)::integer FROM per_person x
        WHERE x.program_id = p.id AND 100.0 * x.attended / h.n < p.attestation_pct) END,
    (SELECT count(*)::integer FROM public.cohort_materials mt WHERE mt.program_id = p.id),
    n.id, n.starts_at, n.title
  FROM progs p
  LEFT JOIN held h ON h.program_id = p.id
  LEFT JOIN LATERAL (
    SELECT s.id, s.starts_at, s.title FROM public.cohort_sessions s
     WHERE s.program_id = p.id AND s.ends_at >= now()
     ORDER BY s.starts_at LIMIT 1) n ON true
  ORDER BY n.starts_at NULLS LAST, p.created_at DESC;
$$;
REVOKE ALL ON FUNCTION public.cohort_staff_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cohort_staff_overview() TO authenticated, service_role;
