-- process-email-queue ran every 5 seconds: ~17,000 cron runs a day, most of
-- them finding nothing to send. Run it once a minute instead. To keep the same
-- burst capacity, each run now sends up to 50 emails per queue instead of 10
-- (50 x 200 ms delay = ~10 s per run, well inside the function's time limit).
-- Emails, including sign-up confirmations, may now wait up to a minute.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL THEN RETURN; END IF;
  PERFORM cron.alter_job(jobid, schedule => '* * * * *')
  FROM cron.job WHERE jobname = 'process-email-queue';
END $$;

UPDATE public.email_send_state SET batch_size = 50 WHERE batch_size < 50;
