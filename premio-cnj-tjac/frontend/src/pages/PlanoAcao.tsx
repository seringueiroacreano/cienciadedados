import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Search, Filter, Plus, Eye, Edit, FileText, ClipboardList, X } from 'lucide-react';
import { StatusAcao, EixoCNJ, STATUS_LABELS, EIXO_LABELS } from '@/types/cnj';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';
import { ViewAcaoDialog } from '@/components/plano-acao/ViewAcaoDialog';
import { EditAcaoDialog } from '@/components/plano-acao/EditAcaoDialog';
import { MultiSelectFilter } from '@/components/ui/multi-select-filter';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import {
  getReferenciaOptions,
  getRequisitoByReferencia,
  TODAS_UNIDADES,
} from '@/data/artigosRequisitos';

interface Acao {
  id: string;
  eixo: EixoCNJ;
  criterio: string;
  artigo: string | null;
  requisito_atual: string | null;
  descricao: string;
  unidade_responsavel: string;
  responsavel: string;
  prazo_inicial: string;
  prazo_final: string;
  status: StatusAcao;
  percentual_execucao: number;
  observacoes?: string;
}

const statusStyles: Record<StatusAcao, string> = {
  planejada: 'bg-muted text-muted-foreground',
  em_execucao: 'bg-status-info/10 text-status-info border-status-info/30',
  concluida: 'bg-status-success/10 text-status-success border-status-success/30',
  atrasada: 'bg-status-danger/10 text-status-danger border-status-danger/30',
};

const eixoStyles: Record<EixoCNJ, string> = {
  governanca: 'bg-eixo-governanca/10 text-eixo-governanca border-eixo-governanca/30',
  produtividade: 'bg-eixo-produtividade/10 text-eixo-produtividade border-eixo-produtividade/30',
  transparencia: 'bg-eixo-transparencia/10 text-eixo-transparencia border-eixo-transparencia/30',
  tecnologia: 'bg-eixo-tecnologia/10 text-eixo-tecnologia border-eixo-tecnologia/30',
};

export default function PlanoAcao() {
  const { isAdmin, canInsert } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [filterUnidade, setFilterUnidade] = useState<string>('todos');
  const [filterResponsavel, setFilterResponsavel] = useState<string>('todos');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewAcao, setViewAcao] = useState<Acao | null>(null);
  const [editAcao, setEditAcao] = useState<Acao | null>(null);

  useEffect(() => {
    const urlSearch = searchParams.get('search');
    if (urlSearch) setSearch(urlSearch);
  }, [searchParams]);

  const [formData, setFormData] = useState({
    eixo: 'governanca' as EixoCNJ,
    artigo: '',
    requisito_atual: '',
    descricao: '',
    unidade_responsavel: '',
    responsavel: '',
    prazo_inicial: '',
    prazo_final: '',
    status: 'planejada' as StatusAcao,
    percentual_execucao: 0,
    observacoes: '',
  });

  const referenciaOptions = getReferenciaOptions(formData.eixo);
  const unidadeFormOptions = TODAS_UNIDADES.map(u => ({ value: u, label: u }));

  const { data: acoes = [], isLoading } = useQuery({
    queryKey: ['acoes-plano'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('acoes')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as Acao[];
    },
  });

  // Dynamic filter options
  const unidadeOptions = useMemo(() => {
    const set = new Set(acoes.map(a => a.unidade_responsavel).filter(Boolean));
    return Array.from(set).sort();
  }, [acoes]);

  const responsavelOptions = useMemo(() => {
    const set = new Set(acoes.map(a => a.responsavel).filter(Boolean));
    return Array.from(set).sort();
  }, [acoes]);

  const createMutation = useMutation({
    mutationFn: async (newAcao: Omit<Acao, 'id'>) => {
      const { data, error } = await supabase
        .from('acoes')
        .insert(newAcao)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acoes-plano'] });
      toast.success('Ação criada com sucesso!');
      setDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast.error('Erro ao criar ação. Tente novamente.');
    },
  });

  const resetForm = () => {
    setFormData({
      eixo: 'governanca', artigo: '', requisito_atual: '', descricao: '',
      unidade_responsavel: '', responsavel: '', prazo_inicial: '', prazo_final: '',
      status: 'planejada', percentual_execucao: 0, observacoes: '',
    });
  };

  const handleEixoChange = (eixo: EixoCNJ) => {
    setFormData({ ...formData, eixo, artigo: '', requisito_atual: '', unidade_responsavel: '' });
  };

  const handleReferenciaChange = (referencia: string) => {
    const requisito = getRequisitoByReferencia(referencia) || '';
    setFormData({
      ...formData, artigo: referencia, requisito_atual: requisito,
    });
  };

  const handleSubmit = () => {
    if (!formData.descricao || !formData.unidade_responsavel || !formData.responsavel || !formData.prazo_inicial || !formData.prazo_final || !formData.artigo) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }
    createMutation.mutate({
      eixo: formData.eixo, artigo: formData.artigo, requisito_atual: formData.requisito_atual,
      criterio: formData.artigo, descricao: formData.descricao,
      unidade_responsavel: formData.unidade_responsavel, responsavel: formData.responsavel,
      prazo_inicial: formData.prazo_inicial, prazo_final: formData.prazo_final,
      status: formData.status, percentual_execucao: formData.percentual_execucao,
      observacoes: formData.observacoes || undefined,
    });
  };

  const filteredAcoes = useMemo(() => {
    return acoes.filter((acao) => {
      const searchLower = search.toLowerCase();
      const matchesSearch = !search || 
        (acao.descricao || '').toLowerCase().includes(searchLower) ||
        (acao.unidade_responsavel || '').toLowerCase().includes(searchLower) ||
        (acao.responsavel || '').toLowerCase().includes(searchLower) ||
        (acao.artigo || '').toLowerCase().includes(searchLower) ||
        (acao.requisito_atual || '').toLowerCase().includes(searchLower) ||
        (acao.observacoes || '').toLowerCase().includes(searchLower);
      const matchesEixo = filterEixo === 'todos' || acao.eixo === filterEixo;
      const matchesStatus = filterStatus === 'todos' || acao.status === filterStatus;
      const matchesUnidade = filterUnidade === 'todos' || acao.unidade_responsavel === filterUnidade;
      const matchesResponsavel = filterResponsavel === 'todos' || acao.responsavel === filterResponsavel;
      return matchesSearch && matchesEixo && matchesStatus && matchesUnidade && matchesResponsavel;
    });
  }, [acoes, search, filterEixo, filterStatus, filterUnidade, filterResponsavel]);

  const hasActiveFilters = filterEixo !== 'todos' || filterStatus !== 'todos' || filterUnidade !== 'todos' || filterResponsavel !== 'todos' || search.length > 0;

  const clearFilters = () => {
    setSearch('');
    setFilterEixo('todos');
    setFilterStatus('todos');
    setFilterUnidade('todos');
    setFilterResponsavel('todos');
  };

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), 'dd/MM/yyyy', { locale: ptBR });
    } catch {
      return dateStr;
    }
  };

  if (isLoading) {
    return (
      <MainLayout title="Plano de Ação" subtitle="Gerenciamento das ações do Prêmio CNJ">
        <Skeleton className="h-96 rounded-xl" />
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Plano de Ação" subtitle="Gerenciamento das ações do Prêmio CNJ">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-card rounded-xl border border-border shadow-card"
      >
        {/* Filters */}
        <div className="p-6 border-b border-border">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por descrição, unidade, responsável, referência..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              {canInsert && (
                <Button className="gap-2" onClick={() => setDialogOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Nova Ação
                </Button>
              )}
            </div>
            <div className="flex gap-3 flex-wrap items-center">
              <Select value={filterEixo} onValueChange={setFilterEixo}>
                <SelectTrigger className="w-44">
                  <Filter className="w-4 h-4 mr-2" />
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
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os Status</SelectItem>
                  {Object.entries(STATUS_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterUnidade} onValueChange={setFilterUnidade}>
                <SelectTrigger className="w-52">
                  <SelectValue placeholder="Unidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todas as Unidades</SelectItem>
                  {unidadeOptions.map(u => (
                    <SelectItem key={u} value={u}>{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterResponsavel} onValueChange={setFilterResponsavel}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Responsável" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os Responsáveis</SelectItem>
                  {responsavelOptions.map(r => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-xs text-muted-foreground">
                  <X className="w-3 h-3" />
                  Limpar filtros
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Table or Empty State */}
        {acoes.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">Nenhuma ação cadastrada</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
              Clique em "Nova Ação" para cadastrar a primeira ação do plano.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-28">Eixo</TableHead>
                  <TableHead>Referência</TableHead>
                  <TableHead className="min-w-[300px]">Descrição</TableHead>
                  <TableHead>Unidade</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead className="text-center">Prazo</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center w-32">Execução</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAcoes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      Nenhuma ação encontrada com os filtros aplicados
                    </TableCell>
                  </TableRow>
                ) : filteredAcoes.map((acao, index) => (
                  <motion.tr
                    key={acao.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.5) }}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <TableCell>
                      <Badge variant="outline" className={cn('text-xs', eixoStyles[acao.eixo])}>
                        {EIXO_LABELS[acao.eixo]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm font-medium">{acao.artigo || '-'}</TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium text-foreground">{acao.descricao}</p>
                        {acao.requisito_atual && (
                          <p className="text-xs text-muted-foreground mt-1">{acao.requisito_atual}</p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{acao.unidade_responsavel}</TableCell>
                    <TableCell className="text-sm">{acao.responsavel}</TableCell>
                    <TableCell className="text-center text-sm">
                      <p>{formatDate(acao.prazo_final)}</p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={cn('text-xs', statusStyles[acao.status])}>
                        {STATUS_LABELS[acao.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={acao.percentual_execucao} className="h-2 flex-1" />
                        <span className="text-xs font-medium w-10 text-right">{acao.percentual_execucao}%</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Visualizar" onClick={() => setViewAcao(acao)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        {isAdmin && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" onClick={() => setEditAcao(acao)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Evidências" onClick={() => navigate(`/evidencias?acao_id=${acao.id}`)}>
                          <FileText className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 border-t border-border flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Exibindo {filteredAcoes.length} de {acoes.length} ações
          </p>
        </div>
      </motion.div>

      {/* Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              Nova Ação
            </DialogTitle>
            <DialogDescription>
              Cadastre uma nova ação para o plano de ação do Prêmio CNJ.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="eixo">Eixo *</Label>
                <Select value={formData.eixo} onValueChange={(v) => handleEixoChange(v as EixoCNJ)}>
                  <SelectTrigger><SelectValue placeholder="Selecione o eixo" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(EIXO_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v as StatusAcao })}>
                  <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="referencia">Referência na Portaria *</Label>
                <Select value={formData.artigo} onValueChange={handleReferenciaChange}>
                  <SelectTrigger><SelectValue placeholder="Selecione a referência" /></SelectTrigger>
                  <SelectContent>
                    {referenciaOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="requisito">Requisito</Label>
                <Input id="requisito" value={formData.requisito_atual} disabled className="bg-muted" placeholder="Selecione a referência primeiro" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="descricao">Descrição da Ação *</Label>
              <Textarea id="descricao" placeholder="Descreva a ação a ser executada..." value={formData.descricao} onChange={(e) => setFormData({ ...formData, descricao: e.target.value })} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unidade_responsavel">Unidade Responsável *</Label>
                <Select value={formData.unidade_responsavel} onValueChange={(v) => setFormData({ ...formData, unidade_responsavel: v })}>
                  <SelectTrigger><SelectValue placeholder="Selecione a unidade" /></SelectTrigger>
                  <SelectContent>
                    {unidadeFormOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="responsavel">Responsável *</Label>
                <Input id="responsavel" placeholder="Nome do responsável" value={formData.responsavel} onChange={(e) => setFormData({ ...formData, responsavel: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="prazo_inicial">Prazo Inicial *</Label>
                <Input id="prazo_inicial" type="date" value={formData.prazo_inicial} onChange={(e) => setFormData({ ...formData, prazo_inicial: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prazo_final">Prazo Final *</Label>
                <Input id="prazo_final" type="date" value={formData.prazo_final} onChange={(e) => setFormData({ ...formData, prazo_final: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="observacoes">Observações</Label>
              <Textarea id="observacoes" placeholder="Observações adicionais (opcional)..." value={formData.observacoes} onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Criando...' : 'Criar Ação'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ViewAcaoDialog acao={viewAcao} open={!!viewAcao} onOpenChange={(o) => !o && setViewAcao(null)} />
      <EditAcaoDialog acao={editAcao} open={!!editAcao} onOpenChange={(o) => !o && setEditAcao(null)} />
    </MainLayout>
  );
}
