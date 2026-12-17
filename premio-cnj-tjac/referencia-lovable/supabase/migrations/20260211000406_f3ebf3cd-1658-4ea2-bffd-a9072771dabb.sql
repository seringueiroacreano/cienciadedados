
-- Create allowed_emails table for login whitelist
CREATE TABLE public.allowed_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  added_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.allowed_emails ENABLE ROW LEVEL SECURITY;

-- Only admins can manage allowed emails
CREATE POLICY "Admins podem gerenciar emails permitidos"
  ON public.allowed_emails
  FOR ALL
  USING (has_role(auth.uid(), 'administrador'::app_role));

-- Authenticated users can check if their own email is allowed (for login validation)
CREATE POLICY "Usuários podem verificar seu próprio email"
  ON public.allowed_emails
  FOR SELECT
  USING (email = (SELECT auth.jwt()->>'email'));

-- Seed from existing profiles
INSERT INTO public.allowed_emails (email)
SELECT DISTINCT email FROM public.profiles
ON CONFLICT (email) DO NOTHING;

-- Create a function to check if email is allowed (security definer to bypass RLS)
CREATE OR REPLACE FUNCTION public.is_email_allowed(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.allowed_emails WHERE email = _email
  )
$$;
