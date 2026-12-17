import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import type { Acao, EixoCNJ, StatusAcao } from '@/types/cnj';
import { EIXO_LABELS, STATUS_LABELS } from '@/types/cnj';
import { EditableCell } from '@/components/admin/EditableCell';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Save, Search, RefreshCw, Filter, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  acoes: Acao[];
  isAdmin: boolean;
  onRefresh: () => void;
}

const STATUS_OPTIONS = [
  { value: 'planejada', label: 'Planejada' },
  { value: 'em_execucao', label: 'Em Execução' },
  { value: 'concluida', label: 'Concluída' },
  { value: 'atrasada', label: 'Atrasada' },
];

const statusStyles: Record<StatusAcao, string> = {
  planejada: 'bg-muted text-muted-foreground',
  em_execucao: 'bg-status-info/10 text-status-info',
  concluida: 'bg-status-success/10 text-status-success',
  atrasada: 'bg-status-danger/10 text-status-danger',
};

export function DashboardDetalhadoSpreadsheet({ acoes, isAdmin, onRefresh }: Props) {
  const [search, setSearch] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [pendingChanges, setPendingChanges] = useState<Record<string, Partial<Acao>>>({});
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const filtered = useMemo(() => {
    let result = acoes;
    if (filterEixo !== 'todos') {
      result = result.filter(a => a.eixo === filterEixo);
    }
    if (filterStatus !== 'todos') {
      result = result.filter(a => a.status === filterStatus);
    }
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(a =>
        (a.descricao || '').toLowerCase().includes(s) ||
        (a.responsavel || '').toLowerCase().includes(s) ||
        (a.unidade_responsavel || '').toLowerCase().includes(s) ||
        (a.criterio || '').toLowerCase().includes(s) ||
        (a.observacoes || '').toLowerCase().includes(s)
      );
    }
    return result;
  }, [acoes, search, filterEixo, filterStatus]);

  const hasActiveFilters = filterEixo !== 'todos' || filterStatus !== 'todos' || search.length > 0;

  const clearFilters = () => {
    setSearch('');
    setFilterEixo('todos');
    setFilterStatus('todos');
  };

  const handleCellChange = (id: string, field: keyof Acao, value: string | number) => {
    setPendingChanges(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  };

  const saveAllChanges = async () => {
    const entries = Object.entries(pendingChanges);
    if (entries.length === 0) return;
    setSaving(true);
    try {
      for (const [id, changes] of entries) {
        const { error } = await supabase
          .from('acoes')
          .update({ ...changes, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
      }
      setPendingChanges({});
      onRefresh();
      toast({ title: 'Alterações salvas', description: `${entries.length} registro(s) atualizado(s).` });
    } catch (err: any) {
      toast({ title: 'Erro ao salvar', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const hasPending = Object.keys(pendingChanges).length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
      className="bg-card rounded-xl border border-border shadow-card"
    >
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border-b border-border gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold text-foreground">Planilha de Ações</h3>
          {hasPending && (
            <Badge variant="outline" className="bg-status-warning/10 text-status-warning border-status-warning/30">
              {Object.keys(pendingChanges).length} alteração(ões) pendente(s)
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 w-[180px]"
            />
          </div>
          <Select value={filterEixo} onValueChange={setFilterEixo}>
            <SelectTrigger className="w-[150px]">
              <Filter className="w-3 h-3 mr-1" />
              <SelectValue placeholder="Eixo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Eixos</SelectItem>
              {Object.entries(EIXO_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Status</SelectItem>
              {STATUS_OPTIONS.map(s => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2">
              <X className="w-3 h-3" />
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={onRefresh}>
            <RefreshCw className="w-4 h-4" />
          </Button>
          {isAdmin && hasPending && (
            <Button size="sm" onClick={saveAllChanges} disabled={saving}>
              <Save className="w-4 h-4 mr-1" />
              {saving ? 'Salvando...' : 'Salvar'}
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[200px] sticky top-0 bg-muted/90 z-10">Descrição</TableHead>
              <TableHead className="w-[100px] sticky top-0 bg-muted/90 z-10">Eixo</TableHead>
              <TableHead className="w-[140px] sticky top-0 bg-muted/90 z-10">Unidade</TableHead>
              <TableHead className="w-[120px] sticky top-0 bg-muted/90 z-10">Responsável</TableHead>
              <TableHead className="w-[100px] sticky top-0 bg-muted/90 z-10">Status</TableHead>
              <TableHead className="w-[80px] sticky top-0 bg-muted/90 z-10">% Exec.</TableHead>
              <TableHead className="w-[100px] sticky top-0 bg-muted/90 z-10">Prazo Inicial</TableHead>
              <TableHead className="w-[100px] sticky top-0 bg-muted/90 z-10">Prazo Final</TableHead>
              <TableHead className="w-[150px] sticky top-0 bg-muted/90 z-10">Observações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                  Nenhuma ação encontrada
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((acao, index) => {
                const changed = pendingChanges[acao.id];
                const currentStatus = (changed?.status || acao.status) as StatusAcao;
                return (
                  <TableRow
                    key={acao.id}
                    className={cn(
                      'transition-colors',
                      changed && 'bg-status-warning/5',
                      index % 2 === 0 ? 'bg-background' : 'bg-muted/20'
                    )}
                  >
                    <TableCell className="max-w-[200px]">
                      <EditableCell value={changed?.descricao ?? acao.descricao} onSave={v => handleCellChange(acao.id, 'descricao', v)} disabled={!isAdmin} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs whitespace-nowrap">{EIXO_LABELS[acao.eixo]}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{acao.unidade_responsavel}</TableCell>
                    <TableCell>
                      <EditableCell value={changed?.responsavel ?? acao.responsavel} onSave={v => handleCellChange(acao.id, 'responsavel', v)} disabled={!isAdmin} />
                    </TableCell>
                    <TableCell>
                      <EditableCell
                        value={currentStatus}
                        onSave={v => handleCellChange(acao.id, 'status', v)}
                        type="select"
                        options={STATUS_OPTIONS}
                        disabled={!isAdmin}
                        className={cn('text-xs rounded px-2 py-0.5', statusStyles[currentStatus])}
                      />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={changed?.percentual_execucao ?? acao.percentual_execucao} onSave={v => handleCellChange(acao.id, 'percentual_execucao', v)} type="number" disabled={!isAdmin} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={changed?.prazo_inicial ?? acao.prazo_inicial} onSave={v => handleCellChange(acao.id, 'prazo_inicial', v)} type="date" disabled={!isAdmin} />
                    </TableCell>
                    <TableCell>
                      <EditableCell value={changed?.prazo_final ?? acao.prazo_final} onSave={v => handleCellChange(acao.id, 'prazo_final', v)} type="date" disabled={!isAdmin} />
                    </TableCell>
                    <TableCell className="max-w-[150px]">
                      <EditableCell value={changed?.observacoes ?? acao.observacoes ?? ''} onSave={v => handleCellChange(acao.id, 'observacoes', v)} disabled={!isAdmin} />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between p-4 border-t border-border text-sm text-muted-foreground">
        <span>{filtered.length} de {acoes.length} ações exibidas</span>
        {!isAdmin && <span className="text-xs italic">Perfil Avaliador — inclusões liberadas; alterações restritas ao administrador</span>}
      </div>
    </motion.div>
  );
}
