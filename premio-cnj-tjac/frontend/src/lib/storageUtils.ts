import { supabase } from '@/integrations/supabase/client';

/**
 * Gets a signed URL for a file in the private evidencias bucket.
 * Falls back to the stored URL if it's already a full URL (legacy data).
 * @param filePathOrUrl - Either a storage file path or a legacy public URL
 * @param expiresIn - Seconds until the signed URL expires (default 15 min)
 */
export async function getEvidenciaSignedUrl(filePathOrUrl: string, expiresIn = 900): Promise<string | null> {
  // Extract file path from legacy public URLs
  let filePath = filePathOrUrl;
  if (filePathOrUrl.includes('/evidencias/')) {
    const parts = filePathOrUrl.split('/evidencias/');
    filePath = parts[parts.length - 1];
  }

  const { data, error } = await supabase.storage
    .from('evidencias')
    .createSignedUrl(filePath, expiresIn);

  if (error) {
    console.error('Erro ao gerar URL assinada:', error);
    return null;
  }

  return data.signedUrl;
}

/**
 * Extracts the storage file path from a stored URL or path.
 */
export function getEvidenciaFilePath(urlOrPath: string): string {
  if (urlOrPath.includes('/evidencias/')) {
    const parts = urlOrPath.split('/evidencias/');
    return parts[parts.length - 1];
  }
  return urlOrPath;
}
