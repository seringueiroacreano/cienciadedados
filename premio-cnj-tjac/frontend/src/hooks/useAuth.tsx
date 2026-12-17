import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase, type User, type Session } from '@/integrations/supabase/client';

/**
 * Perfis do sistema:
 *  - administrador: josue.silva@tjac.jus.br (e quem ele vier a designar). Pode alterar e excluir dados.
 *  - avaliador: todos os demais. Consulta tudo e pode INCLUIR dados (novas ações, evidências,
 *    indicadores, eventos, observações em campos vazios). Alterações/exclusões de dados já
 *    existentes são exclusivas do administrador — regra aplicada no servidor.
 */
type AppRole = 'administrador' | 'avaliador';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  role: AppRole | null;
  isAdmin: boolean;
  /** Qualquer usuário autenticado pode incluir dados. */
  canInsert: boolean;
  mustChangePassword: boolean;
  loginError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  changePassword: (newPassword: string, currentPassword?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const DOMINIO_INSTITUCIONAL = '@tjac.jus.br';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!isMounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!isMounted) return;
      setSession(s);
      setUser(s?.user ?? null);
      setLoading(false);
    });
    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    setLoginError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized.endsWith(DOMINIO_INSTITUCIONAL)) {
      const msg = `Utilize seu e-mail institucional (${DOMINIO_INSTITUCIONAL}).`;
      setLoginError(msg);
      throw new Error(msg);
    }
    const { error } = await supabase.auth.signInWithPassword({ email: normalized, password });
    if (error) {
      setLoginError(error.message || 'Erro ao fazer login. Tente novamente.');
      throw error;
    }
  };

  const changePassword = async (newPassword: string, currentPassword?: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword, currentPassword });
    if (error) throw new Error(error.message);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  };

  const role = (user?.role as AppRole) ?? null;
  const isAdmin = role === 'administrador';

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        role,
        isAdmin,
        canInsert: !!user,
        mustChangePassword: !!user?.must_change_password,
        loginError,
        signInWithEmail,
        changePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
