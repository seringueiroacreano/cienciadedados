-- Medida de segurança: revogar acesso de todos os usuários, mantendo apenas o administrador principal.
-- 1) Remover todos os e-mails autorizados, exceto josuemdr@gmail.com
DELETE FROM public.allowed_emails
WHERE email <> 'josuemdr@gmail.com';

-- 2) Garantir que josuemdr@gmail.com permaneça na whitelist
INSERT INTO public.allowed_emails (email)
SELECT 'josuemdr@gmail.com'
WHERE NOT EXISTS (
  SELECT 1 FROM public.allowed_emails WHERE email = 'josuemdr@gmail.com'
);

-- 3) Revogar perfis de acesso (roles) de todos, exceto do administrador principal
DELETE FROM public.user_roles
WHERE user_id IN (
  SELECT id FROM auth.users WHERE email <> 'josuemdr@gmail.com'
);