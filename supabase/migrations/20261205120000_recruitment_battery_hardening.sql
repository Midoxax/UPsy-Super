-- Recruitment assessment: two fixes found in review.
--
-- 1. The best answer of 28 of the 30 vignettes was stored as option "b".
--    Options are shuffled on screen, but their ids reach the browser, so a
--    candidate reading the network traffic could pick "b" every time.
--    Re-letter each vignette's options in a fixed pseudo-random order (from
--    a hash of the vignette id) and carry the key along. Only the letters
--    change: the text, the points and the on-screen shuffle stay the same.
--    Answers already stored (one assessment was completed before this ran)
--    are re-lettered the same way first, so they keep pointing at the same
--    option and the same points.
--
-- 2. recruitment_assessment_submit accepted blank or partial answers through
--    a direct call. A blank personality item is read as 3 (the middle), so
--    an empty form looked like an average profile on the committee desk.
--    Submission now requires every questionnaire item and every vignette,
--    each with a value from its own scale.

WITH m AS (
  SELECT i.id, o ->> 'id' AS old_id,
         chr(96 + (row_number() OVER (PARTITION BY i.id ORDER BY md5(i.id || ':' || (o ->> 'id'))))::int) AS new_id
  FROM public.recruitment_sjt_items i, jsonb_array_elements(i.options) o
)
UPDATE public.recruitment_assessments a
SET sjt_answers = (SELECT jsonb_object_agg(e.key, to_jsonb(coalesce(m.new_id, e.value)))
                   FROM jsonb_each_text(a.sjt_answers) e
                   LEFT JOIN m ON m.id = e.key AND m.old_id = e.value)
WHERE a.sjt_answers <> '{}'::jsonb;

WITH m AS (
  SELECT i.id, o ->> 'id' AS old_id, o,
         chr(96 + (row_number() OVER (PARTITION BY i.id ORDER BY md5(i.id || ':' || (o ->> 'id'))))::int) AS new_id
  FROM public.recruitment_sjt_items i, jsonb_array_elements(i.options) o
), agg AS (
  SELECT m.id,
         jsonb_agg(jsonb_set(m.o, '{id}', to_jsonb(m.new_id)) ORDER BY m.new_id) AS options,
         jsonb_object_agg(m.new_id, i.key -> m.old_id) AS key
  FROM m JOIN public.recruitment_sjt_items i ON i.id = m.id
  GROUP BY m.id
)
UPDATE public.recruitment_sjt_items i
SET options = agg.options, key = agg.key
FROM agg WHERE agg.id = i.id;

CREATE OR REPLACE FUNCTION public.recruitment_assessment_submit(
  _assessment uuid, _likert jsonb, _sjt jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _scores jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.recruitment_assessments
                 WHERE id = _assessment AND user_id = auth.uid() AND completed_at IS NULL) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  -- Every questionnaire item, each within its scale: Mini-IPIP6 and the
  -- attention checks 1-5, WHO-5 0-5, K6 0-4.
  IF EXISTS (
    SELECT 1 FROM (
      SELECT 'ipip_' || g AS k, 1 AS lo, 5 AS hi FROM generate_series(1, 24) g
      UNION ALL SELECT 'att_' || g, 1, 5 FROM generate_series(1, 3) g
      UNION ALL SELECT 'who5_' || g, 0, 5 FROM generate_series(1, 5) g
      UNION ALL SELECT 'k6_' || g, 0, 4 FROM generate_series(1, 6) g
    ) req
    WHERE CASE WHEN jsonb_typeof(_likert -> req.k) = 'number'
               THEN (_likert ->> req.k)::numeric NOT IN (SELECT generate_series(req.lo, req.hi))
               ELSE true END
  ) THEN
    RAISE EXCEPTION 'incomplete questionnaire' USING ERRCODE = 'check_violation';
  END IF;

  -- Every vignette of this assessment, answered with one of its options.
  IF EXISTS (
    SELECT 1 FROM public.recruitment_assessments a
    JOIN public.recruitment_sjt_items i ON i.is_active AND (i.niche = 'core' OR i.niche = ANY (a.niches))
    WHERE a.id = _assessment AND NOT (i.key ? coalesce(_sjt ->> i.id, ''))
  ) THEN
    RAISE EXCEPTION 'incomplete vignettes' USING ERRCODE = 'check_violation';
  END IF;

  SELECT jsonb_object_agg(niche, jsonb_build_object('points', pts, 'max', mx, 'answered', n,
                                                    'pct', round(100.0 * pts / nullif(mx, 0))))
  INTO _scores
  FROM (SELECT i.niche, sum(coalesce((i.key ->> (_sjt ->> i.id))::int, 0)) AS pts,
               3 * count(*) AS mx, count(_sjt ->> i.id) AS n
        FROM public.recruitment_assessments a
        JOIN public.recruitment_sjt_items i ON i.is_active AND (i.niche = 'core' OR i.niche = ANY (a.niches))
        WHERE a.id = _assessment GROUP BY i.niche) s;
  UPDATE public.recruitment_assessments SET likert = _likert,
    sjt_answers = _sjt, sjt_scores = _scores, completed_at = now()
  WHERE id = _assessment;
  PERFORM public.notify_league_staff('Bilan de recrutement complété',
    'Un candidat a complété le bilan de recrutement. Le rapport est dans le portail de la Ligue.', '/league');
END $$;

REVOKE ALL ON FUNCTION public.recruitment_assessment_submit(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recruitment_assessment_submit(uuid, jsonb, jsonb) TO authenticated;
