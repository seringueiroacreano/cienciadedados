import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { EditableCell } from './EditableCell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Plus, Trash2, Save, Search, RefreshCw, Filter } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { EIXO_LABELS, STATUS_LABELS } from '@/types/cnj';
import { format } from 'date-fns';
import { 
  getReferenciaOptions, 
  getRequisitoOptions, 
  getRequisitoByReferencia,
  ARTIGOS_REQUISITOS,
  TODAS_UNIDADES,
} from '@/data/artigosRequisitos';

type EixoCNJ = 'governanca' | 'produtividade' | 'transparencia' | 'tecnologia';
type StatusAcaoType = 'planejada' | 'em_execucao' | 'concluida' | 'atrasada';

interface Acao {
  id: string;
  eixo: EixoCNJ;
  artigo: string | null;
  requisito_atual: string | null;
  descricao: string;
  unidade_responsavel: string;
  responsavel: string;
  prazo_inicial: string;
  prazo_final: string;
  status: StatusAcaoType;
  percentual_execucao: number;
  observacoes: string | null;
}

const statusOptions = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));

// Eixos válidos (sem sustentabilidade no novo modelo)
const EIXO_OPTIONS = [
  { value: 'governanca', label: 'Governança' },
  { value: 'produtividade', label: 'Produtividade' },
  { value: 'transparencia', label: 'Transparência' },
  { value: 'tecnologia', label: 'Dados e Tecnologia' },
];

export function AcoesSpreadsheet() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterArtigo, setFilterArtigo] = useState<string>('todos');
  const [filterUnidade, setFilterUnidade] = useState<string>('todos');
  const [pendingChanges, setPendingChanges] = useState<Map<string, Partial<Acao>>>(new Map());

  const fetchAcoes = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('acoes')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: 'Erro ao carregar ações',
        description: 'Não foi possível carregar as ações.',
        variant: 'destructive',
      });
    } else {
      setAcoes(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchAcoes();
  }, []);

  // Reset dependent filters when eixo changes
  useEffect(() => {
    setFilterArtigo('todos');
    setFilterUnidade('todos');
  }, [filterEixo]);

  const handleCellChange = (id: string, field: keyof Acao, value: string | number) => {
    let updates: Partial<Acao> = { [field]: value };

    // Auto-fill requisito when artigo changes
    if (field === 'artigo' && typeof value === 'string') {
      const requisito = getRequisitoByReferencia(value);
      if (requisito) {
        updates.requisito_atual = requisito;
      }
    }

    setAcoes((prev) =>
      prev.map((acao) => (acao.id === id ? { ...acao, ...updates } : acao))
    );

    setPendingChanges((prev) => {
      const newMap = new Map(prev);
      const existing = newMap.get(id) || {};
      newMap.set(id, { ...existing, ...updates });
      return newMap;
    });
  };

  const saveAllChanges = async () => {
    if (pendingChanges.size === 0) return;

    setSaving(true);
    const promises = Array.from(pendingChanges.entries()).map(([id, changes]) =>
      supabase.from('acoes').update(changes).eq('id', id)
    );

    const results = await Promise.all(promises);
    const errors = results.filter((r) => r.error);

    if (errors.length > 0) {
      toast({
        title: 'Erro ao salvar alterações',
        description: `${errors.length} alterações falharam`,
        variant: 'destructive',
      });
    } else {
      toast({
        title: 'Alterações salvas',
        description: `${pendingChanges.size} registros atualizados com sucesso`,
      });
      setPendingChanges(new Map());
    }
    setSaving(false);
  };

  const addNewRow = async () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const selectedEixo = filterEixo !== 'todos' ? filterEixo : 'governanca';
    const artigosEixo = getReferenciaOptions(selectedEixo as any);
    const primeiroArtigo = artigosEixo[0]?.value || null;
    const requisito = primeiroArtigo ? getRequisitoByReferencia(primeiroArtigo) : null;

    const { data, error } = await supabase
      .from('acoes')
      .insert({
        eixo: selectedEixo as EixoCNJ,
        criterio: '-',
        artigo: primeiroArtigo,
        requisito_atual: requisito,
        descricao: 'Nova Ação',
        unidade_responsavel: 'Unidade',
        responsavel: 'Responsável',
        prazo_inicial: today,
        prazo_final: today,
        status: 'planejada',
        percentual_execucao: 0,
      })
      .select()
      .single();

    if (error) {
      toast({
        title: 'Erro ao criar ação',
        description: 'Não foi possível criar a ação.',
        variant: 'destructive',
      });
    } else if (data) {
      setAcoes((prev) => [data, ...prev]);
      toast({ title: 'Nova ação criada' });
    }
  };

  const deleteRow = async (id: string) => {
    const { error } = await supabase.from('acoes').delete().eq('id', id);

    if (error) {
      toast({
        title: 'Erro ao excluir ação',
        description: 'Não foi possível excluir a ação.',
        variant: 'destructive',
      });
    } else {
      setAcoes((prev) => prev.filter((a) => a.id !== id));
      setPendingChanges((prev) => {
        const newMap = new Map(prev);
        newMap.delete(id);
        return newMap;
      });
      toast({ title: 'Ação excluída' });
    }
  };

  // Get dynamic options based on selected eixo
  const artigoOptions = filterEixo !== 'todos' 
    ? getReferenciaOptions(filterEixo as any)
    : getReferenciaOptions();
  
  const unidadeOptions = TODAS_UNIDADES.map(u => ({ value: u, label: u }));

  const filteredAcoes = acoes.filter((acao) => {
    const matchesSearch =
      acao.descricao.toLowerCase().includes(search.toLowerCase()) ||
      acao.responsavel.toLowerCase().includes(search.toLowerCase()) ||
      acao.unidade_responsavel.toLowerCase().includes(search.toLowerCase());
    const matchesEixo = filterEixo === 'todos' || acao.eixo === filterEixo;
    const matchesArtigo = filterArtigo === 'todos' || acao.artigo === filterArtigo;
    const matchesUnidade = filterUnidade === 'todos' || acao.unidade_responsavel === filterUnidade;
    return matchesSearch && matchesEixo && matchesArtigo && matchesUnidade;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl border border-border shadow-card overflow-hidden"
    >
      {/* Toolbar */}
      <div className="p-4 border-b border-border flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row gap-3 justify-between">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar ações..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchAcoes}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Atualizar
            </Button>
            {isAdmin && (
              <>
                <Button variant="outline" size="sm" onClick={addNewRow}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nova Linha
                </Button>
                <Button
                  size="sm"
                  onClick={saveAllChanges}
                  disabled={pendingChanges.size === 0 || saving}
                >
                  <Save className="w-4 h-4 mr-2" />
                  Salvar ({pendingChanges.size})
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap gap-2">
          <Select value={filterEixo} onValueChange={setFilterEixo}>
            <SelectTrigger className="w-full sm:w-48">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Eixo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Eixos</SelectItem>
              {EIXO_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterArtigo} onValueChange={setFilterArtigo}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Artigo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Artigos</SelectItem>
              {artigoOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterUnidade} onValueChange={setFilterUnidade}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Unidade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas as Unidades</SelectItem>
              {unidadeOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Spreadsheet */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 sticky top-0">
            <tr>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground w-10">#</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[120px]">Eixo</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[110px]">Artigo</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[180px]">Requisito</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[250px]">Descrição</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[100px]">Unidade</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[120px]">Responsável</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[110px]">Prazo Inicial</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[110px]">Prazo Final</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[120px]">Status</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[60px]">%</th>
              {isAdmin && <th className="px-2 py-3 w-10"></th>}
            </tr>
          </thead>
          <tbody>
            {filteredAcoes.map((acao, index) => {
              const artigoOptionsForRow = getReferenciaOptions(acao.eixo as any);
              const requisitoOptionsForRow = getRequisitoOptions(acao.eixo as any);
              const unidadeOptionsForRow = TODAS_UNIDADES.map(u => ({ value: u, label: u }));

              return (
                <tr
                  key={acao.id}
                  className={`border-b border-border/50 hover:bg-muted/30 ${
                    pendingChanges.has(acao.id) ? 'bg-status-warning/5' : ''
                  }`}
                >
                  <td className="px-2 py-1 text-muted-foreground text-xs">{index + 1}</td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.eixo}
                      onSave={(v) => handleCellChange(acao.id, 'eixo', v)}
                      type="select"
                      options={EIXO_OPTIONS}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.artigo || ''}
                      onSave={(v) => handleCellChange(acao.id, 'artigo', v)}
                      type="select"
                      options={artigoOptionsForRow}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.requisito_atual || ''}
                      onSave={(v) => handleCellChange(acao.id, 'requisito_atual', v)}
                      type="select"
                      options={requisitoOptionsForRow}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.descricao}
                      onSave={(v) => handleCellChange(acao.id, 'descricao', v)}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.unidade_responsavel}
                      onSave={(v) => handleCellChange(acao.id, 'unidade_responsavel', v)}
                      type="select"
                      options={unidadeOptionsForRow}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.responsavel}
                      onSave={(v) => handleCellChange(acao.id, 'responsavel', v)}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.prazo_inicial}
                      onSave={(v) => handleCellChange(acao.id, 'prazo_inicial', v)}
                      type="date"
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.prazo_final}
                      onSave={(v) => handleCellChange(acao.id, 'prazo_final', v)}
                      type="date"
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.status}
                      onSave={(v) => handleCellChange(acao.id, 'status', v)}
                      type="select"
                      options={statusOptions}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={acao.percentual_execucao}
                      onSave={(v) => handleCellChange(acao.id, 'percentual_execucao', v)}
                      type="number"
                      disabled={!isAdmin}
                    />
                  </td>
                  {isAdmin && (
                    <td className="px-1 py-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => deleteRow(acao.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredAcoes.length === 0 && (
          <div className="p-12 text-center text-muted-foreground">
            {acoes.length === 0 ? 'Nenhuma ação cadastrada' : 'Nenhum resultado encontrado'}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border bg-muted/30 flex justify-between items-center text-xs text-muted-foreground">
        <span>{filteredAcoes.length} de {acoes.length} ações</span>
        {pendingChanges.size > 0 && (
          <span className="text-status-warning font-medium">
            {pendingChanges.size} alterações não salvas
          </span>
        )}
      </div>
    </motion.div>
  );
}
