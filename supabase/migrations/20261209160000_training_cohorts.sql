-- Cohort trainings: a programme that runs over many dated sessions, in
-- person, online (an external link such as Google Meet) or both, with its own
-- people:
--   coordinator  sets up sessions and people (also: admins; League reviewers
--                for League programmes)
--   trainer      special access: participant list, attendance, materials,
--                notes to the group, the check-in QR
--   participant  schedule, join link, materials, notes, their own attendance
--
-- Attendance: in the room, the trainer shows a QR code that changes every
-- minute; participants scan it with their phone (the code can also be shown
-- on a shared screen online). Trainers can mark anyone by hand.
-- Session secrets live in their own table that no client can read.
-- (Community "cohort" spaces are forum rooms; unrelated.)

-- 1. Tables -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cohort_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(title) BETWEEN 3 AND 200),
  title_ar text CHECK (title_ar IS NULL OR length(title_ar) <= 200),
  organizer text NOT NULL DEFAULT 'upsy' CHECK (organizer IN ('upsy', 'lsspm')),
  -- Co-organiser shown on the page, e.g. "HB International Institute".
  partner text CHECK (partner IS NULL OR length(partner) <= 120),
  description text CHECK (description IS NULL OR length(description) <= 4000),
  location text CHECK (location IS NULL OR length(location) <= 300),
  meeting_url text CHECK (meeting_url IS NULL OR meeting_url ~ '^https://'),
  starts_on date,
  ends_on date,
  attestation_pct integer NOT NULL DEFAULT 75 CHECK (attestation_pct BETWEEN 10 AND 100),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on IS NULL OR starts_on IS NULL OR ends_on >= starts_on)
);

CREATE TABLE IF NOT EXISTS public.cohort_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.cohort_programs(id) ON DELETE CASCADE,
  module text CHECK (module IS NULL OR length(module) <= 160),
  title text NOT NULL CHECK (length(title) BETWEEN 2 AND 200),
  trainer_names text CHECK (trainer_names IS NULL OR length(trainer_names) <= 300),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  mode text NOT NULL DEFAULT 'presentiel' CHECK (mode IN ('presentiel', 'distanciel', 'hybride')),
  location text CHECK (location IS NULL OR length(location) <= 300),
  -- Overrides the programme's link for this session.
  meeting_url text CHECK (meeting_url IS NULL OR meeting_url ~ '^https://'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND ends_at <= starts_at + interval '14 hours')
);
CREATE INDEX IF NOT EXISTS cohort_sessions_program_idx ON public.cohort_sessions (program_id, starts_at);

CREATE TABLE IF NOT EXISTS public.cohort_session_secrets (
  session_id uuid PRIMARY KEY REFERENCES public.cohort_sessions(id) ON DELETE CASCADE,
  secret text NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '')
);

CREATE TABLE IF NOT EXISTS public.cohort_members (
  program_id uuid NOT NULL REFERENCES public.cohort_programs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('coordinator', 'trainer', 'participant')),
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, user_id)
);
CREATE INDEX IF NOT EXISTS cohort_members_user_idx ON public.cohort_members (user_id);
CREATE INDEX IF NOT EXISTS cohort_members_added_by_idx ON public.cohort_members (added_by);

-- People added by email before they have an account; attached at sign-up.
CREATE TABLE IF NOT EXISTS public.cohort_invites (
  program_id uuid NOT NULL REFERENCES public.cohort_programs(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(btrim(email)) AND email LIKE '%@%'),
  role text NOT NULL CHECK (role IN ('coordinator', 'trainer', 'participant')),
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, email)
);
CREATE INDEX IF NOT EXISTS cohort_invites_email_idx ON public.cohort_invites (email);
CREATE INDEX IF NOT EXISTS cohort_invites_added_by_idx ON public.cohort_invites (added_by);

CREATE TABLE IF NOT EXISTS public.cohort_attendance (
  session_id uuid NOT NULL REFERENCES public.cohort_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  method text NOT NULL CHECK (method IN ('qr', 'trainer')),
  marked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  marked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, user_id)
);
CREATE INDEX IF NOT EXISTS cohort_attendance_user_idx ON public.cohort_attendance (user_id);
CREATE INDEX IF NOT EXISTS cohort_attendance_marked_by_idx ON public.cohort_attendance (marked_by);

CREATE TABLE IF NOT EXISTS public.cohort_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.cohort_programs(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.cohort_sessions(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(title) BETWEEN 2 AND 200),
  -- A file in the cohort-materials bucket (<program>/<name>) or a link.
  file_path text,
  url text CHECK (url IS NULL OR url ~ '^https://'),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((file_path IS NULL) <> (url IS NULL)),
  CHECK (file_path IS NULL OR split_part(file_path, '/', 1) = program_id::text)
);
CREATE INDEX IF NOT EXISTS cohort_materials_program_idx ON public.cohort_materials (program_id, created_at DESC);
CREATE INDEX IF NOT EXISTS cohort_materials_session_idx ON public.cohort_materials (session_id);
CREATE INDEX IF NOT EXISTS cohort_materials_created_by_idx ON public.cohort_materials (created_by);

CREATE TABLE IF NOT EXISTS public.cohort_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.cohort_programs(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
  author uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cohort_notes_program_idx ON public.cohort_notes (program_id, created_at DESC);
CREATE INDEX IF NOT EXISTS cohort_notes_author_idx ON public.cohort_notes (author);
CREATE INDEX IF NOT EXISTS cohort_programs_created_by_idx ON public.cohort_programs (created_by);

DROP TRIGGER IF EXISTS cohort_programs_updated_at ON public.cohort_programs;
CREATE TRIGGER cohort_programs_updated_at BEFORE UPDATE ON public.cohort_programs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Every session gets its check-in secret.
CREATE OR REPLACE FUNCTION public.cohort_session_secret() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.cohort_session_secrets (session_id) VALUES (NEW.id)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cohort_session_secret ON public.cohort_sessions;
CREATE TRIGGER cohort_session_secret AFTER INSERT ON public.cohort_sessions
  FOR EACH ROW EXECUTE FUNCTION public.cohort_session_secret();

-- 2. Who is who -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cohort_role(_program uuid, _uid uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT role FROM public.cohort_members WHERE program_id = _program AND user_id = _uid;
$$;

-- Coordinators, admins, and League reviewers for League programmes.
CREATE OR REPLACE FUNCTION public.cohort_can_manage(_program uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT _uid IS NOT NULL AND (
    public.has_role(_uid, 'admin'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.cohort_members
                WHERE program_id = _program AND user_id = _uid AND role = 'coordinator')
    OR EXISTS (SELECT 1 FROM public.cohort_programs
                WHERE id = _program AND organizer = 'lsspm' AND public.is_league_reviewer(_uid)));
$$;

-- Managers and trainers.
CREATE OR REPLACE FUNCTION public.cohort_is_staff(_program uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.cohort_can_manage(_program, _uid)
      OR coalesce(public.cohort_role(_program, _uid) = 'trainer', false);
$$;

CREATE OR REPLACE FUNCTION public.cohort_can_see(_program uuid, _uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.cohort_role(_program, _uid) IS NOT NULL OR public.cohort_is_staff(_program, _uid);
$$;

REVOKE ALL ON FUNCTION public.cohort_role(uuid, uuid), public.cohort_can_manage(uuid, uuid),
  public.cohort_is_staff(uuid, uuid), public.cohort_can_see(uuid, uuid),
  public.cohort_session_secret() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cohort_role(uuid, uuid), public.cohort_can_manage(uuid, uuid),
  public.cohort_is_staff(uuid, uuid), public.cohort_can_see(uuid, uuid) TO authenticated, service_role;

-- 3. Row access -------------------------------------------------------------------
ALTER TABLE public.cohort_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_session_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_notes ENABLE ROW LEVEL SECURITY;
-- Explicit grants. Secrets and invites: server code only. Members,
-- attendance and notes: read here, written through the functions below.
REVOKE ALL ON public.cohort_programs, public.cohort_sessions, public.cohort_session_secrets,
  public.cohort_members, public.cohort_invites, public.cohort_attendance,
  public.cohort_materials, public.cohort_notes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cohort_programs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cohort_sessions TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.cohort_materials TO authenticated;
GRANT SELECT ON public.cohort_members TO authenticated;
GRANT SELECT ON public.cohort_attendance TO authenticated;
GRANT SELECT ON public.cohort_notes TO authenticated;
GRANT ALL ON public.cohort_programs TO service_role;
GRANT ALL ON public.cohort_sessions TO service_role;
GRANT ALL ON public.cohort_session_secrets TO service_role;
GRANT ALL ON public.cohort_members TO service_role;
GRANT ALL ON public.cohort_invites TO service_role;
GRANT ALL ON public.cohort_attendance TO service_role;
GRANT ALL ON public.cohort_materials TO service_role;
GRANT ALL ON public.cohort_notes TO service_role;

DROP POLICY IF EXISTS cohort_programs_read ON public.cohort_programs;
CREATE POLICY cohort_programs_read ON public.cohort_programs FOR SELECT TO authenticated
  USING (public.cohort_can_see(id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_programs_create ON public.cohort_programs;
CREATE POLICY cohort_programs_create ON public.cohort_programs FOR INSERT TO authenticated
  WITH CHECK (created_by = (select auth.uid()) AND (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    OR (organizer = 'lsspm' AND public.is_league_reviewer((select auth.uid())))));
DROP POLICY IF EXISTS cohort_programs_edit ON public.cohort_programs;
CREATE POLICY cohort_programs_edit ON public.cohort_programs FOR UPDATE TO authenticated
  USING (public.cohort_can_manage(id, (select auth.uid())))
  WITH CHECK (public.cohort_can_manage(id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_programs_delete ON public.cohort_programs;
CREATE POLICY cohort_programs_delete ON public.cohort_programs FOR DELETE TO authenticated
  USING (public.cohort_can_manage(id, (select auth.uid())));

DROP POLICY IF EXISTS cohort_sessions_read ON public.cohort_sessions;
CREATE POLICY cohort_sessions_read ON public.cohort_sessions FOR SELECT TO authenticated
  USING (public.cohort_can_see(program_id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_sessions_insert ON public.cohort_sessions;
CREATE POLICY cohort_sessions_insert ON public.cohort_sessions FOR INSERT TO authenticated
  WITH CHECK (public.cohort_can_manage(program_id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_sessions_update ON public.cohort_sessions;
CREATE POLICY cohort_sessions_update ON public.cohort_sessions FOR UPDATE TO authenticated
  USING (public.cohort_can_manage(program_id, (select auth.uid())))
  WITH CHECK (public.cohort_can_manage(program_id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_sessions_delete ON public.cohort_sessions;
CREATE POLICY cohort_sessions_delete ON public.cohort_sessions FOR DELETE TO authenticated
  USING (public.cohort_can_manage(program_id, (select auth.uid())));

-- People: everyone sees their own row; staff see the programme's list.
-- Changes go through cohort_add_member / cohort_remove_member.
DROP POLICY IF EXISTS cohort_members_read ON public.cohort_members;
CREATE POLICY cohort_members_read ON public.cohort_members FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.cohort_is_staff(program_id, (select auth.uid())));

DROP POLICY IF EXISTS cohort_attendance_read ON public.cohort_attendance;
CREATE POLICY cohort_attendance_read ON public.cohort_attendance FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR EXISTS (
    SELECT 1 FROM public.cohort_sessions s WHERE s.id = session_id
       AND public.cohort_is_staff(s.program_id, (select auth.uid()))));

DROP POLICY IF EXISTS cohort_materials_read ON public.cohort_materials;
CREATE POLICY cohort_materials_read ON public.cohort_materials FOR SELECT TO authenticated
  USING (public.cohort_can_see(program_id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_materials_add ON public.cohort_materials;
CREATE POLICY cohort_materials_add ON public.cohort_materials FOR INSERT TO authenticated
  WITH CHECK (created_by = (select auth.uid()) AND public.cohort_is_staff(program_id, (select auth.uid())));
DROP POLICY IF EXISTS cohort_materials_remove ON public.cohort_materials;
CREATE POLICY cohort_materials_remove ON public.cohort_materials FOR DELETE TO authenticated
  USING (public.cohort_is_staff(program_id, (select auth.uid())));

DROP POLICY IF EXISTS cohort_notes_read ON public.cohort_notes;
CREATE POLICY cohort_notes_read ON public.cohort_notes FOR SELECT TO authenticated
  USING (public.cohort_can_see(program_id, (select auth.uid())));

-- 4. People -------------------------------------------------------------------------
-- Add someone by email. An existing account joins at once and is notified;
-- otherwise the invite waits for their sign-up. Returns 'added' or 'invited'.
CREATE OR REPLACE FUNCTION public.cohort_add_member(_program uuid, _email text, _role text)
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
    '/learn/programmes/' || _program, true);
  RETURN 'added';
END $$;

CREATE OR REPLACE FUNCTION public.cohort_remove_member(_program uuid, _user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.cohort_can_manage(_program, auth.uid()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.cohort_members WHERE program_id = _program AND user_id = _user;
END $$;

CREATE OR REPLACE FUNCTION public.cohort_remove_invite(_program uuid, _email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.cohort_can_manage(_program, auth.uid()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.cohort_invites WHERE program_id = _program AND email = lower(btrim(_email));
END $$;

-- Invites waiting for an account become memberships at sign-up.
CREATE OR REPLACE FUNCTION public.cohort_attach_invites() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.email IS NULL THEN RETURN NEW; END IF;
  INSERT INTO public.cohort_members (program_id, user_id, role, added_by)
  SELECT i.program_id, NEW.id, i.role, i.added_by
    FROM public.cohort_invites i WHERE i.email = lower(NEW.email)
  ON CONFLICT DO NOTHING;
  DELETE FROM public.cohort_invites WHERE email = lower(NEW.email);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS cohort_attach_invites ON auth.users;
CREATE TRIGGER cohort_attach_invites AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.cohort_attach_invites();

-- The people of a programme, for staff: members and waiting invites.
CREATE OR REPLACE FUNCTION public.cohort_roster(_program uuid)
RETURNS TABLE (user_id uuid, email text, full_name text, role text, pending boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.cohort_is_staff(_program, auth.uid()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT x.user_id, x.email, x.full_name, x.role, x.pending FROM (
      SELECT m.user_id, u.email::text AS email, p.full_name, m.role, false AS pending
        FROM public.cohort_members m
        JOIN auth.users u ON u.id = m.user_id
        LEFT JOIN public.profiles p ON p.id = m.user_id
       WHERE m.program_id = _program
      UNION ALL
      SELECT NULL::uuid, i.email, NULL::text, i.role, true
        FROM public.cohort_invites i WHERE i.program_id = _program) x
    ORDER BY x.role, x.full_name NULLS LAST, x.email;
END $$;

-- 5. Attendance -----------------------------------------------------------------------
-- The code changes every minute; the previous minute's code still works.
CREATE OR REPLACE FUNCTION public.cohort_code_at(_secret text, _minute bigint)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT upper(substr(md5(_secret || ':' || _minute::text), 1, 6));
$$;
REVOKE ALL ON FUNCTION public.cohort_code_at(text, bigint) FROM PUBLIC, anon, authenticated;

-- For the trainer's screen: the current code and when it changes.
CREATE OR REPLACE FUNCTION public.cohort_checkin_code(_session uuid)
RETURNS TABLE (code text, changes_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _program uuid;
  _minute bigint := floor(extract(epoch FROM now()) / 60);
BEGIN
  SELECT program_id INTO _program FROM public.cohort_sessions WHERE id = _session;
  IF _program IS NULL OR NOT public.cohort_is_staff(_program, auth.uid()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT public.cohort_code_at(s.secret, _minute), to_timestamp((_minute + 1) * 60)
      FROM public.cohort_session_secrets s WHERE s.session_id = _session;
END $$;

-- A participant checks in, from 30 minutes before the session to 30 minutes
-- after it. Returns 'ok' or 'already'.
CREATE OR REPLACE FUNCTION public.cohort_check_in(_session uuid, _code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _me uuid := auth.uid();
  s public.cohort_sessions;
  _secret text;
  _minute bigint := floor(extract(epoch FROM now()) / 60);
  _c text := upper(btrim(coalesce(_code, '')));
BEGIN
  SELECT * INTO s FROM public.cohort_sessions WHERE id = _session;
  IF s.id IS NULL OR public.cohort_role(s.program_id, _me) IS DISTINCT FROM 'participant' THEN
    RAISE EXCEPTION 'not a participant' USING ERRCODE = '42501';
  END IF;
  IF now() < s.starts_at - interval '30 minutes' OR now() > s.ends_at + interval '30 minutes' THEN
    RAISE EXCEPTION 'check-in closed' USING ERRCODE = '22023';
  END IF;
  SELECT secret INTO _secret FROM public.cohort_session_secrets WHERE session_id = _session;
  IF _c NOT IN (public.cohort_code_at(_secret, _minute), public.cohort_code_at(_secret, _minute - 1)) THEN
    RAISE EXCEPTION 'wrong code' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.cohort_attendance (session_id, user_id, method, marked_by)
  VALUES (_session, _me, 'qr', _me)
  ON CONFLICT (session_id, user_id) DO NOTHING;
  RETURN CASE WHEN FOUND THEN 'ok' ELSE 'already' END;
END $$;

-- Staff mark a participant present or absent by hand.
CREATE OR REPLACE FUNCTION public.cohort_mark_attendance(_session uuid, _user uuid, _present boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE _program uuid;
BEGIN
  SELECT program_id INTO _program FROM public.cohort_sessions WHERE id = _session;
  IF _program IS NULL OR NOT public.cohort_is_staff(_program, auth.uid()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF public.cohort_role(_program, _user) IS DISTINCT FROM 'participant' THEN
    RAISE EXCEPTION 'not a participant' USING ERRCODE = '22023';
  END IF;
  IF _present THEN
    INSERT INTO public.cohort_attendance (session_id, user_id, method, marked_by)
    VALUES (_session, _user, 'trainer', auth.uid())
    ON CONFLICT (session_id, user_id) DO NOTHING;
  ELSE
    DELETE FROM public.cohort_attendance WHERE session_id = _session AND user_id = _user;
  END IF;
END $$;

-- Sessions attended out of sessions held so far, per participant. Staff see
-- everyone; a participant sees their own line.
CREATE OR REPLACE FUNCTION public.cohort_attendance_summary(_program uuid)
RETURNS TABLE (user_id uuid, full_name text, email text, attended integer, held integer,
               pct integer, attestation boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _me uuid := auth.uid();
  _staff boolean := public.cohort_is_staff(_program, _me);
  _need integer;
  _held integer;
BEGIN
  IF NOT _staff AND public.cohort_role(_program, _me) IS DISTINCT FROM 'participant' THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT attestation_pct INTO _need FROM public.cohort_programs WHERE id = _program;
  SELECT count(*) INTO _held FROM public.cohort_sessions
   WHERE program_id = _program AND starts_at <= now();
  RETURN QUERY
    SELECT m.user_id, p.full_name, u.email::text,
           count(a.session_id)::integer, _held,
           CASE WHEN _held = 0 THEN 0
                ELSE round(100.0 * count(a.session_id) / _held)::integer END,
           _held > 0 AND 100.0 * count(a.session_id) / _held >= _need
      FROM public.cohort_members m
      JOIN auth.users u ON u.id = m.user_id
      LEFT JOIN public.profiles p ON p.id = m.user_id
      LEFT JOIN public.cohort_attendance a
             ON a.user_id = m.user_id
            AND a.session_id IN (SELECT s.id FROM public.cohort_sessions s
                                  WHERE s.program_id = _program AND s.starts_at <= now())
     WHERE m.program_id = _program AND m.role = 'participant'
       AND (_staff OR m.user_id = _me)
     GROUP BY m.user_id, p.full_name, u.email
     ORDER BY p.full_name NULLS LAST, u.email;
END $$;

-- 6. Notes to the group -------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cohort_post_note(_program uuid, _body text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _id uuid;
  _title text;
  r record;
BEGIN
  IF NOT public.cohort_is_staff(_program, auth.uid()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.cohort_notes (program_id, body, author)
  VALUES (_program, btrim(_body), auth.uid()) RETURNING id INTO _id;
  SELECT title INTO _title FROM public.cohort_programs WHERE id = _program;
  FOR r IN SELECT user_id FROM public.cohort_members
            WHERE program_id = _program AND user_id <> auth.uid() LOOP
    PERFORM public.notify_user(r.user_id, 'training', 'Message : ' || _title,
      left(btrim(_body), 280), '/learn/programmes/' || _program, true);
  END LOOP;
  RETURN _id;
END $$;

-- 7. My programmes ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cohort_my_programs()
RETURNS TABLE (id uuid, title text, title_ar text, organizer text, partner text,
               role text, starts_on date, ends_on date, next_session_at timestamptz,
               next_session_title text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, p.title, p.title_ar, p.organizer, p.partner,
         coalesce(m.role, 'manager'), p.starts_on, p.ends_on, n.starts_at, n.title
    FROM public.cohort_programs p
    LEFT JOIN public.cohort_members m ON m.program_id = p.id AND m.user_id = auth.uid()
    LEFT JOIN LATERAL (
      SELECT s.starts_at, s.title FROM public.cohort_sessions s
       WHERE s.program_id = p.id AND s.ends_at >= now()
       ORDER BY s.starts_at LIMIT 1) n ON true
   WHERE m.user_id IS NOT NULL OR public.cohort_can_manage(p.id, auth.uid())
   ORDER BY n.starts_at NULLS LAST, p.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.cohort_add_member(uuid, text, text), public.cohort_remove_member(uuid, uuid),
  public.cohort_remove_invite(uuid, text), public.cohort_attach_invites(), public.cohort_roster(uuid),
  public.cohort_checkin_code(uuid), public.cohort_check_in(uuid, text),
  public.cohort_mark_attendance(uuid, uuid, boolean), public.cohort_attendance_summary(uuid),
  public.cohort_post_note(uuid, text), public.cohort_my_programs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cohort_add_member(uuid, text, text), public.cohort_remove_member(uuid, uuid),
  public.cohort_remove_invite(uuid, text), public.cohort_roster(uuid),
  public.cohort_checkin_code(uuid), public.cohort_check_in(uuid, text),
  public.cohort_mark_attendance(uuid, uuid, boolean), public.cohort_attendance_summary(uuid),
  public.cohort_post_note(uuid, text), public.cohort_my_programs() TO authenticated, service_role;

-- 8. Materials files: private, <program>/<file>; members read, staff upload/delete.
INSERT INTO storage.buckets (id, name, public) VALUES ('cohort-materials', 'cohort-materials', false)
ON CONFLICT (id) DO UPDATE SET public = false;
DROP POLICY IF EXISTS "Cohort members read materials" ON storage.objects;
CREATE POLICY "Cohort members read materials" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'cohort-materials'
         AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         AND public.cohort_can_see(((storage.foldername(name))[1])::uuid, (select auth.uid())));
DROP POLICY IF EXISTS "Cohort staff upload materials" ON storage.objects;
CREATE POLICY "Cohort staff upload materials" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'cohort-materials'
         AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         AND public.cohort_is_staff(((storage.foldername(name))[1])::uuid, (select auth.uid())));
DROP POLICY IF EXISTS "Cohort staff delete materials" ON storage.objects;
CREATE POLICY "Cohort staff delete materials" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'cohort-materials'
         AND (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         AND public.cohort_is_staff(((storage.foldername(name))[1])::uuid, (select auth.uid())));
