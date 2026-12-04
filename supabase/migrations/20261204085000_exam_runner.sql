-- Exam runner: sitting the exam, saving answers through bad connections,
-- integrity signals, scoring, human review and the certificate.
--
--   * The server keeps the time. An attempt's deadline is fixed at start
--     (duration, or the window's end if sooner) and the page counts down to
--     it using the server's clock.
--   * Answers are saved on the device and sent with an increasing sequence
--     number; the server keeps the latest. A save that arrives late (the
--     candidate was offline) is still accepted and flagged, never refused:
--     a human decides.
--   * Integrity signals: the page reports leaving the tab, leaving full
--     screen, copy and paste, going offline; the server records the IP
--     address and country of every call, a change of IP and a second device
--     on the same attempt. Signals never fail anyone. Past a threshold
--     (exam_needs_review) the paper goes to review instead of a result.
--   * IP addresses and user agents are erased 180 days after the attempt.
--   * No webcam: images of candidates would need their explicit consent and
--     a declaration to the CNDP (law 09-08).

-- 1. Attempt state ------------------------------------------------------------------
ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS answers_seq integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS session_key uuid,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS start_ip text,
  ADD COLUMN IF NOT EXISTS last_ip text,
  ADD COLUMN IF NOT EXISTS country text,
  ADD COLUMN IF NOT EXISTS user_agent text;

CREATE TABLE IF NOT EXISTS public.exam_integrity_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  attempt_id uuid NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN (
    -- reported by the page
    'tab_hidden', 'window_blur', 'fullscreen_exit', 'copy', 'paste', 'offline', 'online', 'resume',
    -- seen by the server
    'start', 'submit', 'ip_change', 'dual_session', 'late_sync', 'expired')),
  severity text NOT NULL CHECK (severity IN ('info', 'flag')),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip text,
  client_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exam_integrity_events_attempt_idx
  ON public.exam_integrity_events (attempt_id, created_at);
ALTER TABLE public.exam_integrity_events ENABLE ROW LEVEL SECURITY;
-- No policies: read through exam_attempt_events() only.
REVOKE ALL ON public.exam_integrity_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.exam_integrity_events TO service_role;

-- 2. Helpers (internal) ---------------------------------------------------------------
-- Caller's IP, country and browser, from the request headers.
CREATE OR REPLACE FUNCTION public.exam_request_meta() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'ip', nullif(btrim(split_part(coalesce(h->>'cf-connecting-ip', h->>'x-real-ip',
                                           h->>'x-forwarded-for', ''), ',', 1)), ''),
    'country', nullif(upper(h->>'cf-ipcountry'), ''),
    'ua', left(h->>'user-agent', 300))
  FROM (SELECT coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb AS h) s;
$$;

CREATE OR REPLACE FUNCTION public.exam_event_severity(_kind text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN _kind IN ('tab_hidden', 'fullscreen_exit', 'copy', 'paste',
                             'ip_change', 'dual_session', 'late_sync')
              THEN 'flag' ELSE 'info' END;
$$;

CREATE OR REPLACE FUNCTION public.exam_log(_attempt uuid, _kind text, _detail jsonb DEFAULT '{}'::jsonb,
                                           _client_at timestamptz DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.exam_integrity_events (attempt_id, kind, severity, detail, ip, client_at)
  VALUES (_attempt, _kind, public.exam_event_severity(_kind), coalesce(_detail, '{}'::jsonb),
          public.exam_request_meta()->>'ip', _client_at);
$$;

-- When a paper goes to a human instead of a result: any change of IP,
-- second device or paste; or three or more other flags.
CREATE OR REPLACE FUNCTION public.exam_needs_review(_attempt uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.exam_integrity_events
                  WHERE attempt_id = _attempt AND kind IN ('ip_change', 'dual_session', 'paste'))
      OR (SELECT count(*) FROM public.exam_integrity_events
           WHERE attempt_id = _attempt AND severity = 'flag') >= 3;
$$;

-- Record where a call comes from: a new IP, or another device holding the
-- attempt in the last two minutes, is logged once per five minutes.
CREATE OR REPLACE FUNCTION public.exam_touch(_attempt uuid, _session uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.exam_attempts; m jsonb := public.exam_request_meta();
BEGIN
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt;
  IF _session IS NOT NULL AND a.session_key IS NOT NULL AND _session <> a.session_key
     AND a.last_seen_at > now() - interval '2 minutes'
     AND NOT EXISTS (SELECT 1 FROM public.exam_integrity_events
                      WHERE attempt_id = _attempt AND kind = 'dual_session'
                        AND created_at > now() - interval '5 minutes') THEN
    PERFORM public.exam_log(_attempt, 'dual_session', jsonb_build_object('ua', m->>'ua'));
  END IF;
  IF m->>'ip' IS NOT NULL AND a.last_ip IS NOT NULL AND m->>'ip' <> a.last_ip
     AND NOT EXISTS (SELECT 1 FROM public.exam_integrity_events
                      WHERE attempt_id = _attempt AND kind = 'ip_change'
                        AND detail->>'to' = m->>'ip' AND created_at > now() - interval '5 minutes') THEN
    PERFORM public.exam_log(_attempt, 'ip_change',
      jsonb_build_object('from', a.last_ip, 'to', m->>'ip', 'country', m->>'country'));
  END IF;
  UPDATE public.exam_attempts
     SET last_seen_at = now(),
         session_key = coalesce(_session, session_key),
         start_ip = coalesce(start_ip, m->>'ip'),
         last_ip = coalesce(m->>'ip', last_ip),
         country = coalesce(m->>'country', country),
         user_agent = coalesce(user_agent, m->>'ua')
   WHERE id = _attempt;
END $$;

-- Only the drawn questions, each with an array of option ids.
CREATE OR REPLACE FUNCTION public.exam_clean_answers(_answers jsonb, _ids uuid[]) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb)
  FROM jsonb_each(CASE WHEN jsonb_typeof(_answers) = 'object' THEN _answers ELSE '{}'::jsonb END) e(k, v)
  WHERE k ~ '^[0-9a-f-]{36}$' AND k::uuid = ANY (_ids)
    AND jsonb_typeof(v) = 'array' AND jsonb_array_length(v) <= 8
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v) x
                     WHERE jsonb_typeof(x) <> 'string' OR length(x #>> '{}') > 8);
$$;

-- Score: a question counts when the chosen options are exactly the right ones.
CREATE OR REPLACE FUNCTION public.exam_score(_attempt uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN coalesce(sum(q.points), 0) = 0 THEN 0 ELSE round(100.0 *
    coalesce(sum(q.points) FILTER (WHERE
      (SELECT coalesce(array_agg(x ORDER BY x), '{}') FROM jsonb_array_elements_text(
         coalesce(a.answers -> q.id::text, '[]'::jsonb)) x)
      = (SELECT array_agg(c ORDER BY c) FROM unnest(q.correct) c)), 0)
    / sum(q.points), 2) END
  FROM public.exam_attempts a
  JOIN public.exam_questions q ON q.id = ANY (a.question_ids)
  WHERE a.id = _attempt;
$$;

CREATE OR REPLACE FUNCTION public.exam_issue_certificate(_attempt uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.exam_attempts; e public.exams; w public.exam_windows; _cert uuid; _name text;
BEGIN
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt;
  IF a.status <> 'passed' THEN RETURN NULL; END IF;
  IF a.certificate_id IS NOT NULL THEN RETURN a.certificate_id; END IF;
  SELECT * INTO e FROM public.exams WHERE id = a.exam_id;
  SELECT w2.* INTO w FROM public.exam_windows w2
    JOIN public.exam_registrations r ON r.window_id = w2.id WHERE r.id = a.registration_id;
  SELECT coalesce(nullif(btrim(p.full_name), ''), u.email) INTO _name
    FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id WHERE u.id = a.user_id;
  INSERT INTO public.certificates (user_id, certificate_type, title, description,
                                   recipient_name, reference_id, issued_at, metadata)
  VALUES (a.user_id, 'exam_certification', e.title,
          'Examen de certification réussi le '
            || to_char(a.submitted_at AT TIME ZONE 'Africa/Casablanca', 'DD/MM/YYYY')
            || ' (' || trim(to_char(a.score_pct, 'FM990.##')) || ' %, seuil '
            || trim(to_char(e.pass_mark_pct, 'FM990.##')) || ' %)'
            || coalesce(' · ' || e.cpd_hours || ' h de formation continue', ''),
          coalesce(_name, 'Candidat U.Psy'), e.id, now(),
          jsonb_build_object('score_pct', a.score_pct, 'pass_mark_pct', e.pass_mark_pct,
            'organizer', e.organizer, 'exam_slug', e.slug, 'window', w.label,
            'sat_on', a.submitted_at, 'cpd_hours', e.cpd_hours,
            'validity_months', e.validity_months,
            'expires_at', CASE WHEN e.validity_months IS NOT NULL
                               THEN now() + make_interval(months => e.validity_months) END))
  ON CONFLICT (user_id, certificate_type, reference_id) DO UPDATE
    SET issued_at = now(), description = EXCLUDED.description, metadata = EXCLUDED.metadata,
        recipient_name = EXCLUDED.recipient_name
  RETURNING id INTO _cert;
  UPDATE public.exam_attempts SET certificate_id = _cert WHERE id = _attempt;
  RETURN _cert;
END $$;

-- Who may watch a session and review papers: admins; League reviewers for
-- League exams.
CREATE OR REPLACE FUNCTION public.exam_can_monitor(_uid uuid, _exam uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_uid, 'admin')
      OR (public.is_league_reviewer(_uid)
          AND EXISTS (SELECT 1 FROM public.exams WHERE id = _exam AND organizer = 'lsspm'));
$$;

-- Tell whoever reviews this exam that a paper waits.
CREATE OR REPLACE FUNCTION public.exam_alert_reviewers(_exam uuid, _window uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.exams; _r uuid;
BEGIN
  SELECT * INTO e FROM public.exams WHERE id = _exam;
  IF e.organizer = 'lsspm' THEN
    FOR _r IN SELECT DISTINCT ur.user_id FROM public.user_roles ur
               WHERE ur.role = 'league' AND public.is_league_reviewer(ur.user_id) LOOP
      PERFORM public.notify_user(_r, 'league_training', 'Copie d''examen à relire',
        'Des signaux d''intégrité ont été relevés pendant : ' || e.title || '.', '/inbox', true);
    END LOOP;
  ELSE
    PERFORM public.notify_admins('Copie d''examen à relire',
      'Des signaux d''intégrité ont été relevés pendant : ' || e.title || '.', '/inbox');
  END IF;
END $$;

-- Close an attempt: score it, then a result, or a review when the signals
-- call for one.
CREATE OR REPLACE FUNCTION public.exam_finalize(_attempt uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.exam_attempts; e public.exams; _score numeric; _status text; _window uuid;
BEGIN
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt FOR UPDATE;
  IF a.status <> 'in_progress' THEN RETURN; END IF;
  SELECT * INTO e FROM public.exams WHERE id = a.exam_id;
  _score := public.exam_score(_attempt);
  _status := CASE WHEN public.exam_needs_review(_attempt) THEN 'under_review'
                  WHEN _score >= e.pass_mark_pct THEN 'passed' ELSE 'failed' END;
  UPDATE public.exam_attempts
     SET status = _status, score_pct = _score, submitted_at = coalesce(submitted_at, now())
   WHERE id = _attempt;
  SELECT window_id INTO _window FROM public.exam_registrations WHERE id = a.registration_id;
  IF _status = 'under_review' THEN
    PERFORM public.exam_alert_reviewers(e.id, _window);
    PERFORM public.notify_user(a.user_id, public.webinar_notice_type(e.organizer),
      'Copie reçue : ' || e.title,
      'Votre copie est bien enregistrée. Elle est relue par l''équipe pédagogique ; le résultat vous sera communiqué.',
      '/exams', true);
  ELSIF _status = 'passed' THEN
    PERFORM public.exam_issue_certificate(_attempt);
    PERFORM public.notify_user(a.user_id, public.webinar_notice_type(e.organizer),
      'Examen réussi : ' || e.title,
      'Félicitations : ' || trim(to_char(_score, 'FM990.##')) || ' %. Votre certificat est disponible.',
      '/exams', true);
  ELSE
    PERFORM public.notify_user(a.user_id, public.webinar_notice_type(e.organizer),
      'Résultat : ' || e.title,
      'Score : ' || trim(to_char(_score, 'FM990.##')) || ' % (seuil ' || trim(to_char(e.pass_mark_pct, 'FM990.##'))
      || ' %). Vous pouvez vous réinscrire à une prochaine session s''il vous reste une tentative.',
      '/exams', true);
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.exam_request_meta(), public.exam_log(uuid, text, jsonb, timestamptz),
  public.exam_needs_review(uuid), public.exam_touch(uuid, uuid), public.exam_score(uuid),
  public.exam_issue_certificate(uuid), public.exam_can_monitor(uuid, uuid),
  public.exam_alert_reviewers(uuid, uuid), public.exam_finalize(uuid)
  FROM PUBLIC, anon, authenticated;

-- 3. What the page gets ------------------------------------------------------------------
-- Questions without the answer key, in draw order; the result once closed
-- (the score is held back while a review is open).
CREATE OR REPLACE FUNCTION public.exam_attempt_payload(_attempt uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'attempt_id', a.id, 'registration_id', a.registration_id, 'status', a.status,
    'started_at', a.started_at, 'deadline_at', a.deadline_at, 'submitted_at', a.submitted_at,
    'server_now', now(), 'answers', a.answers, 'answers_seq', a.answers_seq,
    'exam', jsonb_build_object('id', e.id, 'title', e.title, 'title_ar', e.title_ar,
      'title_en', e.title_en, 'organizer', e.organizer, 'pass_mark_pct', e.pass_mark_pct,
      'duration_minutes', e.duration_minutes),
    'score_pct', CASE WHEN a.status IN ('passed', 'failed') THEN a.score_pct END,
    'certificate', (SELECT jsonb_build_object('id', c.id, 'number', c.certificate_number)
                    FROM public.certificates c WHERE c.id = a.certificate_id),
    'attempts_left', greatest(0, e.max_attempts - (SELECT count(*) FROM public.exam_attempts x
                                                   WHERE x.exam_id = e.id AND x.user_id = a.user_id)),
    'questions', CASE WHEN a.status = 'in_progress' THEN (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
               'id', q.id, 'kind', q.kind, 'section', q.section, 'points', q.points,
               'prompt', q.prompt, 'prompt_ar', q.prompt_ar, 'prompt_en', q.prompt_en,
               'options', q.options) ORDER BY o.n), '[]'::jsonb)
      FROM unnest(a.question_ids) WITH ORDINALITY o(id, n)
      JOIN public.exam_questions q ON q.id = o.id) ELSE '[]'::jsonb END)
  FROM public.exam_attempts a JOIN public.exams e ON e.id = a.exam_id
  WHERE a.id = _attempt;
$$;
REVOKE ALL ON FUNCTION public.exam_attempt_payload(uuid) FROM PUBLIC, anon, authenticated;

-- 4. Candidate calls -------------------------------------------------------------------------
-- Start, or resume, the attempt for a paid registration inside its window.
CREATE OR REPLACE FUNCTION public.exam_start(_registration uuid, _session uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.exam_registrations; w public.exam_windows; e public.exams; a public.exam_attempts;
  _ids uuid[]; _used integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'sign in required'; END IF;
  SELECT * INTO r FROM public.exam_registrations
   WHERE id = _registration AND user_id = auth.uid() AND cancelled_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;

  SELECT * INTO a FROM public.exam_attempts WHERE registration_id = _registration;
  IF FOUND THEN
    IF a.status = 'in_progress' AND now() >= a.deadline_at + interval '2 minutes' THEN
      PERFORM public.exam_log(a.id, 'expired');
      PERFORM public.exam_finalize(a.id);
    ELSIF a.status = 'in_progress' THEN
      PERFORM public.exam_log(a.id, 'resume');
      PERFORM public.exam_touch(a.id, _session);
    END IF;
    RETURN public.exam_attempt_payload(a.id);
  END IF;

  IF r.payment_status NOT IN ('none', 'verified') THEN RAISE EXCEPTION 'payment pending'; END IF;
  SELECT * INTO w FROM public.exam_windows WHERE id = r.window_id;
  IF now() < w.opens_at THEN RAISE EXCEPTION 'window not open'; END IF;
  IF now() >= w.closes_at THEN RAISE EXCEPTION 'window closed'; END IF;
  SELECT * INTO e FROM public.exams WHERE id = r.exam_id;
  SELECT count(*) INTO _used FROM public.exam_attempts WHERE exam_id = e.id AND user_id = auth.uid();
  IF _used >= e.max_attempts THEN RAISE EXCEPTION 'no attempt left'; END IF;

  SELECT array_agg(id) INTO _ids FROM (
    SELECT id FROM public.exam_questions WHERE exam_id = e.id AND is_active AND pool = 'exam'
     ORDER BY random() LIMIT e.question_count) s;
  IF coalesce(array_length(_ids, 1), 0) < e.question_count THEN
    RAISE EXCEPTION 'question bank incomplete';
  END IF;

  INSERT INTO public.exam_attempts (registration_id, exam_id, user_id, deadline_at, question_ids)
  VALUES (r.id, e.id, auth.uid(),
          least(now() + make_interval(mins => e.duration_minutes), w.closes_at), _ids)
  RETURNING * INTO a;
  PERFORM public.exam_log(a.id, 'start');
  PERFORM public.exam_touch(a.id, _session);
  RETURN public.exam_attempt_payload(a.id);
END $$;

-- Save answers. The latest sequence wins; a save after the deadline (plus
-- two minutes for the network) is kept and flagged for the reviewer.
CREATE OR REPLACE FUNCTION public.exam_save(_attempt uuid, _answers jsonb, _seq integer,
                                            _session uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.exam_attempts;
BEGIN
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF a.status = 'in_progress' THEN
    IF _seq > a.answers_seq THEN
      UPDATE public.exam_attempts
         SET answers = public.exam_clean_answers(_answers, a.question_ids), answers_seq = _seq
       WHERE id = _attempt;
      IF now() > a.deadline_at + interval '2 minutes'
         AND NOT EXISTS (SELECT 1 FROM public.exam_integrity_events
                          WHERE attempt_id = _attempt AND kind = 'late_sync'
                            AND created_at > now() - interval '1 minute') THEN
        PERFORM public.exam_log(_attempt, 'late_sync',
          jsonb_build_object('seconds_late', extract(epoch FROM now() - a.deadline_at)::int));
      END IF;
    END IF;
    PERFORM public.exam_touch(_attempt, _session);
  END IF;
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt;
  RETURN jsonb_build_object('status', a.status, 'answers_seq', a.answers_seq,
                            'deadline_at', a.deadline_at, 'server_now', now());
END $$;

-- Signals reported by the page, in batches (queued while offline).
CREATE OR REPLACE FUNCTION public.exam_events(_attempt uuid, _events jsonb, _session uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.exam_attempts; ev jsonb; _n integer;
BEGIN
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  -- Late batches are welcome for a while after the end; a flood is not.
  IF a.submitted_at IS NOT NULL AND a.submitted_at < now() - interval '1 hour' THEN RETURN; END IF;
  SELECT count(*) INTO _n FROM public.exam_integrity_events WHERE attempt_id = _attempt;
  FOR ev IN SELECT value FROM jsonb_array_elements(
              CASE WHEN jsonb_typeof(_events) = 'array' THEN _events ELSE '[]'::jsonb END) LIMIT 50 LOOP
    EXIT WHEN _n >= 500;
    CONTINUE WHEN ev->>'kind' NOT IN ('tab_hidden', 'window_blur', 'fullscreen_exit', 'copy',
                                      'paste', 'offline', 'online');
    INSERT INTO public.exam_integrity_events (attempt_id, kind, severity, detail, ip, client_at)
    VALUES (_attempt, ev->>'kind', public.exam_event_severity(ev->>'kind'),
            CASE WHEN jsonb_typeof(ev->'detail') = 'object' AND length((ev->'detail')::text) <= 500
                 THEN ev->'detail' ELSE '{}'::jsonb END,
            public.exam_request_meta()->>'ip',
            CASE WHEN ev->>'at' ~ '^\d{4}-\d{2}-\d{2}T' THEN (ev->>'at')::timestamptz END);
    _n := _n + 1;
  END LOOP;
  IF a.status = 'in_progress' THEN PERFORM public.exam_touch(_attempt, _session); END IF;
END $$;

-- Hand in: last save, then the result.
CREATE OR REPLACE FUNCTION public.exam_submit(_attempt uuid, _answers jsonb, _seq integer,
                                              _session uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.exam_save(_attempt, _answers, _seq, _session);
  IF EXISTS (SELECT 1 FROM public.exam_attempts WHERE id = _attempt AND status = 'in_progress') THEN
    PERFORM public.exam_log(_attempt, 'submit');
    PERFORM public.exam_finalize(_attempt);
  END IF;
  RETURN public.exam_attempt_payload(_attempt);
END $$;

REVOKE ALL ON FUNCTION public.exam_start(uuid, uuid), public.exam_save(uuid, jsonb, integer, uuid),
  public.exam_events(uuid, jsonb, uuid), public.exam_submit(uuid, jsonb, integer, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exam_start(uuid, uuid), public.exam_save(uuid, jsonb, integer, uuid),
  public.exam_events(uuid, jsonb, uuid), public.exam_submit(uuid, jsonb, integer, uuid)
  TO authenticated;

-- 5. Monitoring room and review -----------------------------------------------------------------
-- Everyone in a session, live: progress, time left, connection, where they
-- connect from, and the signals so far.
CREATE OR REPLACE FUNCTION public.exam_room(_window uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.exam_windows;
BEGIN
  SELECT * INTO w FROM public.exam_windows WHERE id = _window;
  IF NOT FOUND OR NOT public.exam_can_monitor(auth.uid(), w.exam_id) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'server_now', now(),
    'window', jsonb_build_object('id', w.id, 'label', w.label, 'opens_at', w.opens_at,
                                 'closes_at', w.closes_at),
    'exam', (SELECT jsonb_build_object('id', e.id, 'title', e.title, 'organizer', e.organizer,
                                       'pass_mark_pct', e.pass_mark_pct)
             FROM public.exams e WHERE e.id = w.exam_id),
    'candidates', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'registration_id', r.id, 'attempt_id', a.id,
        'name', coalesce(p.full_name, u.email), 'email', u.email,
        'payment_status', r.payment_status,
        'status', coalesce(a.status, 'not_started'),
        'started_at', a.started_at, 'deadline_at', a.deadline_at, 'submitted_at', a.submitted_at,
        'answered', (SELECT count(*) FROM jsonb_each(coalesce(a.answers, '{}'::jsonb)) x
                      WHERE jsonb_array_length(x.value) > 0),
        'total', coalesce(array_length(a.question_ids, 1), 0),
        'last_seen_at', a.last_seen_at,
        'ip', a.last_ip, 'start_ip', a.start_ip, 'country', a.country, 'user_agent', a.user_agent,
        'score_pct', a.score_pct,
        'flags', (SELECT count(*) FROM public.exam_integrity_events ev
                   WHERE ev.attempt_id = a.id AND ev.severity = 'flag'),
        'signals', (SELECT coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) FROM (
                      SELECT ev.kind, count(*) n FROM public.exam_integrity_events ev
                       WHERE ev.attempt_id = a.id GROUP BY ev.kind) s))
        ORDER BY coalesce(p.full_name, u.email))
      FROM public.exam_registrations r
      LEFT JOIN public.exam_attempts a ON a.registration_id = r.id
      LEFT JOIN public.profiles p ON p.id = r.user_id
      LEFT JOIN auth.users u ON u.id = r.user_id
      WHERE r.window_id = _window AND r.cancelled_at IS NULL), '[]'::jsonb));
END $$;

-- One paper's timeline of signals.
CREATE OR REPLACE FUNCTION public.exam_attempt_events(_attempt uuid)
RETURNS TABLE (kind text, severity text, detail jsonb, ip text, client_at timestamptz, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _exam uuid;
BEGIN
  SELECT exam_id INTO _exam FROM public.exam_attempts WHERE id = _attempt;
  IF _exam IS NULL OR NOT public.exam_can_monitor(auth.uid(), _exam) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT ev.kind, ev.severity, ev.detail, ev.ip, ev.client_at, ev.created_at
    FROM public.exam_integrity_events ev WHERE ev.attempt_id = _attempt ORDER BY ev.created_at;
END $$;

-- A human closes a review: validate (the score decides, certificate if
-- passed) or void the attempt (a reason is required and sent).
CREATE OR REPLACE FUNCTION public.exam_review(_attempt uuid, _validate boolean, _note text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.exam_attempts; e public.exams; _status text;
BEGIN
  SELECT * INTO a FROM public.exam_attempts WHERE id = _attempt FOR UPDATE;
  IF NOT FOUND OR NOT public.exam_can_monitor(auth.uid(), a.exam_id) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF a.status <> 'under_review' THEN RAISE EXCEPTION 'not under review'; END IF;
  IF NOT _validate AND length(btrim(coalesce(_note, ''))) < 3 THEN RAISE EXCEPTION 'reason required'; END IF;
  SELECT * INTO e FROM public.exams WHERE id = a.exam_id;
  _status := CASE WHEN NOT _validate THEN 'voided'
                  WHEN a.score_pct >= e.pass_mark_pct THEN 'passed' ELSE 'failed' END;
  UPDATE public.exam_attempts
     SET status = _status, reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = nullif(left(btrim(coalesce(_note, '')), 1000), '')
   WHERE id = _attempt;
  IF _status = 'passed' THEN PERFORM public.exam_issue_certificate(_attempt); END IF;
  PERFORM public.notify_user(a.user_id, public.webinar_notice_type(e.organizer),
    CASE _status WHEN 'passed' THEN 'Examen réussi : ' WHEN 'failed' THEN 'Résultat : '
                 ELSE 'Tentative annulée : ' END || e.title,
    CASE _status
      WHEN 'passed' THEN 'Après relecture : ' || trim(to_char(a.score_pct, 'FM990.##'))
                         || ' %. Votre certificat est disponible.'
      WHEN 'failed' THEN 'Après relecture : ' || trim(to_char(a.score_pct, 'FM990.##')) || ' % (seuil '
                         || trim(to_char(e.pass_mark_pct, 'FM990.##')) || ' %).'
      ELSE 'Après relecture, la tentative n''a pas été retenue : ' || btrim(_note)
           || '. Écrivez-nous à contact@upsy.ma pour en parler.' END,
    '/exams', true);
  RETURN _status;
END $$;

REVOKE ALL ON FUNCTION public.exam_room(uuid), public.exam_attempt_events(uuid),
  public.exam_review(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exam_room(uuid), public.exam_attempt_events(uuid),
  public.exam_review(uuid, boolean, text) TO authenticated;

-- 6. Housekeeping -----------------------------------------------------------------------------------
-- Close attempts left open 30 minutes past their deadline (time for an
-- offline candidate to reconnect), and erase network data after 180 days.
CREATE OR REPLACE FUNCTION public.exam_tick() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid; _n integer := 0;
BEGIN
  FOR _id IN SELECT id FROM public.exam_attempts
              WHERE status = 'in_progress' AND deadline_at < now() - interval '30 minutes' LOOP
    PERFORM public.exam_log(_id, 'expired');
    PERFORM public.exam_finalize(_id);
    _n := _n + 1;
  END LOOP;
  UPDATE public.exam_attempts SET start_ip = NULL, last_ip = NULL, user_agent = NULL
   WHERE submitted_at < now() - interval '180 days'
     AND (start_ip IS NOT NULL OR last_ip IS NOT NULL OR user_agent IS NOT NULL);
  UPDATE public.exam_integrity_events SET ip = NULL, detail = detail - 'from' - 'to' - 'ua'
   WHERE created_at < now() - interval '180 days' AND (ip IS NOT NULL OR detail ?| ARRAY['from', 'to', 'ua']);
  RETURN _n;
END $$;
REVOKE ALL ON FUNCTION public.exam_tick() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.exam_tick() TO service_role;

DO $$
BEGIN
  IF to_regnamespace('cron') IS NULL THEN RETURN; END IF;
  PERFORM cron.schedule('exam-tick', '*/5 * * * *', 'SELECT public.exam_tick();');
END $$;
