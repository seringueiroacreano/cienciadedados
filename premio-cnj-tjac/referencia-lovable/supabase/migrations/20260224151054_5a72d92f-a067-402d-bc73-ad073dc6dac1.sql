-- 1. Make evidencias bucket private
UPDATE storage.buckets SET public = false WHERE id = 'evidencias';

-- 2. Remove the user SELECT policy on allowed_emails (verification uses RPC)
DROP POLICY IF EXISTS "Usuários podem verificar seu próprio email" ON public.allowed_emails;
