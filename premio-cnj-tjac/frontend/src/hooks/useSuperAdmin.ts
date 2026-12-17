import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export function useSuperAdmin() {
  const { user, isAdmin } = useAuth();

  // Check if current user is the super admin via server-side function
  const { data: isSuperAdmin = false } = useQuery({
    queryKey: ['is-super-admin', user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data, error } = await supabase.rpc('check_is_super_admin');
      if (error) return false;
      return data === true;
    },
    enabled: !!user,
  });

  // Query to check if current user can manage users
  const { data: canManageUsers = false, isLoading } = useQuery({
    queryKey: ['can-manage-users', user?.id, isSuperAdmin],
    queryFn: async () => {
      if (!user) return false;
      if (isSuperAdmin) return true;

      const { data, error } = await supabase
        .from('user_roles')
        .select('can_manage_users')
        .eq('user_id', user.id)
        .single();

      if (error) return false;
      return data?.can_manage_users ?? false;
    },
    enabled: !!user && isAdmin,
  });

  return {
    isSuperAdmin,
    canManageUsers: isSuperAdmin || canManageUsers,
    isLoading,
  };
}
