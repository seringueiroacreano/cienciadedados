import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { useAuth } from '@/hooks/useAuth';
import { useSuperAdmin } from '@/hooks/useSuperAdmin';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Users, Shield, ArrowLeft, UserCheck, UserX, UserCog, Crown, KeyRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Database } from '@/integrations/supabase/types';
import { AddUsuarioDialog } from '@/components/usuarios/AddUsuarioDialog';
import { CadastroLoteDialog } from '@/components/usuarios/CadastroLoteDialog';

type AppRole = Database['public']['Enums']['app_role'];

interface UserWithRole {
  id: string;
  user_id: string;
  nome: string;
  email: string;
  unidade: string | null;
  role: AppRole | null;
  can_manage_users: boolean;
  is_principal: boolean;
  must_change_password?: boolean;
  ultimo_acesso?: string | null;
}

const roleLabels: Record<AppRole, string> = {
  administrador: 'Administrador',
  avaliador: 'Avaliador',
};

const roleColors: Record<AppRole, string> = {
  administrador: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  avaliador: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
};

export default function GerenciarUsuarios() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { isSuperAdmin, canManageUsers } = useSuperAdmin();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all users with their roles
  const { data: users, isLoading, error } = useQuery({
    queryKey: ['users-with-roles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, user_id, nome, email, unidade, must_change_password, ultimo_acesso')
        .order('nome');

      if (error) throw error;

      // Fetch roles separately
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role, can_manage_users');

      if (rolesError) throw rolesError;

      // Check which users are super admin
      const superAdminChecks = await Promise.all(
        data.map(async (p) => {
          const { data: isSA } = await supabase.rpc('is_super_admin', { _user_id: p.user_id });
          return { user_id: p.user_id, is_principal: isSA === true };
        })
      );
      const principalMap = new Map(superAdminChecks.map(c => [c.user_id, c.is_principal]));

      // Merge profiles with roles
      const rolesMap = new Map<string, { role: any; can_manage_users: boolean }>((roles as any[])?.map(r => [r.user_id, { role: r.role, can_manage_users: r.can_manage_users }] as [string, { role: any; can_manage_users: boolean }]) || []);
      
      return data.map(profile => ({
        ...profile,
        role: rolesMap.get(profile.user_id)?.role || null,
        can_manage_users: rolesMap.get(profile.user_id)?.can_manage_users || false,
        is_principal: principalMap.get(profile.user_id) || false,
      })) as UserWithRole[];
    },
    enabled: !!user && isAdmin,
  });

  // Mutation to update user role
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: AppRole }) => {
      // Check if user already has a role
      const { data: existingRole } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (existingRole) {
        // Update existing role
        const { error } = await supabase
          .from('user_roles')
          .update({ role: newRole })
          .eq('user_id', userId);
        if (error) throw error;
      } else {
        // Insert new role
        const { error } = await supabase
          .from('user_roles')
          .insert({ user_id: userId, role: newRole });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      toast({
        title: 'Sucesso',
        description: 'Perfil do usuário atualizado com sucesso.',
      });
    },
    onError: (error) => {
      console.error('Error updating role:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível atualizar o perfil do usuário.',
        variant: 'destructive',
      });
    },
  });

  // Mutation to remove user role
  const removeRoleMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      toast({
        title: 'Sucesso',
        description: 'Perfil do usuário removido.',
      });
    },
    onError: (error) => {
      console.error('Error removing role:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível remover o perfil do usuário.',
        variant: 'destructive',
      });
    },
  });

  // Mutation to toggle can_manage_users permission
  const toggleManageUsersMutation = useMutation({
    mutationFn: async ({ userId, canManage }: { userId: string; canManage: boolean }) => {
      const { error } = await supabase
        .from('user_roles')
        .update({ can_manage_users: canManage })
        .eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      toast({
        title: 'Sucesso',
        description: 'Permissão atualizada.',
      });
    },
    onError: (error) => {
      console.error('Error toggling permission:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível atualizar a permissão.',
        variant: 'destructive',
      });
    },
  });

  const resetSenhaMutation = useMutation({
    mutationFn: async (email: string) => {
      const { data, error } = await supabase.functions.invoke('reset-password', { body: { email } });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      toast({ title: 'Senha redefinida', description: 'Senha inicial 1234 restaurada; troca obrigatória no próximo acesso.' });
    },
    onError: (e: any) => toast({ title: 'Erro', description: e?.message || 'Não foi possível redefinir a senha.', variant: 'destructive' }),
  });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return (
      <MainLayout title="Acesso Negado" subtitle="Você não tem permissão para acessar esta página">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <Shield className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Acesso Restrito</h3>
              <p className="text-muted-foreground mb-4">
                Apenas administradores podem gerenciar usuários.
              </p>
              <Button asChild>
                <Link to="/configuracoes">Voltar para Configurações</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </MainLayout>
    );
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const roleCounts = users?.reduce(
    (acc, u) => {
      if (u.role) {
        acc[u.role] = (acc[u.role] || 0) + 1;
      } else {
        acc.sem_perfil = (acc.sem_perfil || 0) + 1;
      }
      return acc;
    },
    {} as Record<string, number>
  ) || {};

  return (
    <MainLayout title="Gerenciar Usuários" subtitle="Atribua perfis e gerencie permissões">
      {/* Header with back link and add button */}
      <div className="flex items-center justify-between mb-6">
        <Button variant="ghost" asChild className="gap-2">
          <Link to="/configuracoes">
            <ArrowLeft className="w-4 h-4" />
            Voltar para Configurações
          </Link>
        </Button>
        {canManageUsers && (
          <div className="flex items-center gap-2">
            <CadastroLoteDialog />
            <AddUsuarioDialog />
          </div>
        )}
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{users?.length || 0}</p>
                <p className="text-xs text-muted-foreground">Total</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900">
                <Shield className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{roleCounts.administrador || 0}</p>
                <p className="text-xs text-muted-foreground">Admins</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900">
                <UserCog className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{roleCounts.avaliador || 0}</p>
                <p className="text-xs text-muted-foreground">Avaliadores</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-800">
                <UserCheck className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-2xl font-bold">{users?.filter(u => u.must_change_password).length || 0}</p>
                <p className="text-xs text-muted-foreground">Aguardando 1º acesso</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Users table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Usuários do Sistema
          </CardTitle>
          <CardDescription>
            Atribua ou altere o perfil de acesso de cada usuário
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-9 w-40" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-8">
              <UserX className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Erro ao carregar usuários. Tente novamente.
              </p>
            </div>
          ) : users?.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Nenhum usuário cadastrado ainda.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Unidade</TableHead>
                  <TableHead>Perfil Atual</TableHead>
                  {isSuperAdmin && <TableHead>Pode Cadastrar</TableHead>}
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users?.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="w-9 h-9">
                          <AvatarFallback className="bg-primary/10 text-primary text-sm">
                            {getInitials(u.nome)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{u.nome}</span>
                          {u.is_principal && (
                            <span title="Administrador Principal">
                              <Crown className="w-4 h-4 text-amber-500" />
                            </span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.email}
                      <p className="text-[11px] mt-0.5">
                        {u.must_change_password ? 'Aguardando primeiro acesso (senha inicial)' : u.ultimo_acesso ? `Último acesso: ${new Date(u.ultimo_acesso).toLocaleString('pt-BR')}` : ''}
                      </p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.unidade || '—'}
                    </TableCell>
                    <TableCell>
                      {u.role ? (
                        <Badge className={roleColors[u.role]} variant="secondary">
                          {roleLabels[u.role]}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">
                          Sem perfil
                        </Badge>
                      )}
                    </TableCell>
                    {isSuperAdmin && (
                      <TableCell>
                        {u.role === 'administrador' && !u.is_principal ? (
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={u.can_manage_users}
                              onCheckedChange={(checked) => {
                                toggleManageUsersMutation.mutate({
                                  userId: u.user_id,
                                  canManage: checked,
                                });
                              }}
                            />
                            <span className="text-xs text-muted-foreground">
                              {u.can_manage_users ? 'Sim' : 'Não'}
                            </span>
                          </div>
                        ) : u.is_principal ? (
                          <Badge variant="outline" className="text-amber-600 border-amber-300">
                            Sempre
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Select
                          value={u.role || ''}
                          onValueChange={(value) => {
                            if (value) {
                              updateRoleMutation.mutate({
                                userId: u.user_id,
                                newRole: value as AppRole,
                              });
                            }
                          }}
                          disabled={!isSuperAdmin || u.user_id === user?.id || u.is_principal}
                        >
                          <SelectTrigger className="w-44">
                            <SelectValue placeholder="Selecionar perfil" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="avaliador">Avaliador</SelectItem>
                            <SelectItem value="administrador">Administrador</SelectItem>
                          </SelectContent>
                        </Select>
                        {isSuperAdmin && u.user_id !== user?.id && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Redefinir senha para a senha inicial (1234)"
                            className="text-muted-foreground hover:text-primary"
                            onClick={() => {
                              if (window.confirm(`Redefinir a senha de ${u.email} para a senha inicial 1234? O usuário deverá trocá-la no próximo acesso.`)) {
                                resetSenhaMutation.mutate(u.email);
                              }
                            }}
                          >
                            <KeyRound className="w-4 h-4" />
                          </Button>
                        )}
                        {isSuperAdmin && u.role && u.user_id !== user?.id && !u.is_principal && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => removeRoleMutation.mutate(u.user_id)}
                          >
                            <UserX className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                      {u.user_id === user?.id && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Você não pode alterar seu próprio perfil
                        </p>
                      )}
                      {u.is_principal && u.user_id !== user?.id && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Administrador principal
                        </p>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </MainLayout>
  );
}
