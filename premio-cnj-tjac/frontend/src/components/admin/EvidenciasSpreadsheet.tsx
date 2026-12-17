import { useState, useEffect } from 'react';
import { getEvidenciaSignedUrl, getEvidenciaFilePath } from '@/lib/storageUtils';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Upload, 
  Trash2, 
  Search, 
  RefreshCw, 
  Filter, 
  FileText, 
  Download,
  ExternalLink,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { UploadEvidenciaDialog } from '@/components/evidencias/UploadEvidenciaDialog';
import { 
  getReferenciaOptions, 
  ARTIGOS_REQUISITOS,
  TODAS_UNIDADES,
} from '@/data/artigosRequisitos';

interface Evidencia {
  id: string;
  acao_id: string;
  nome_arquivo: string;
  tipo_arquivo: string;
  url: string;
  status: 'validada' | 'pendente';
  data_envio: string;
  responsavel: string;
  observacoes: string | null;
  artigo: string | null;
  requisito_atual: string | null;
  unidade_responsavel: string | null;
}

interface Acao {
  id: string;
  descricao: string;
  eixo: string;
  artigo: string | null;
  requisito_atual: string | null;
  unidade_responsavel: string;
}

const EIXO_OPTIONS = [
  { value: 'governanca', label: 'Governança' },
  { value: 'produtividade', label: 'Produtividade' },
  { value: 'transparencia', label: 'Transparência' },
  { value: 'tecnologia', label: 'Dados e Tecnologia' },
];

export function EvidenciasSpreadsheet() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [evidencias, setEvidencias] = useState<Evidencia[]>([]);
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [filterEixo, setFilterEixo] = useState<string>('todos');
  const [filterArtigo, setFilterArtigo] = useState<string>('todos');
  const [filterUnidade, setFilterUnidade] = useState<string>('todos');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    
    const [evidenciasResult, acoesResult] = await Promise.all([
      supabase
        .from('evidencias')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('acoes')
        .select('id, descricao, eixo, artigo, requisito_atual, unidade_responsavel')
    ]);

    if (evidenciasResult.error) {
      toast({
        title: 'Erro ao carregar evidências',
        description: evidenciasResult.error.message,
        variant: 'destructive',
      });
    } else {
      setEvidencias(evidenciasResult.data || []);
    }

    if (!acoesResult.error && acoesResult.data) {
      setAcoes(acoesResult.data);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Reset dependent filters when eixo changes
  useEffect(() => {
    setFilterArtigo('todos');
    setFilterUnidade('todos');
  }, [filterEixo]);

  const getAcaoInfo = (acaoId: string) => {
    return acoes.find(a => a.id === acaoId);
  };

  const getAcaoDescricao = (acaoId: string) => {
    const acao = getAcaoInfo(acaoId);
    return acao?.descricao || 'Ação não encontrada';
  };

  const updateStatus = async (id: string, newStatus: 'validada' | 'pendente') => {
    const { error } = await supabase
      .from('evidencias')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      toast({
        title: 'Erro ao atualizar status',
        description: 'Não foi possível atualizar o status.',
        variant: 'destructive',
      });
    } else {
      setEvidencias(prev =>
        prev.map(ev => ev.id === id ? { ...ev, status: newStatus } : ev)
      );
      toast({ title: `Evidência ${newStatus === 'validada' ? 'validada' : 'marcada como pendente'}` });
    }
  };

  const deleteEvidencia = async (id: string, url: string) => {
    const filePath = getEvidenciaFilePath(url);

    // Delete from storage first
    if (filePath) {
      await supabase.storage.from('evidencias').remove([filePath]);
    }

    // Delete from database
    const { error } = await supabase.from('evidencias').delete().eq('id', id);

    if (error) {
      toast({
        title: 'Erro ao excluir evidência',
        description: 'Não foi possível excluir a evidência. Tente novamente.',
        variant: 'destructive',
      });
    } else {
      setEvidencias(prev => prev.filter(ev => ev.id !== id));
      toast({ title: 'Evidência excluída' });
    }
  };

  // Get dynamic options based on selected eixo
  const artigoOptions = filterEixo !== 'todos' 
    ? getReferenciaOptions(filterEixo as any)
    : getReferenciaOptions();
  
  const unidadeOptions = TODAS_UNIDADES.map(u => ({ value: u, label: u }));

  const filteredEvidencias = evidencias.filter(ev => {
    const acao = getAcaoInfo(ev.acao_id);
    const matchesSearch =
      ev.nome_arquivo.toLowerCase().includes(search.toLowerCase()) ||
      ev.responsavel.toLowerCase().includes(search.toLowerCase()) ||
      getAcaoDescricao(ev.acao_id).toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'todos' || ev.status === filterStatus;
    const matchesEixo = filterEixo === 'todos' || acao?.eixo === filterEixo;
    const matchesArtigo = filterArtigo === 'todos' || acao?.artigo === filterArtigo;
    const matchesUnidade = filterUnidade === 'todos' || acao?.unidade_responsavel === filterUnidade;
    return matchesSearch && matchesStatus && matchesEixo && matchesArtigo && matchesUnidade;
  });

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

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
                placeholder="Buscar evidências..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={fetchData}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Atualizar
            </Button>
            {isAdmin && (
              <Button size="sm" onClick={() => setUploadDialogOpen(true)}>
                <Upload className="w-4 h-4 mr-2" />
                Nova Evidência
              </Button>
            )}
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap gap-2">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-40">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="pendente">Pendentes</SelectItem>
              <SelectItem value="validada">Validadas</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filterEixo} onValueChange={setFilterEixo}>
            <SelectTrigger className="w-full sm:w-48">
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

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 sticky top-0">
            <tr>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground w-10">#</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[150px]">Arquivo</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[200px]">Ação Vinculada</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[100px]">Artigo</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[100px]">Unidade</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[100px]">Tipo</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[120px]">Responsável</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[140px]">Data Envio</th>
              <th className="px-3 py-3 text-left font-medium text-muted-foreground min-w-[100px]">Status</th>
              <th className="px-3 py-3 text-center font-medium text-muted-foreground w-32">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filteredEvidencias.map((ev, index) => {
              const acao = getAcaoInfo(ev.acao_id);
              return (
                <tr
                  key={ev.id}
                  className="border-b border-border/50 hover:bg-muted/30"
                >
                  <td className="px-3 py-2 text-muted-foreground text-xs">{index + 1}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium truncate max-w-[150px]">{ev.nome_arquivo}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-sm truncate block max-w-[200px]">
                      {getAcaoDescricao(ev.acao_id)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-sm text-muted-foreground">
                      {acao?.artigo || '-'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-sm text-muted-foreground">
                      {acao?.unidade_responsavel || '-'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <Badge variant="outline" className="text-xs">
                      {ev.tipo_arquivo}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-sm">{ev.responsavel}</td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">
                    {formatDate(ev.data_envio)}
                  </td>
                  <td className="px-3 py-2">
                    {ev.status === 'validada' ? (
                      <Badge className="bg-status-success/10 text-status-success border-status-success/30 gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Validada
                      </Badge>
                    ) : (
                      <Badge className="bg-status-warning/10 text-status-warning border-status-warning/30 gap-1">
                        <Clock className="w-3 h-3" />
                        Pendente
                      </Badge>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={async () => {
                          const signedUrl = await getEvidenciaSignedUrl(ev.url);
                          if (signedUrl) window.open(signedUrl, '_blank');
                        }}
                        title="Visualizar"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={async () => {
                          const signedUrl = await getEvidenciaSignedUrl(ev.url);
                          if (signedUrl) {
                            const link = document.createElement('a');
                            link.href = signedUrl;
                            link.download = ev.nome_arquivo;
                            link.click();
                          }
                        }}
                        title="Download"
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                      {isAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateStatus(ev.id, ev.status === 'validada' ? 'pendente' : 'validada')}
                            title={ev.status === 'validada' ? 'Marcar como pendente' : 'Validar'}
                          >
                            <CheckCircle2 className={`w-4 h-4 ${ev.status === 'validada' ? 'text-status-success' : 'text-muted-foreground'}`} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => deleteEvidencia(ev.id, ev.url)}
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredEvidencias.length === 0 && (
          <div className="p-12 text-center text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="font-medium">
              {evidencias.length === 0 ? 'Nenhuma evidência cadastrada' : 'Nenhum resultado encontrado'}
            </p>
            <p className="text-sm mt-1">
              {evidencias.length === 0 && isAdmin && 'Clique em "Nova Evidência" para adicionar'}
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-border bg-muted/30 flex justify-between items-center text-xs text-muted-foreground">
        <span>{filteredEvidencias.length} de {evidencias.length} evidências</span>
        <span>
          {evidencias.filter(e => e.status === 'validada').length} validadas • 
          {evidencias.filter(e => e.status === 'pendente').length} pendentes
        </span>
      </div>

      {/* Upload Dialog */}
      <UploadEvidenciaDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onSuccess={fetchData}
      />
    </motion.div>
  );
}
