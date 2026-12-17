-- ============================================================
-- 1. Storage: ownership-scoped policies for 'cnj-attachments'
-- ============================================================
DROP POLICY IF EXISTS "Authenticated delete cnj attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated read cnj attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update cnj attachments" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload cnj attachments" ON storage.objects;

CREATE POLICY "Owners or admins read cnj attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'cnj-attachments'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'administrador')
  )
);

CREATE POLICY "Owners upload cnj attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'cnj-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Owners update cnj attachments"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'cnj-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'cnj-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Owners or admins delete cnj attachments"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'cnj-attachments'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'administrador')
  )
);

-- ============================================================
-- 2. Storage: ownership-scoped write policies for 'evidencias'
--    (SELECT stays broad: evidence is shared org-wide for viewing)
-- ============================================================
DROP POLICY IF EXISTS "Authenticated users can upload evidence" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete evidence" ON storage.objects;

CREATE POLICY "Owners upload evidence"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'evidencias'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Owners or admins update evidence"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'evidencias'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'administrador')
  )
)
WITH CHECK (
  bucket_id = 'evidencias'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'administrador')
  )
);

CREATE POLICY "Owners or admins delete evidence"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'evidencias'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR public.has_role(auth.uid(), 'administrador')
  )
);

-- ============================================================
-- 3. Harden SECURITY DEFINER function execution
--    - Revoke from anon + PUBLIC on all (no anonymous use needed)
--    - handle_new_user is trigger-only: revoke from authenticated too
--    - has_role / is_super_admin / check_is_super_admin / is_email_allowed
--      MUST keep EXECUTE for authenticated (used by RLS policies and
--      authenticated RPC calls); they only return booleans about the
--      caller and cannot leak other users' data.
-- ============================================================
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.check_is_super_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_email_allowed(text) FROM PUBLIC, anon;

-- ============================================================
-- 4. Update cron job so it authenticates with the service-role key
--    (the edge function now rejects unauthenticated callers).
-- ============================================================
SELECT cron.schedule(
  'daily-indicator-update-reminder',
  '0 11 * * *',
  $$
  SELECT net.http_post(
    url := 'https://prqongzkxqocofjtlouc.supabase.co/functions/v1/send-update-reminder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets
        WHERE name = 'email_queue_service_role_key'
      )
    ),
    body := '{"trigger":"cron"}'::jsonb
  );
  $$
);