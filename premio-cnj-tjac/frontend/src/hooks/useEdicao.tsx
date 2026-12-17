import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { callGas, getEdicao, setEdicao as persistEdicao } from '@/integrations/gas/transport';
import { useAuth } from '@/hooks/useAuth';

/**
 * Edições do Prêmio CNJ de Qualidade mantidas em memória no sistema (ex.: 2024 a 2027).
 * Todas as tabelas da edição (ações, evidências, indicadores, itens do prêmio, formulário
 * prévio) são filtradas no servidor pela edição selecionada aqui.
 * Edições "encerradas" ficam somente-leitura para avaliadores.
 */
interface EdicaoContextType {
  edicao: string;
  edicoes: string[];
  ativa: string;
  encerradas: string[];
  isEncerrada: boolean;
  setEdicao: (e: string) => void;
  reload: () => Promise<void>;
}

const FALLBACK = String(new Date().getFullYear());

const EdicaoContext = createContext<EdicaoContextType | undefined>(undefined);

export function EdicaoProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [edicoes, setEdicoes] = useState<string[]>(['2024', '2025', '2026', '2027']);
  const [ativa, setAtiva] = useState<string>('2027');
  const [encerradas, setEncerradas] = useState<string[]>([]);
  const [edicao, setEdicaoState] = useState<string>(getEdicao() || '2027');

  const reload = useCallback(async () => {
    const res = await callGas('meta.edicoes');
    if (res.error || !res.data) return;
    const lista: string[] = (res.data.lista || []).map(String);
    setEdicoes(lista.length ? lista : [FALLBACK]);
    setAtiva(String(res.data.ativa || lista[lista.length - 1] || FALLBACK));
    setEncerradas((res.data.encerradas || []).map(String));
    const atual = getEdicao();
    if (!atual || !lista.includes(atual)) {
      const def = String(res.data.ativa || lista[lista.length - 1] || FALLBACK);
      persistEdicao(def);
      setEdicaoState(def);
    }
  }, []);

  useEffect(() => {
    if (!getEdicao()) persistEdicao(edicao);
  }, [edicao]);

  useEffect(() => {
    if (user) reload();
  }, [user, reload]);

  const setEdicao = (e: string) => {
    persistEdicao(e);
    setEdicaoState(e);
    queryClient.invalidateQueries();
  };

  return (
    <EdicaoContext.Provider
      value={{ edicao, edicoes, ativa, encerradas, isEncerrada: encerradas.includes(edicao), setEdicao, reload }}
    >
      {children}
    </EdicaoContext.Provider>
  );
}

export function useEdicao() {
  const ctx = useContext(EdicaoContext);
  if (!ctx) throw new Error('useEdicao deve ser usado dentro de EdicaoProvider');
  return ctx;
}
