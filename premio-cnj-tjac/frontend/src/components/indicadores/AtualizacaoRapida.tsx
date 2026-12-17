import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EIXO_LABELS, EixoCNJ } from '@/types/cnj';
import { useAuth } from '@/hooks/useAuth';
import {
  ExternalLink, Save, Loader2, CheckCircle2, RefreshCw, Search, Filter,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

interface IndicadorRow {
  id: string;
  nome: string;
  valor_atual: number;
  meta: number;
  unidade: string;
  eixo: EixoCNJ;
  polaridade: string;
  painel_url: string | null;
}

export default function AtualizacaoRapida() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [editedValues, setEditedValues] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEixo, setFilterEixo] = useState('todos');

  const { data: indicadores = [], isLoading } = useQuery({
    queryKey: ['indicadores-update'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('indicadores')
        .select('id, nome, valor_atual, meta, unidade, eixo, polaridade, painel_url')
        .order('eixo')
        .order('nome');
      if (error) throw error;
      return data as IndicadorRow[];
    },
  });

  const filtered = indicadores.filter(i => {
    const matchSearch = !searchTerm || i.nome.toLowerCase().includes(searchTerm.toLowerCase());
    const matchEixo = filterEixo === 'todos' || i.eixo === filterEixo;
    return matchSearch && matchEixo;
  });

  const handleValueChange = (id: string, value: string) => {
    const num = parseFloat(value);
    if (!isNaN(num)) {
      setEditedValues(prev => ({ ...prev, [id]: num }));
    }
  };

  const handleSaveAll = async () => {
    const entries = Object.entries(editedValues);
    if (entries.length === 0) {
      toast.info('Nenhuma alteração para salvar.');
      return;
    }
    setSaving(true);
    try {
      const promises = entries.map(([id, valor]) =>
        supabase.from('indicadores').update({ valor_atual: valor }).eq('id', id)
      );
      const results = await Promise.all(promises);
      const errors = results.filter(r => r.error);
      if (errors.length > 0) throw new Error(`${errors.length} erros`);

      toast.success(`${entries.length} indicador(es) atualizado(s) com sucesso!`);
      setEditedValues({});
      queryClient.invalidateQueries({ queryKey: ['indicadores-update'] });
      queryClient.invalidateQueries({ queryKey: ['indicadores-page'] });
      queryClient.invalidateQueries({ queryKey: ['indicadores-dashboard'] });
    } catch (err) {
      toast.error('Erro ao salvar indicadores.');
    } finally {
      setSaving(false);
    }
  };

  const changedCount = Object.keys(editedValues).length;

  if (!isAdmin) return null;

  return (
    <Card className="border-0 shadow-card bg-card">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary" />
            Atualização Rápida de Indicadores
          </CardTitle>
          <div className="flex items-center gap-2">
            {changedCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {changedCount} alteração(ões)
              </Badge>
            )}
            <Button
              onClick={handleSaveAll}
              disabled={changedCount === 0 || saving}
              size="sm"
              className="gap-2 rounded-xl"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Salvar Todos
            </Button>
          </div>
        </div>
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2 mt-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar indicador..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-9 h-9 rounded-xl text-sm"
            />
          </div>
          <Select value={filterEixo} onValueChange={setFilterEixo}>
            <SelectTrigger className="w-[180px] h-9 rounded-xl text-sm">
              <SelectValue placeholder="Filtrar por eixo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Eixos</SelectItem>
              {Object.entries(EIXO_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="border border-border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left px-4 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Indicador</th>
                  <th className="text-center px-3 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wider w-24">Eixo</th>
                  <th className="text-center px-3 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wider w-20">Meta</th>
                  <th className="text-center px-3 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wider w-32">Valor Atual</th>
                  <th className="text-center px-3 py-2.5 font-semibold text-muted-foreground text-xs uppercase tracking-wider w-20">Painel</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ind, i) => {
                  const isEdited = editedValues[ind.id] !== undefined;
                  const currentVal = editedValues[ind.id] ?? ind.valor_atual;
                  const isMenor = ind.polaridade === 'menor_melhor';
                  const atingiu = isMenor ? currentVal <= ind.meta : currentVal >= ind.meta;

                  return (
                    <motion.tr
                      key={ind.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.02 }}
                      className={cn(
                        'border-b border-border last:border-0 hover:bg-muted/30 transition-colors',
                        isEdited && 'bg-primary/5'
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <span className="font-medium text-foreground line-clamp-1">{ind.nome}</span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {EIXO_LABELS[ind.eixo]?.substring(0, 4)}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-center text-muted-foreground">
                        {isMenor ? '≤' : '≥'}{ind.meta}{ind.unidade}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <Input
                            type="number"
                            step="0.01"
                            value={currentVal}
                            onChange={e => handleValueChange(ind.id, e.target.value)}
                            className={cn(
                              'w-20 h-8 text-center rounded-lg text-sm',
                              atingiu ? 'border-status-success/50' : 'border-status-danger/50'
                            )}
                          />
                          <span className="text-xs text-muted-foreground">{ind.unidade}</span>
                          {atingiu && <CheckCircle2 className="w-4 h-4 text-status-success shrink-0" />}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {ind.painel_url ? (
                          <a
                            href={ind.painel_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                            title="Abrir painel Power BI"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground mt-3">
          💡 Clique no ícone <ExternalLink className="w-3 h-3 inline" /> para consultar o painel Power BI, atualize o valor e clique em "Salvar Todos".
        </p>
      </CardContent>
    </Card>
  );
}
