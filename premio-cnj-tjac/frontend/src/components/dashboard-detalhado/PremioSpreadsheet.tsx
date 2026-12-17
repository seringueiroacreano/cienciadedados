import { useEdicao } from '@/hooks/useEdicao';
import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { EditableCell } from '@/components/admin/EditableCell';
import { ObservacaoDialog } from './ObservacaoDialog';
import { EvidenciaDialog } from './EvidenciaDialog';
import { EvidenciaInlinePreview } from './EvidenciaInlinePreview';
import { exportPremioExcel, exportPremioPDF } from '@/lib/premioExportUtils';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Save,
  Search,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Download,
  FileDown,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ItemPremio {
  id: string;
  numero: number;
  setor_responsavel: string;
  eixo: string;
  artigo_inciso: string;
  requisito: string;
  art_requisito: string;
  alinea: string | null;
  valor_premio: number;
  pontuacao_obtida?: number | null;
  pontuacao_maxima_cnj?: number | null;
  percentual_atingido?: string | null;
  comentario_cnj?: string | null;
  status: string;
  observacoes: string | null;
  evidencia_nome: string | null;
  evidencia_url: string | null;
  evidencia_link: string | null;
  evidencia_validada: boolean;
}

interface Props {
  selectedUnidade: string;
  isAdmin: boolean;
}

const STATUS_OPTIONS = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'em_andamento', label: 'Em Andamento' },
  { value: 'concluido', label: 'Concluído' },
  { value: 'nao_aplicavel', label: 'Não Aplicável' },
];

const statusStyles: Record<string, string> = {
  pendente: 'bg-muted text-muted-foreground',
  em_andamento: 'bg-status-info/10 text-status-info',
  concluido: 'bg-status-success/10 text-status-success',
  nao_aplicavel: 'bg-muted/50 text-muted-foreground/60',
};

const eixoStyles: Record<string, string> = {
  'Governança': 'bg-eixo-governanca/10 text-eixo-governanca border-eixo-governanca/30',
  'Produtividade': 'bg-eixo-produtividade/10 text-eixo-produtividade border-eixo-produtividade/30',
  'Transparência': 'bg-eixo-transparencia/10 text-eixo-transparencia border-eixo-transparencia/30',
  'Dados e Tecnologia': 'bg-eixo-tecnologia/10 text-eixo-tecnologia border-eixo-tecnologia/30',
};

const EVIDENCIA_OPTIONS = [
  { value: 'todas', label: 'Todas as evidências' },
  { value: 'com', label: 'Com evidência' },
  { value: 'sem', label: 'Sem evidência' },
  { value: 'validada', label: 'Evidência validada' },
  { value: 'pendente', label: 'Validação pendente' },
];

export function PremioSpreadsheet({ selectedUnidade, isAdmin }: Props) {
  const [search, setSearch] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [filterEvidencia, setFilterEvidencia] = useState<string>('todas');
  const [showFilters, setShowFilters] = useState(false);
  const [colFilters, setColFilters] = useState({ eixo: '', criterio: '', unidade: '', observacoes: '' });
  const [pendingChanges, setPendingChanges] = useState<Record<string, Partial<ItemPremio>>>({});
  const [saving, setSaving] = useState(false);
  const [obsItem, setObsItem] = useState<ItemPremio | null>(null);
  const [evidItem, setEvidItem] = useState<ItemPremio | null>(null);
  const [expandedObsId, setExpandedObsId] = useState<string | null>(null);
  const { toast } = useToast();
  const { edicao } = useEdicao();

  const { data: itens = [], isLoading, refetch } = useQuery({
    queryKey: ['itens-premio-spreadsheet'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('itens_premio')
        .select('*')
        .order('numero', { ascending: true });
      if (error) throw error;
      return data as ItemPremio[];
    },
    refetchInterval: 60000,
  });

  const filtered = useMemo(() => {
    let result = itens;
    if (selectedUnidade !== 'todas') {
      result = result.filter(i => i.setor_responsavel.includes(selectedUnidade));
    }
    if (filterEixo !== 'todos') {
      result = result.filter(i => i.eixo === filterEixo);
    }
    if (filterStatus !== 'todos') {
      result = result.filter(i => i.status === filterStatus);
    }
    if (filterEvidencia !== 'todas') {
      result = result.filter(i => {
        const has = !!(i.evidencia_url || i.evidencia_link);
        if (filterEvidencia === 'com') return has;
        if (filterEvidencia === 'sem') return !has;
        if (filterEvidencia === 'validada') return has && i.evidencia_validada;
        if (filterEvidencia === 'pendente') return has && !i.evidencia_validada;
        return true;
      });
    }
    // Filtros por coluna
    if (colFilters.eixo) {
      const s = colFilters.eixo.toLowerCase();
      result = result.filter(i => i.eixo.toLowerCase().includes(s));
    }
    if (colFilters.criterio) {
      const s = colFilters.criterio.toLowerCase();
      result = result.filter(i =>
        i.requisito.toLowerCase().includes(s) ||
        i.artigo_inciso.toLowerCase().includes(s) ||
        (i.alinea && i.alinea.toLowerCase().includes(s))
      );
    }
    if (colFilters.unidade) {
      const s = colFilters.unidade.toLowerCase();
      result = result.filter(i => i.setor_responsavel.toLowerCase().includes(s));
    }
    if (colFilters.observacoes) {
      const s = colFilters.observacoes.toLowerCase();
      result = result.filter(i => (i.observacoes || '').toLowerCase().includes(s));
    }
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(i =>
        i.setor_responsavel.toLowerCase().includes(s) ||
        i.requisito.toLowerCase().includes(s) ||
        i.artigo_inciso.toLowerCase().includes(s) ||
        i.eixo.toLowerCase().includes(s) ||
        (i.alinea && i.alinea.toLowerCase().includes(s)) ||
        (i.observacoes && i.observacoes.toLowerCase().includes(s))
      );
    }
    return result;
  }, [itens, selectedUnidade, filterEixo, filterStatus, filterEvidencia, colFilters, search]);

  const eixos = useMemo(() => {
    return Array.from(new Set(itens.map(i => i.eixo))).sort();
  }, [itens]);

  const totalPontuacao = useMemo(() => {
    return filtered.reduce((sum, i) => sum + (i.valor_premio || 0), 0);
  }, [filtered]);

  const activeColFilters = Object.values(colFilters).filter(Boolean).length;

  const clearColFilters = () => setColFilters({ eixo: '', criterio: '', unidade: '', observacoes: '' });

  const handleCellChange = (id: string, field: keyof ItemPremio, value: string | number) => {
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
          .from('itens_premio')
          .update({ ...changes, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
      }
      setPendingChanges({});
      refetch();
      toast({ title: 'Alterações salvas', description: `${entries.length} item(ns) atualizado(s).` });
    } catch (err: any) {
      toast({ title: 'Erro ao salvar', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (tipo: 'pdf' | 'excel') => {
    if (filtered.length === 0) {
      toast({ title: 'Nada para exportar', description: 'Ajuste os filtros para exibir itens.', variant: 'destructive' });
      return;
    }
    if (tipo === 'excel') exportPremioExcel(filtered, selectedUnidade);
    else exportPremioPDF(filtered, selectedUnidade);
    toast({
      title: tipo === 'excel' ? '✓ Excel gerado' : '✓ PDF gerado',
      description: `${filtered.length} item(ns) exportado(s) com observações e evidências.`,
    });
  };

  const hasPending = Object.keys(pendingChanges).length > 0;
  const headCell = 'sticky top-0 bg-muted/95 z-10 border-r border-border last:border-r-0 font-semibold align-middle text-center px-1.5 sm:px-2 py-2';
  const bodyCell = 'border-r border-border last:border-r-0 align-middle text-center px-1.5 sm:px-2 py-2';

  if (isLoading) {
    return (
      <div className="bg-card rounded-xl border border-border p-8 shadow-card">
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <FileSpreadsheet className="w-5 h-5 animate-pulse" />
          <span>Carregando planilha de acompanhamento...</span>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
      className="bg-card rounded-xl border border-border shadow-card"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between p-3 sm:p-4 border-b border-border gap-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <FileSpreadsheet className="w-5 h-5 text-primary flex-shrink-0" />
          <h3 className="text-base sm:text-lg font-semibold text-foreground">Planilha de Acompanhamento — Prêmio CNJ {edicao}</h3>
          {hasPending && (
            <Badge variant="outline" className="bg-status-warning/10 text-status-warning border-status-warning/30">
              {Object.keys(pendingChanges).length} pendente(s)
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 w-[140px] sm:w-[180px]" />
          </div>
          <Select value={filterEixo} onValueChange={setFilterEixo}>
            <SelectTrigger className="w-[130px] sm:w-[160px]">
              <SelectValue placeholder="Eixo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Eixos</SelectItem>
              {eixos.map(e => <SelectItem key={e} value={e}>{e}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-[120px] sm:w-[150px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Status</SelectItem>
              {STATUS_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterEvidencia} onValueChange={setFilterEvidencia}>
            <SelectTrigger className="w-[140px] sm:w-[170px]">
              <SelectValue placeholder="Evidência" />
            </SelectTrigger>
            <SelectContent>
              {EVIDENCIA_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button
            variant={showFilters || activeColFilters > 0 ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowFilters(v => !v)}
            className="gap-1.5"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Filtros por coluna</span>
            {activeColFilters > 0 && <Badge variant="outline" className="ml-1 h-5 px-1.5">{activeColFilters}</Badge>}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Exportar</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleExport('pdf')}>
                <FileText className="w-4 h-4 mr-2 text-status-danger" /> Exportar PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('excel')}>
                <FileDown className="w-4 h-4 mr-2 text-status-success" /> Exportar Excel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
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

      {/* Filtros por coluna */}
      {showFilters && (
        <div className="p-3 sm:p-4 border-b border-border bg-muted/20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              placeholder="Filtrar Eixo..."
              value={colFilters.eixo}
              onChange={e => setColFilters(p => ({ ...p, eixo: e.target.value }))}
            />
            <Input
              placeholder="Filtrar Critério/Subcritério..."
              value={colFilters.criterio}
              onChange={e => setColFilters(p => ({ ...p, criterio: e.target.value }))}
            />
            <Input
              placeholder="Filtrar Unidade Responsável..."
              value={colFilters.unidade}
              onChange={e => setColFilters(p => ({ ...p, unidade: e.target.value }))}
            />
            <Input
              placeholder="Filtrar Observações..."
              value={colFilters.observacoes}
              onChange={e => setColFilters(p => ({ ...p, observacoes: e.target.value }))}
            />
          </div>
          {activeColFilters > 0 && (
            <div className="flex justify-end mt-2">
              <Button variant="ghost" size="sm" onClick={clearColFilters} className="gap-1.5 text-xs">
                <X className="w-3.5 h-3.5" /> Limpar filtros por coluna
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto max-h-[650px] overflow-y-auto">
        <Table className="border-collapse">
          <TableHeader>
            <TableRow className="bg-muted/50 border-b border-border">
              <TableHead className={cn('w-[40px] sm:w-[50px]', headCell)}>Nº</TableHead>
              <TableHead className={cn('w-[110px] sm:w-[150px]', headCell)}>Unidade Responsável</TableHead>
              <TableHead className={cn('w-[100px] sm:w-[130px]', headCell)}>Eixo</TableHead>
              <TableHead className={cn('w-[90px] sm:w-[110px]', headCell)}>Artigo/Inciso</TableHead>
              <TableHead className={cn('w-[150px] sm:w-[190px]', headCell)}>Critério/Subcritério</TableHead>
              <TableHead className={cn('w-[180px] sm:w-[250px]', headCell)}>Alínea (Pontuação)</TableHead>
              <TableHead className={cn('w-[60px] sm:w-[80px]', headCell)}>Valor</TableHead>
              <TableHead className={cn('w-[100px] sm:w-[120px]', headCell)}>Status</TableHead>
              <TableHead className={cn('w-[170px] sm:w-[220px]', headCell)}>Observações</TableHead>
              <TableHead className={cn('w-[140px] sm:w-[160px]', headCell)}>Evidência</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-muted-foreground align-middle">
                  Nenhum item encontrado
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((item, index) => {
                const changed = pendingChanges[item.id];
                const currentStatus = (changed?.status || item.status) as string;
                const isExpanded = expandedObsId === item.id;
                return (
                  <TableRow
                    key={item.id}
                    className={cn(
                      'transition-colors text-xs border-b border-border',
                      changed && 'bg-status-warning/5',
                      index % 2 === 0 ? 'bg-background' : 'bg-muted/20'
                    )}
                  >
                    <TableCell className={cn('font-mono font-semibold text-muted-foreground', bodyCell)}>
                      {item.numero}
                    </TableCell>
                    <TableCell className={cn('font-medium text-[11px] sm:text-xs leading-relaxed', bodyCell)}>
                      {item.setor_responsavel}
                    </TableCell>
                    <TableCell className={bodyCell}>
                      <div className="flex items-center justify-center">
                        <Badge variant="outline" className={cn('text-[9px] sm:text-[10px] whitespace-nowrap', eixoStyles[item.eixo] || '')}>
                          {item.eixo}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className={cn('text-[10px] sm:text-xs text-muted-foreground leading-relaxed', bodyCell)}>
                      {item.artigo_inciso}
                    </TableCell>
                    <TableCell className={cn('text-[10px] sm:text-xs leading-relaxed', bodyCell)}>
                      <span className="line-clamp-3">{item.requisito}</span>
                    </TableCell>
                    <TableCell className={cn('text-[10px] sm:text-xs', bodyCell)}>
                      <EditableCell
                        value={changed?.alinea ?? item.alinea ?? ''}
                        onSave={v => handleCellChange(item.id, 'alinea', v)}
                        disabled={!isAdmin}
                      />
                    </TableCell>
                    <TableCell className={bodyCell}>
                      {item.pontuacao_obtida !== null && item.pontuacao_obtida !== undefined ? (
                        <span
                          className="flex flex-col items-center leading-tight cursor-help"
                          title={`Resultado oficial CNJ: ${item.pontuacao_obtida} de ${item.pontuacao_maxima_cnj ?? item.valor_premio} pontos (${item.percentual_atingido || ''})${item.comentario_cnj ? '\n\n' + item.comentario_cnj : ''}`}
                        >
                          <span className={cn('font-bold text-xs sm:text-sm', item.pontuacao_obtida >= (item.pontuacao_maxima_cnj ?? item.valor_premio) ? 'text-status-success' : item.pontuacao_obtida > 0 ? 'text-status-warning' : 'text-status-danger')}>
                            {item.pontuacao_obtida}
                          </span>
                          <span className="text-[9px] text-muted-foreground">de {item.pontuacao_maxima_cnj ?? item.valor_premio}</span>
                        </span>
                      ) : (
                        <span className="font-bold text-xs sm:text-sm text-primary">
                          {item.valor_premio > 0 ? item.valor_premio : '-'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className={bodyCell}>
                      <div className="flex items-center justify-center">
                        <EditableCell
                          value={currentStatus}
                          onSave={v => handleCellChange(item.id, 'status', v)}
                          type="select"
                          options={STATUS_OPTIONS}
                          disabled={!isAdmin}
                          className={cn('text-[10px] rounded px-1.5 py-0.5', statusStyles[currentStatus] || '')}
                        />
                      </div>
                    </TableCell>
                    <TableCell className={bodyCell}>
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        {item.observacoes ? (
                          <div
                            className="w-full cursor-pointer"
                            onClick={() => setExpandedObsId(isExpanded ? null : item.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                setExpandedObsId(isExpanded ? null : item.id);
                              }
                            }}
                          >
                            <p
                              className={cn(
                                'text-[10px] sm:text-[11px] leading-snug text-justify whitespace-pre-wrap text-foreground w-full',
                                !isExpanded && 'line-clamp-4'
                              )}
                            >
                              {item.observacoes}
                            </p>
                            <div className="flex items-center justify-center mt-1 text-muted-foreground">
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[10px] sm:text-[11px] italic text-muted-foreground">Sem observações</span>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1.5 text-[10px] sm:text-xs font-normal w-full justify-center"
                          onClick={() => setObsItem(item)}
                        >
                          <FileText className="w-3.5 h-3.5 flex-shrink-0 text-primary" />
                          <span className="truncate">
                            {item.observacoes ? (isAdmin ? 'Editar' : 'Ver') : 'Adicionar'}
                          </span>
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className={bodyCell}>
                      <EvidenciaInlinePreview
                        evidenciaNome={item.evidencia_nome}
                        evidenciaUrl={item.evidencia_url}
                        evidenciaLink={item.evidencia_link}
                        evidenciaValidada={item.evidencia_validada}
                        isAdmin={isAdmin}
                        onManage={() => setEvidItem(item)}
                      />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Footer */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border-t border-border text-sm text-muted-foreground gap-2">
        <div className="flex items-center gap-4 flex-wrap">
          <span>{filtered.length} de {itens.length} itens</span>
          <span className="font-semibold text-foreground">
            Pontuação Total: <span className="text-primary">{totalPontuacao} pontos</span>
          </span>
        </div>
        {!isAdmin && <span className="text-xs italic">Perfil Avaliador — inclusões liberadas; alterações restritas ao administrador</span>}
      </div>

      {obsItem && (
        <ObservacaoDialog
          open={!!obsItem}
          onOpenChange={(o) => !o && setObsItem(null)}
          itemId={obsItem.id}
          titulo={`Nº ${obsItem.numero} — ${obsItem.requisito}`}
          valorInicial={obsItem.observacoes ?? ''}
          isAdmin={isAdmin}
          onSaved={refetch}
        />
      )}

      {evidItem && (
        <EvidenciaDialog
          open={!!evidItem}
          onOpenChange={(o) => !o && setEvidItem(null)}
          itemId={evidItem.id}
          titulo={`Nº ${evidItem.numero} — ${evidItem.requisito}`}
          evidenciaNome={evidItem.evidencia_nome}
          evidenciaUrl={evidItem.evidencia_url}
          evidenciaLink={evidItem.evidencia_link}
          evidenciaValidada={evidItem.evidencia_validada}
          isAdmin={isAdmin}
          onSaved={refetch}
        />
      )}
    </motion.div>
  );
}
