import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export interface NotificationSettings {
  alertas_prazo: boolean;
  acoes_atrasadas: boolean;
  evidencias_pendentes: boolean;
  email_resumo_semanal: boolean;
}

export interface GeneralSettings {
  tribunal_name: string;
  ano_premio: string;
  dias_alerta_prazo: number;
}

export function useSystemSettings() {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['system-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('system_settings')
        .select('*');

      if (error) throw error;

      const map: Record<string, any> = {};
      (data as any[]).forEach((row: any) => {
        map[row.key] = row.value;
      });

      return {
        general: (map.general || {
          tribunal_name: 'Tribunal de Justiça do Estado do Acre',
          ano_premio: '2026',
          dias_alerta_prazo: 5,
        }) as GeneralSettings,
        notifications: (map.notifications || {
          alertas_prazo: true,
          acoes_atrasadas: true,
          evidencias_pendentes: true,
          email_resumo_semanal: false,
        }) as NotificationSettings,
      };
    },
    enabled: !!user,
  });

  const updateSetting = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: any }) => {
      const { error } = await supabase
        .from('system_settings')
        .update({ value, updated_at: new Date().toISOString(), updated_by: user?.id })
        .eq('key', key);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
    },
  });

  return {
    settings,
    isLoading,
    updateSetting,
    isAdmin,
  };
}
