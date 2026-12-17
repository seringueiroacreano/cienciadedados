import { useState, useCallback } from 'react';
import { getEvidenciaSignedUrl, getEvidenciaFilePath } from '@/lib/storageUtils';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Upload, Search, FileText, Image, FileSpreadsheet, Link2, CheckCircle, Clock, Eye, Trash2, Loader2, FileIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { UploadEvidenciaDialog } from '@/components/evidencias/UploadEvidenciaDialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const tipoIcons: Record<string, any> = {
  PDF: FileText,
  Excel: FileSpreadsheet,
  Word: FileText,
  Imagem: Image,
  Link: Link2,
  Arquivo: FileIcon,
};

export default function Evidencias() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Fetch evidências from database
  const { data: evidencias, isLoading } = useQuery({
    queryKey: ['evidencias'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('evidencias')
        .select(`
          *,
          acoes:acao_id (
            descricao,
            criterio
          )
        `)
        .order('data_envio', { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  // Calculate stats
  const stats = {
    total: evidencias?.length || 0,
    validadas: evidencias?.filter(e => e.status === 'validada').length || 0,
    pendentes: evidencias?.filter(e => e.status === 'pendente').length || 0,
  };

  // Fetch count of ações without evidence
  const { data: acoesSemEvidencia } = useQuery({
    queryKey: ['acoes-sem-evidencia'],
    queryFn: async () => {
      const { data: acoes } = await supabase.from('acoes').select('id');
      const { data: evidenciasAcoes } = await supabase.from('evidencias').select('acao_id');
      
      const acoesComEvidencia = new Set(evidenciasAcoes?.map(e => e.acao_id));
      return acoes?.filter(a => !acoesComEvidencia.has(a.id)).length || 0;
    },
  });

  // Filter evidências by search term
  const filteredEvidencias = evidencias?.filter(e => 
    e.nome_arquivo.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.responsavel.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (e.acoes as any)?.descricao?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = async () => {
    if (!deleteId) return;
    
    setDeleting(true);
    try {
      // Get the evidence record first
      const { data: evidencia } = await supabase
        .from('evidencias')
        .select('url')
        .eq('id', deleteId)
        .single();

      if (evidencia?.url) {
        const filePath = getEvidenciaFilePath(evidencia.url);
        if (filePath) {
          await supabase.storage
            .from('evidencias')
            .remove([filePath]);
        }
      }

      // Delete record from database
      const { error } = await supabase
        .from('evidencias')
        .delete()
        .eq('id', deleteId);

      if (error) throw error;

      toast.success('Evidência excluída com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['evidencias'] });
      queryClient.invalidateQueries({ queryKey: ['acoes-sem-evidencia'] });
    } catch (error: any) {
      console.error('Erro ao excluir evidência:', error);
      toast.error('Erro ao excluir evidência. Tente novamente.');
    } finally {
      setDeleting(false);
      setDeleteId(null);
    }
  };

  const handleValidar = async (id: string) => {
    try {
      const { error } = await supabase
        .from('evidencias')
        .update({ status: 'validada' })
        .eq('id', id);

      if (error) throw error;

      toast.success('Evidência validada!');
      queryClient.invalidateQueries({ queryKey: ['evidencias'] });
    } catch (error: any) {
      toast.error('Erro ao validar evidência. Tente novamente.');
    }
  };

  return (
    <MainLayout title="Evidências" subtitle="Gerenciamento de evidências e documentos comprobatórios">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total de Evidências</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Validadas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-status-success">{stats.validadas}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pendentes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-status-warning">{stats.pendentes}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ações sem Evidência</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-status-danger">{acoesSemEvidencia || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Upload and Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl border border-border shadow-card"
      >
        {/* Header */}
        <div className="p-6 border-b border-border">
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar evidências..." 
                className="pl-9"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button className="gap-2" onClick={() => setUploadDialogOpen(true)}>
              <Upload className="w-4 h-4" />
              Enviar Evidência
            </Button>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : filteredEvidencias?.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <FileText className="w-12 h-12 text-muted-foreground mb-4" />
            <h3 className="font-medium text-lg mb-2">Nenhuma evidência encontrada</h3>
            <p className="text-muted-foreground mb-4">
              {searchTerm ? 'Tente alterar os termos de busca.' : 'Clique no botão acima para enviar a primeira evidência.'}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Tipo</TableHead>
                <TableHead>Arquivo</TableHead>
                <TableHead>Ação Vinculada</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead>Data de Envio</TableHead>
                <TableHead>Responsável</TableHead>
                <TableHead className="text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEvidencias?.map((evidencia) => {
                const TipoIcon = tipoIcons[evidencia.tipo_arquivo] || FileText;
                const acao = evidencia.acoes as any;
                return (
                  <TableRow key={evidencia.id}>
                    <TableCell>
                      <div className="p-2 bg-muted rounded-lg w-fit">
                        <TipoIcon className="w-5 h-5 text-muted-foreground" />
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{evidencia.nome_arquivo}</p>
                      <p className="text-xs text-muted-foreground">{evidencia.tipo_arquivo}</p>
                    </TableCell>
                    <TableCell className="max-w-[200px]">
                      <p className="truncate text-sm" title={acao?.descricao}>
                        {acao?.criterio}: {acao?.descricao}
                      </p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={cn(
                          'gap-1 cursor-pointer',
                          evidencia.status === 'validada'
                            ? 'bg-status-success/10 text-status-success border-status-success/30'
                            : 'bg-status-warning/10 text-status-warning border-status-warning/30'
                        )}
                        onClick={() => {
                          if (isAdmin && evidencia.status === 'pendente') {
                            handleValidar(evidencia.id);
                          }
                        }}
                      >
                        {evidencia.status === 'validada' ? (
                          <CheckCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {evidencia.status === 'validada' ? 'Validada' : 'Pendente'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {format(new Date(evidencia.data_envio), 'dd/MM/yyyy', { locale: ptBR })}
                    </TableCell>
                    <TableCell className="text-sm">{evidencia.responsavel}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8"
                          onClick={async () => {
                            const url = await getEvidenciaSignedUrl(evidencia.url);
                            if (url) window.open(url, '_blank');
                            else toast.error('Erro ao gerar link do arquivo.');
                          }}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        {isAdmin && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleteId(evidencia.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </motion.div>

      {/* Upload Dialog */}
      <UploadEvidenciaDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['evidencias'] });
          queryClient.invalidateQueries({ queryKey: ['acoes-sem-evidencia'] });
        }}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Evidência</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta evidência? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}
