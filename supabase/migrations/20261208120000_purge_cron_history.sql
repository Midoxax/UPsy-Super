-- pg_cron logs every run in cron.job_run_details and never deletes them.
-- process-email-queue runs every 5 seconds (~17,000 rows a day), so the log
-- reached 1.5 GB and pushed the database over the Free plan's 500 MB: on
-- 7 Dec 2026 Supabase switched it to read-only, which broke sign-up and
-- sign-in (each login writes a session). The table was truncated on 8 Dec.
--
-- Keep 2 days of history: admin_cron_status() only reads the last 24 hours.
DO $$
BEGIN
  IF to_regclass('cron.job_run_details') IS NULL THEN RETURN; END IF;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'purge-cron-history';
  PERFORM cron.schedule(
    'purge-cron-history',
    '13 * * * *',
    $job$DELETE FROM cron.job_run_details WHERE end_time < now() - interval '2 days'$job$
  );
END $$;
