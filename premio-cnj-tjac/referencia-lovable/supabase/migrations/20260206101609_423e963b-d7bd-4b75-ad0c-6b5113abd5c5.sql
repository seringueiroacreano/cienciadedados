-- Create storage bucket for evidence files
INSERT INTO storage.buckets (id, name, public)
VALUES ('evidencias', 'evidencias', true);

-- Allow authenticated users to upload files to the bucket
CREATE POLICY "Authenticated users can upload evidence"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'evidencias');

-- Allow authenticated users to view evidence files
CREATE POLICY "Authenticated users can view evidence"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'evidencias');

-- Allow admins to delete evidence files
CREATE POLICY "Admins can delete evidence"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'evidencias' AND public.has_role(auth.uid(), 'administrador'));

-- Update RLS policy for evidencias table to allow gestor_unidade to insert
CREATE POLICY "Gestores podem inserir evidências"
ON public.evidencias
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'administrador') OR 
  public.has_role(auth.uid(), 'gestor_unidade')
);