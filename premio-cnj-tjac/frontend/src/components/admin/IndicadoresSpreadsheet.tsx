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
import { 
  getReferenciaOptions, 
  getRequisitoOptions, 
  getRequisitoByReferencia,
  ARTIGOS_REQUISITOS,
  TODAS_UNIDADES,
} from '@/data/artigosRequisitos';

type EixoCNJ = 'governanca' | 'produtividade' | 'transparencia' | 'tecnologia';

interface Indicador {
  id: string;
  nome: string;
  descricao: string;
  meta: number;
  valor_atual: number;
  unidade: string;
  eixo: EixoCNJ;
  artigo: string | null;
  requisito_atual: string | null;
}

const EIXO_OPTIONS = [
  { value: 'governanca', label: 'Governança' },
  { value: 'produtividade', label: 'Produtividade' },
  { value: 'transparencia', label: 'Transparência' },
  { value: 'tecnologia', label: 'Dados e Tecnologia' },
];

export function IndicadoresSpreadsheet() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [indicadores, setIndicadores] = useState<Indicador[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterArtigo, setFilterArtigo] = useState<string>('todos');
  const [filterUnidade, setFilterUnidade] = useState<string>('todos');
  const [pendingChanges, setPendingChanges] = useState<Map<string, Partial<Indicador>>>(new Map());

  const fetchIndicadores = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('indicadores')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: 'Erro ao carregar indicadores',
        description: 'Não foi possível carregar os indicadores.',
        variant: 'destructive',
      });
    } else {
      setIndicadores(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchIndicadores();
  }, []);

  // Reset dependent filters when eixo changes
  useEffect(() => {
    setFilterArtigo('todos');
    setFilterUnidade('todos');
  }, [filterEixo]);

  const handleCellChange = (id: string, field: keyof Indicador, value: string | number) => {
    let updates: Partial<Indicador> = { [field]: value };

    // Auto-fill requisito when artigo changes
    if (field === 'artigo' && typeof value === 'string') {
      const requisito = getRequisitoByReferencia(value);
      if (requisito) {
        updates.requisito_atual = requisito;
      }
    }

    setIndicadores((prev) =>
      prev.map((ind) => (ind.id === id ? { ...ind, ...updates } : ind))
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
      supabase.from('indicadores').update(changes).eq('id', id)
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
        description: `${pendingChanges.size} registros atualizados`,
      });
      setPendingChanges(new Map());
    }
    setSaving(false);
  };

  const addNewRow = async () => {
    const selectedEixo = filterEixo !== 'todos' ? filterEixo : 'governanca';
    const artigosEixo = getReferenciaOptions(selectedEixo as any);
    const primeiroArtigo = artigosEixo[0]?.value || null;
    const requisito = primeiroArtigo ? getRequisitoByReferencia(primeiroArtigo) : null;

    const { data, error } = await supabase
      .from('indicadores')
      .insert({
        nome: 'Novo Indicador',
        descricao: 'Descrição do indicador',
        meta: 100,
        valor_atual: 0,
        unidade: '%',
        eixo: selectedEixo as EixoCNJ,
        artigo: primeiroArtigo,
        requisito_atual: requisito,
      })
      .select()
      .single();

    if (error) {
      toast({
        title: 'Erro ao criar indicador',
        description: 'Não foi possível criar o indicador.',
        variant: 'destructive',
      });
    } else if (data) {
      setIndicadores((prev) => [data, ...prev]);
      toast({ title: 'Novo indicador criado' });
    }
  };

  const deleteRow = async (id: string) => {
    const { error } = await supabase.from('indicadores').delete().eq('id', id);

    if (error) {
      toast({
        title: 'Erro ao excluir indicador',
        description: 'Não foi possível excluir o indicador.',
        variant: 'destructive',
      });
    } else {
      setIndicadores((prev) => prev.filter((i) => i.id !== id));
      setPendingChanges((prev) => {
        const newMap = new Map(prev);
        newMap.delete(id);
        return newMap;
      });
      toast({ title: 'Indicador excluído' });
    }
  };

  // Get dynamic options based on selected eixo
  const artigoOptions = filterEixo !== 'todos' 
    ? getReferenciaOptions(filterEixo as any)
    : getReferenciaOptions();
  
  const unidadeOptions = TODAS_UNIDADES.map(u => ({ value: u, label: u }));

  const filteredIndicadores = indicadores.filter((ind) => {
    const matchesSearch =
      ind.nome.toLowerCase().includes(search.toLowerCase()) ||
      ind.descricao.toLowerCase().includes(search.toLowerCase());
    const matchesEixo = filterEixo === 'todos' || ind.eixo === filterEixo;
    const matchesArtigo = filterArtigo === 'todos' || ind.artigo === filterArtigo;
    // For unidade filter, we need to check if the indicator's artigo is associated with the unidade
    const matchesUnidade = filterUnidade === 'todos' || true; // Indicadores don't have unidade directly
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
                placeholder="Buscar indicadores..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchIndicadores}>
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
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[150px]">Nome</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[200px]">Descrição</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[80px]">Meta</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[80px]">Atual</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[80px]">Unidade</th>
              <th className="px-2 py-3 text-left font-medium text-muted-foreground min-w-[60px]">%</th>
              {isAdmin && <th className="px-2 py-3 w-10"></th>}
            </tr>
          </thead>
          <tbody>
            {filteredIndicadores.map((ind, index) => {
              const percentual = ind.meta > 0 ? Math.round((ind.valor_atual / ind.meta) * 100) : 0;
              const artigoOptionsForRow = getReferenciaOptions(ind.eixo as any);
              const requisitoOptionsForRow = getRequisitoOptions(ind.eixo as any);

              return (
                <tr
                  key={ind.id}
                  className={`border-b border-border/50 hover:bg-muted/30 ${
                    pendingChanges.has(ind.id) ? 'bg-status-warning/5' : ''
                  }`}
                >
                  <td className="px-2 py-1 text-muted-foreground text-xs">{index + 1}</td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.eixo}
                      onSave={(v) => handleCellChange(ind.id, 'eixo', v)}
                      type="select"
                      options={EIXO_OPTIONS}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.artigo || ''}
                      onSave={(v) => handleCellChange(ind.id, 'artigo', v)}
                      type="select"
                      options={artigoOptionsForRow}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.requisito_atual || ''}
                      onSave={(v) => handleCellChange(ind.id, 'requisito_atual', v)}
                      type="select"
                      options={requisitoOptionsForRow}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.nome}
                      onSave={(v) => handleCellChange(ind.id, 'nome', v)}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.descricao}
                      onSave={(v) => handleCellChange(ind.id, 'descricao', v)}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.meta}
                      onSave={(v) => handleCellChange(ind.id, 'meta', v)}
                      type="number"
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.valor_atual}
                      onSave={(v) => handleCellChange(ind.id, 'valor_atual', v)}
                      type="number"
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <EditableCell
                      value={ind.unidade}
                      onSave={(v) => handleCellChange(ind.id, 'unidade', v)}
                      disabled={!isAdmin}
                    />
                  </td>
                  <td className="px-2 py-1 text-sm font-medium">
                    <span
                      className={
                        percentual >= 80
                          ? 'text-status-success'
                          : percentual >= 50
                          ? 'text-status-warning'
                          : 'text-status-danger'
                      }
                    >
                      {percentual}%
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-1 py-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => deleteRow(ind.id)}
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

        {filteredIndicadores.length === 0 && (
          <div className="p-12 text-center text-muted-foreground">
            {indicadores.length === 0 ? 'Nenhum indicador cadastrado' : 'Nenhum resultado encontrado'}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border bg-muted/30 flex justify-between items-center text-xs text-muted-foreground">
        <span>{filteredIndicadores.length} de {indicadores.length} indicadores</span>
        {pendingChanges.size > 0 && (
          <span className="text-status-warning font-medium">
            {pendingChanges.size} alterações não salvas
          </span>
        )}
      </div>
    </motion.div>
  );
}
