-- Exam centre: certification exams, exam windows, eligibility by profile and
-- training, paid registration by bank transfer, and the question bank.
--
-- Who sits what:
--   * An exam names the profiles that may sit it (app roles; empty = anyone
--     signed in), whether it is for League members only, and the training it
--     certifies, with a rule: nothing, enrolled in it, or completed it.
--   * A window is an exam period (opens_at → closes_at). Registration closes
--     at registration_closes_at (default: when the window opens).
--   * A registration holds the seat and its payment: pending → submitted
--     (transfer reference given) → verified (numbered receipt) / rejected,
--     the same flow as webinar seats. U.Psy collects; the bank account is the
--     one in training_settings.
--   * Questions and their answers are never readable by candidates: only
--     admins read exam_questions, and the runner (next migration) serves
--     questions without the answer key and scores on the server.
--
-- The pass mark, length and questions are set by the exam's author (Mehdi);
-- nothing here invents them.

-- 1. Exams ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,80}$'),
  organizer text NOT NULL DEFAULT 'upsy' CHECK (organizer IN ('upsy', 'lsspm')),
  title text NOT NULL CHECK (length(title) BETWEEN 3 AND 200),
  title_ar text,
  title_en text,
  description text,
  description_ar text,
  description_en text,
  -- What is assessed and how, shown to candidates before they register.
  criteria text,
  criteria_ar text,
  criteria_en text,
  level text NOT NULL DEFAULT 'professional'
    CHECK (level IN ('foundation', 'professional', 'expert')),
  profiles_allowed text[] NOT NULL DEFAULT '{}',
  league_members_only boolean NOT NULL DEFAULT false,
  training_id uuid REFERENCES public.trainings(id) ON DELETE SET NULL,
  training_rule text NOT NULL DEFAULT 'none'
    CHECK (training_rule IN ('none', 'enrolled', 'completed')),
  duration_minutes integer NOT NULL DEFAULT 60 CHECK (duration_minutes BETWEEN 5 AND 480),
  question_count integer NOT NULL DEFAULT 30 CHECK (question_count BETWEEN 1 AND 300),
  pass_mark_pct numeric(5,2) NOT NULL DEFAULT 70 CHECK (pass_mark_pct BETWEEN 1 AND 100),
  max_attempts integer NOT NULL DEFAULT 2 CHECK (max_attempts BETWEEN 1 AND 10),
  price_mad numeric(10,2) NOT NULL DEFAULT 0 CHECK (price_mad >= 0),
  member_price_mad numeric(10,2) CHECK (member_price_mad IS NULL OR member_price_mad >= 0),
  validity_months integer CHECK (validity_months IS NULL OR validity_months BETWEEN 1 AND 120),
  cpd_hours numeric(5,1) CHECK (cpd_hours IS NULL OR cpd_hours > 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (training_rule = 'none' OR training_id IS NOT NULL),
  CHECK (profiles_allowed <@ ARRAY['admin', 'psychologist', 'user', 'athlete', 'coach',
                                   'organization', 'league']::text[])
);
CREATE INDEX IF NOT EXISTS exams_training_idx ON public.exams (training_id);

-- 2. Windows (exam periods) ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  label text CHECK (label IS NULL OR length(label) <= 120),
  opens_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  registration_closes_at timestamptz,
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (closes_at > opens_at),
  CHECK (registration_closes_at IS NULL OR registration_closes_at <= closes_at)
);
CREATE INDEX IF NOT EXISTS exam_windows_exam_idx ON public.exam_windows (exam_id, opens_at);

-- 3. Question bank ---------------------------------------------------------------
-- options: [{"id":"a","text":"…","text_ar":"…","text_en":"…"}, …]
-- correct: the ids of the right options (one for single / true_false).
CREATE TABLE IF NOT EXISTS public.exam_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  section text CHECK (section IS NULL OR length(section) <= 80),
  kind text NOT NULL DEFAULT 'single' CHECK (kind IN ('single', 'multiple', 'true_false')),
  prompt text NOT NULL CHECK (length(prompt) BETWEEN 3 AND 4000),
  prompt_ar text,
  prompt_en text,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct text[] NOT NULL,
  explanation text,
  points integer NOT NULL DEFAULT 1 CHECK (points BETWEEN 1 AND 20),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exam_questions_exam_idx ON public.exam_questions (exam_id) WHERE is_active;

-- A question must be answerable: 2–8 options with distinct ids, every
-- correct id among them, and exactly one for single / true-false.
CREATE OR REPLACE FUNCTION public.exam_question_check() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _ids text[];
BEGIN
  SELECT array_agg(o->>'id') INTO _ids FROM jsonb_array_elements(NEW.options) o;
  IF coalesce(array_length(_ids, 1), 0) NOT BETWEEN 2 AND 8
     OR EXISTS (SELECT 1 FROM unnest(_ids) i WHERE i IS NULL OR length(i) = 0)
     OR (SELECT count(DISTINCT i) FROM unnest(_ids) i) <> array_length(_ids, 1)
     OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.options) o
                WHERE length(coalesce(o->>'text', '')) = 0) THEN
    RAISE EXCEPTION 'options: 2 to 8, each with a distinct id and a text';
  END IF;
  IF NEW.kind = 'true_false' AND array_length(_ids, 1) <> 2 THEN
    RAISE EXCEPTION 'true/false needs exactly 2 options';
  END IF;
  IF coalesce(array_length(NEW.correct, 1), 0) = 0 OR NOT (NEW.correct <@ _ids) THEN
    RAISE EXCEPTION 'correct must name existing options';
  END IF;
  IF NEW.kind IN ('single', 'true_false') AND array_length(NEW.correct, 1) <> 1 THEN
    RAISE EXCEPTION 'this kind has exactly one correct option';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS exam_question_check ON public.exam_questions;
CREATE TRIGGER exam_question_check BEFORE INSERT OR UPDATE ON public.exam_questions
  FOR EACH ROW EXECUTE FUNCTION public.exam_question_check();

CREATE OR REPLACE FUNCTION public.exams_touch() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS exams_touch ON public.exams;
CREATE TRIGGER exams_touch BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.exams_touch();

-- 4. Registrations and payment -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  window_id uuid NOT NULL REFERENCES public.exam_windows(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_mad numeric(10,2) NOT NULL DEFAULT 0 CHECK (amount_mad >= 0),
  payment_status text NOT NULL DEFAULT 'none'
    CHECK (payment_status IN ('none', 'pending', 'submitted', 'verified', 'rejected')),
  payer_reference text CHECK (payer_reference IS NULL OR length(payer_reference) <= 200),
  payment_note text CHECK (payment_note IS NULL OR length(payment_note) <= 500),
  payment_verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  payment_verified_at timestamptz,
  receipt_number text UNIQUE,
  registered_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  UNIQUE (window_id, user_id)
);
CREATE INDEX IF NOT EXISTS exam_registrations_user_idx ON public.exam_registrations (user_id, exam_id);
CREATE INDEX IF NOT EXISTS exam_registrations_payment_idx
  ON public.exam_registrations (payment_status) WHERE payment_status IN ('pending', 'submitted');
CREATE INDEX IF NOT EXISTS exam_registrations_verified_by_idx
  ON public.exam_registrations (payment_verified_by);

CREATE SEQUENCE IF NOT EXISTS public.exam_receipt_seq;

-- Attempts: one per registration. The runner (next migration) creates and
-- scores them; the exam centre only counts them.
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL UNIQUE REFERENCES public.exam_registrations(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz NOT NULL,
  submitted_at timestamptz,
  question_ids uuid[] NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  score_pct numeric(5,2),
  -- in_progress → submitted → passed / failed; under_review while a human
  -- looks at integrity flags; voided only by that human.
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'under_review', 'passed', 'failed', 'voided')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 1000),
  certificate_id uuid REFERENCES public.certificates(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS exam_attempts_user_idx ON public.exam_attempts (user_id, exam_id);
CREATE INDEX IF NOT EXISTS exam_attempts_status_idx ON public.exam_attempts (exam_id, status);
CREATE INDEX IF NOT EXISTS exam_attempts_reviewed_by_idx ON public.exam_attempts (reviewed_by);
CREATE INDEX IF NOT EXISTS exam_attempts_certificate_idx ON public.exam_attempts (certificate_id);

-- 5. Access ----------------------------------------------------------------------
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS exams_read ON public.exams;
CREATE POLICY exams_read ON public.exams FOR SELECT
  USING (is_published OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
DROP POLICY IF EXISTS exams_admin ON public.exams;
CREATE POLICY exams_admin ON public.exams FOR ALL TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

DROP POLICY IF EXISTS exam_windows_read ON public.exam_windows;
CREATE POLICY exam_windows_read ON public.exam_windows FOR SELECT
  USING ((is_published AND EXISTS (SELECT 1 FROM public.exams e
                                   WHERE e.id = exam_id AND e.is_published))
         OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
DROP POLICY IF EXISTS exam_windows_admin ON public.exam_windows;
CREATE POLICY exam_windows_admin ON public.exam_windows FOR ALL TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Admins only: the answer key lives here.
DROP POLICY IF EXISTS exam_questions_admin ON public.exam_questions;
CREATE POLICY exam_questions_admin ON public.exam_questions FOR ALL TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- Candidates read their own registrations; attempts (scores held while a
-- review is open) reach them only through exam_catalog(). Every write goes
-- through the functions below.
DROP POLICY IF EXISTS exam_registrations_read ON public.exam_registrations;
CREATE POLICY exam_registrations_read ON public.exam_registrations FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
DROP POLICY IF EXISTS exam_attempts_read ON public.exam_attempts;
CREATE POLICY exam_attempts_read ON public.exam_attempts FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- One table per statement (scripts/check-migrations-safety.mjs reads them so).
GRANT SELECT ON public.exams TO anon;
GRANT SELECT ON public.exam_windows TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exams TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_windows TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_questions TO authenticated;
REVOKE ALL ON public.exam_registrations, public.exam_attempts FROM anon;
GRANT SELECT ON public.exam_registrations TO authenticated;
GRANT SELECT ON public.exam_attempts TO authenticated;

-- 6. Eligibility -----------------------------------------------------------------
-- Reasons (codes the page translates): sign_in, profile, members_only,
-- training_enrolled, training_completed, attempts_used, certified.
CREATE OR REPLACE FUNCTION public.exam_eligibility(_exam uuid, _uid uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  e public.exams;
  _reasons text[] := '{}';
  _member boolean := false;
  _req integer := 0;
  _done integer := 0;
  _enrolled boolean := false;
  _attempts integer := 0;
  _cert jsonb;
BEGIN
  SELECT * INTO e FROM public.exams WHERE id = _exam;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF e.training_id IS NOT NULL AND _uid IS NOT NULL THEN
    SELECT count(*) FILTER (WHERE tc.required),
           count(*) FILTER (WHERE tc.required AND public.course_done(tc.course_id, _uid)),
           bool_or(EXISTS (SELECT 1 FROM public.course_enrollments ce
                           WHERE ce.course_id = tc.course_id AND ce.user_id = _uid))
      INTO _req, _done, _enrolled
      FROM public.training_courses tc WHERE tc.training_id = e.training_id;
  END IF;

  IF _uid IS NULL THEN
    _reasons := ARRAY['sign_in'];
  ELSE
    _member := public.is_league_member(_uid);
    IF cardinality(e.profiles_allowed) > 0 AND NOT EXISTS (
         SELECT 1 FROM public.user_roles ur
         WHERE ur.user_id = _uid AND ur.role::text = ANY (e.profiles_allowed)) THEN
      _reasons := array_append(_reasons, 'profile');
    END IF;
    IF e.league_members_only AND NOT _member THEN
      _reasons := array_append(_reasons, 'members_only');
    END IF;
    IF e.training_rule = 'enrolled' AND NOT coalesce(_enrolled, false) THEN
      _reasons := array_append(_reasons, 'training_enrolled');
    ELSIF e.training_rule = 'completed' AND (_req = 0 OR _done < _req) THEN
      _reasons := array_append(_reasons, 'training_completed');
    END IF;
    SELECT count(*) INTO _attempts FROM public.exam_attempts a
     WHERE a.exam_id = _exam AND a.user_id = _uid;
    IF _attempts >= e.max_attempts THEN
      _reasons := array_append(_reasons, 'attempts_used');
    END IF;
    SELECT jsonb_build_object('id', c.id, 'number', c.certificate_number, 'issued_at', c.issued_at,
             'expires_at', CASE WHEN e.validity_months IS NOT NULL
                                THEN c.issued_at + make_interval(months => e.validity_months) END)
      INTO _cert
      FROM public.certificates c
     WHERE c.user_id = _uid AND c.certificate_type::text = 'exam_certification'
       AND c.reference_id = _exam
       AND (e.validity_months IS NULL
            OR c.issued_at + make_interval(months => e.validity_months) > now())
     ORDER BY c.issued_at DESC LIMIT 1;
    IF _cert IS NOT NULL THEN
      _reasons := array_append(_reasons, 'certified');
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'eligible', cardinality(_reasons) = 0,
    'reasons', to_jsonb(_reasons),
    'member', _member,
    'attempts_used', _attempts,
    'attempts_max', e.max_attempts,
    'training_required', _req,
    'training_done', _done,
    'training_enrolled', coalesce(_enrolled, false),
    'certificate', _cert,
    'price_mad', CASE WHEN _member AND e.member_price_mad IS NOT NULL
                      THEN e.member_price_mad ELSE e.price_mad END);
END $$;
REVOKE ALL ON FUNCTION public.exam_eligibility(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- The whole exam centre for the caller in one call: every published exam
-- with its criteria, the caller's eligibility, upcoming windows (seats
-- left) and the caller's registrations. Works signed out (eligibility then
-- says sign_in).
CREATE OR REPLACE FUNCTION public.exam_catalog()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(x ORDER BY x->>'organizer', x->>'title'), '[]'::jsonb)
  FROM (
    SELECT jsonb_build_object(
      'id', e.id, 'slug', e.slug, 'organizer', e.organizer, 'level', e.level,
      'title', e.title, 'title_ar', e.title_ar, 'title_en', e.title_en,
      'description', e.description, 'description_ar', e.description_ar,
      'description_en', e.description_en,
      'criteria', e.criteria, 'criteria_ar', e.criteria_ar, 'criteria_en', e.criteria_en,
      'profiles_allowed', to_jsonb(e.profiles_allowed),
      'league_members_only', e.league_members_only,
      'training', (SELECT jsonb_build_object('id', t.id, 'slug', t.slug, 'title', t.title,
                     'title_fr', t.title_fr, 'title_ar', t.title_ar)
                   FROM public.trainings t WHERE t.id = e.training_id),
      'training_rule', e.training_rule,
      'duration_minutes', e.duration_minutes, 'question_count', e.question_count,
      'pass_mark_pct', e.pass_mark_pct, 'max_attempts', e.max_attempts,
      'price_mad', e.price_mad, 'member_price_mad', e.member_price_mad,
      'validity_months', e.validity_months, 'cpd_hours', e.cpd_hours,
      'eligibility', public.exam_eligibility(e.id, auth.uid()),
      'windows', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', w.id, 'label', w.label, 'opens_at', w.opens_at, 'closes_at', w.closes_at,
          'registration_closes_at', coalesce(w.registration_closes_at, w.opens_at),
          'capacity', w.capacity,
          'seats_left', CASE WHEN w.capacity IS NULL THEN NULL ELSE greatest(0, w.capacity - (
             SELECT count(*) FROM public.exam_registrations r
              WHERE r.window_id = w.id AND r.cancelled_at IS NULL))::int END)
          ORDER BY w.opens_at)
        FROM public.exam_windows w
        WHERE w.exam_id = e.id AND w.is_published AND w.closes_at > now()), '[]'::jsonb),
      'registrations', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', r.id, 'window_id', r.window_id, 'opens_at', w.opens_at, 'closes_at', w.closes_at,
          'label', w.label, 'amount_mad', r.amount_mad, 'payment_status', r.payment_status,
          'payer_reference', r.payer_reference, 'payment_note', r.payment_note,
          'receipt_number', r.receipt_number, 'payment_verified_at', r.payment_verified_at,
          'registered_at', r.registered_at,
          'reference', 'EXM-' || upper(left(replace(r.id::text, '-', ''), 8)),
          'attempt', (SELECT jsonb_build_object('id', a.id, 'status', a.status,
                        'score_pct', CASE WHEN a.status IN ('passed', 'failed') THEN a.score_pct END,
                        'started_at', a.started_at, 'submitted_at', a.submitted_at,
                        'deadline_at', a.deadline_at)
                      FROM public.exam_attempts a WHERE a.registration_id = r.id))
          ORDER BY w.opens_at DESC)
        FROM public.exam_registrations r JOIN public.exam_windows w ON w.id = r.window_id
        WHERE r.exam_id = e.id AND r.user_id = auth.uid() AND r.cancelled_at IS NULL), '[]'::jsonb)
    ) AS x
    FROM public.exams e
    WHERE e.is_published
  ) s;
$$;
REVOKE ALL ON FUNCTION public.exam_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.exam_catalog() TO anon, authenticated;

-- 7. Registration -------------------------------------------------------------------
-- Returns: registered | payment_required | not_eligible | already_registered |
--          full | closed | unavailable.
CREATE OR REPLACE FUNCTION public.register_exam(_window uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  w public.exam_windows;
  e public.exams;
  _elig jsonb;
  _taken integer;
  _amount numeric;
  _existing public.exam_registrations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  SELECT * INTO w FROM public.exam_windows WHERE id = _window FOR UPDATE;
  IF NOT FOUND OR NOT w.is_published THEN RETURN 'unavailable'; END IF;
  SELECT * INTO e FROM public.exams WHERE id = w.exam_id;
  IF NOT e.is_published THEN RETURN 'unavailable'; END IF;

  SELECT * INTO _existing FROM public.exam_registrations
   WHERE window_id = _window AND user_id = auth.uid();
  IF FOUND AND _existing.cancelled_at IS NULL THEN
    RETURN CASE WHEN _existing.payment_status IN ('none', 'verified')
                THEN 'registered' ELSE 'payment_required' END;
  END IF;

  IF now() >= coalesce(w.registration_closes_at, w.opens_at) THEN RETURN 'closed'; END IF;

  _elig := public.exam_eligibility(e.id, auth.uid());
  IF NOT (_elig->>'eligible')::boolean THEN RETURN 'not_eligible'; END IF;

  -- One live seat per exam: a candidate waits for the outcome of one
  -- window before booking another.
  IF EXISTS (SELECT 1 FROM public.exam_registrations r
             JOIN public.exam_windows ow ON ow.id = r.window_id
             LEFT JOIN public.exam_attempts a ON a.registration_id = r.id
             WHERE r.exam_id = e.id AND r.user_id = auth.uid() AND r.cancelled_at IS NULL
               AND r.window_id <> _window AND ow.closes_at > now()
               AND (a.id IS NULL OR a.status IN ('in_progress', 'under_review'))) THEN
    RETURN 'already_registered';
  END IF;

  IF w.capacity IS NOT NULL THEN
    SELECT count(*) INTO _taken FROM public.exam_registrations
     WHERE window_id = _window AND cancelled_at IS NULL;
    IF _taken >= w.capacity THEN RETURN 'full'; END IF;
  END IF;

  _amount := coalesce((_elig->>'price_mad')::numeric, 0);
  INSERT INTO public.exam_registrations (exam_id, window_id, user_id, amount_mad, payment_status)
  VALUES (e.id, _window, auth.uid(), _amount, CASE WHEN _amount > 0 THEN 'pending' ELSE 'none' END)
  ON CONFLICT (window_id, user_id) DO UPDATE
    SET cancelled_at = NULL, registered_at = now(), amount_mad = EXCLUDED.amount_mad,
        payment_status = CASE WHEN public.exam_registrations.payment_status = 'verified'
                              THEN 'verified' ELSE EXCLUDED.payment_status END,
        payment_note = NULL;
  RETURN CASE WHEN _amount > 0 AND coalesce(_existing.payment_status, '') <> 'verified'
              THEN 'payment_required' ELSE 'registered' END;
END $$;

-- Cancel a seat before the window opens. A verified payment is not refunded
-- here: U.Psy refunds by hand, so a paid seat is kept unless an admin cancels.
CREATE OR REPLACE FUNCTION public.cancel_exam_registration(_registration uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.exam_registrations; w public.exam_windows;
BEGIN
  SELECT * INTO r FROM public.exam_registrations WHERE id = _registration FOR UPDATE;
  IF NOT FOUND OR (r.user_id <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'not found';
  END IF;
  SELECT * INTO w FROM public.exam_windows WHERE id = r.window_id;
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    IF r.payment_status = 'verified' THEN RAISE EXCEPTION 'paid seat: contact U.Psy'; END IF;
    IF now() >= w.opens_at THEN RAISE EXCEPTION 'window already open'; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public.exam_attempts WHERE registration_id = _registration) THEN
    RAISE EXCEPTION 'attempt already started';
  END IF;
  UPDATE public.exam_registrations SET cancelled_at = now() WHERE id = _registration;
END $$;

-- The candidate says they paid, with their transfer reference.
CREATE OR REPLACE FUNCTION public.submit_exam_payment(_registration uuid, _reference text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _exam uuid;
BEGIN
  IF length(btrim(coalesce(_reference, ''))) < 3 THEN RAISE EXCEPTION 'reference required'; END IF;
  UPDATE public.exam_registrations
     SET payment_status = 'submitted', payer_reference = left(btrim(_reference), 200),
         payment_note = NULL
   WHERE id = _registration AND user_id = auth.uid() AND cancelled_at IS NULL
     AND payment_status IN ('pending', 'submitted', 'rejected')
  RETURNING exam_id INTO _exam;
  IF NOT FOUND THEN RAISE EXCEPTION 'nothing to pay'; END IF;
  PERFORM public.notify_admins('Paiement d''examen à vérifier',
    'Une référence de virement a été transmise pour : '
    || (SELECT title FROM public.exams WHERE id = _exam) || '.', '/inbox');
END $$;

-- U.Psy confirms (numbered receipt) or rejects the payment; the candidate
-- is told either way.
CREATE OR REPLACE FUNCTION public.verify_exam_payment(_registration uuid, _ok boolean, _note text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.exam_registrations; e public.exams; _receipt text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO r FROM public.exam_registrations WHERE id = _registration FOR UPDATE;
  IF NOT FOUND OR r.cancelled_at IS NOT NULL OR r.payment_status NOT IN ('pending', 'submitted') THEN
    RAISE EXCEPTION 'nothing to verify';
  END IF;
  SELECT * INTO e FROM public.exams WHERE id = r.exam_id;
  IF _ok THEN
    _receipt := 'EXM-' || extract(year FROM now())::int || '-'
                || lpad(nextval('public.exam_receipt_seq')::text, 4, '0');
    UPDATE public.exam_registrations
       SET payment_status = 'verified', receipt_number = _receipt, payment_note = NULL,
           payment_verified_by = auth.uid(), payment_verified_at = now()
     WHERE id = _registration;
    PERFORM public.notify_user(r.user_id, public.webinar_notice_type(e.organizer),
      'Paiement confirmé : ' || e.title,
      'Votre inscription est confirmée. Reçu n° ' || _receipt
      || '. Votre place est réservée pour la session d''examen.', '/exams', true);
  ELSE
    IF length(btrim(coalesce(_note, ''))) < 3 THEN RAISE EXCEPTION 'reason required'; END IF;
    UPDATE public.exam_registrations
       SET payment_status = 'rejected', payment_note = left(btrim(_note), 500),
           payment_verified_by = auth.uid(), payment_verified_at = now()
     WHERE id = _registration;
    PERFORM public.notify_user(r.user_id, public.webinar_notice_type(e.organizer),
      'Paiement non confirmé : ' || e.title,
      'Nous n''avons pas pu confirmer votre virement (' || btrim(_note)
      || '). Vérifiez la référence ou écrivez-nous à contact@upsy.ma.', '/exams', true);
  END IF;
  RETURN _receipt;
END $$;

-- What to pay and where, for the caller's own registration.
CREATE OR REPLACE FUNCTION public.exam_payment_info(_registration uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'amount_mad', r.amount_mad, 'payment_status', r.payment_status,
    'payer_reference', r.payer_reference, 'receipt_number', r.receipt_number,
    'reference', 'EXM-' || upper(left(replace(r.id::text, '-', ''), 8)),
    'bank_name', s.bank_name, 'account_holder', s.account_holder, 'rib', s.rib,
    'instructions', s.instructions_fr)
  FROM public.exam_registrations r CROSS JOIN public.training_settings s
  WHERE r.id = _registration AND r.user_id = auth.uid() AND r.cancelled_at IS NULL;
$$;

-- Admin: roster of a window (who, paid, attempt state).
CREATE OR REPLACE FUNCTION public.exam_window_roster(_window uuid)
RETURNS TABLE (registration_id uuid, user_id uuid, full_name text, email text,
               amount_mad numeric, payment_status text, payer_reference text,
               receipt_number text, registered_at timestamptz,
               attempt_status text, score_pct numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT r.id, r.user_id, p.full_name, u.email::text, r.amount_mad, r.payment_status,
         r.payer_reference, r.receipt_number, r.registered_at, a.status, a.score_pct
    FROM public.exam_registrations r
    LEFT JOIN public.profiles p ON p.id = r.user_id
    LEFT JOIN auth.users u ON u.id = r.user_id
    LEFT JOIN public.exam_attempts a ON a.registration_id = r.id
   WHERE r.window_id = _window AND r.cancelled_at IS NULL
   ORDER BY p.full_name NULLS LAST;
END $$;

-- Admin: how many active questions an exam has (it cannot open with fewer
-- than question_count).
CREATE OR REPLACE FUNCTION public.exam_bank_size(_exam uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN public.has_role(auth.uid(), 'admin')
              THEN (SELECT count(*)::int FROM public.exam_questions
                    WHERE exam_id = _exam AND is_active) END;
$$;

REVOKE ALL ON FUNCTION public.register_exam(uuid), public.cancel_exam_registration(uuid),
  public.submit_exam_payment(uuid, text), public.verify_exam_payment(uuid, boolean, text),
  public.exam_payment_info(uuid), public.exam_window_roster(uuid), public.exam_bank_size(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_exam(uuid), public.cancel_exam_registration(uuid),
  public.submit_exam_payment(uuid, text), public.verify_exam_payment(uuid, boolean, text),
  public.exam_payment_info(uuid), public.exam_window_roster(uuid), public.exam_bank_size(uuid)
  TO authenticated;

-- 8. Certificates for passed exams (issued by the runner) -----------------------
ALTER TYPE public.certificate_type ADD VALUE IF NOT EXISTS 'exam_certification';
