/**
 * Maps database/API error messages to safe, user-friendly messages.
 * Prevents leaking schema information through error toasts.
 */
export function getSafeErrorMessage(error: unknown, fallback = 'Erro ao processar solicitação. Tente novamente.'): string {
  const message = (error as any)?.message?.toLowerCase() || '';

  if (message.includes('duplicate key') || message.includes('unique') || message.includes('already exists')) {
    return 'Este registro já existe no sistema.';
  }
  if (message.includes('foreign key') || message.includes('violates foreign key')) {
    return 'Registro relacionado não encontrado.';
  }
  if (message.includes('permission') || message.includes('policy') || message.includes('row-level security')) {
    return 'Você não tem permissão para realizar esta ação.';
  }
  if (message.includes('invalid input') || message.includes('invalid value')) {
    return 'Dados inválidos fornecidos.';
  }
  if (message.includes('not found') || message.includes('no rows')) {
    return 'Registro não encontrado.';
  }
  if (message.includes('timeout') || message.includes('network')) {
    return 'Erro de conexão. Verifique sua internet e tente novamente.';
  }

  return fallback;
}
