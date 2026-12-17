import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { getEvidenciaSignedUrl, getEvidenciaFilePath } from '@/lib/storageUtils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Paperclip,
  Upload,
  Link2,
  ExternalLink,
  Trash2,
  FileText,
  Save,
  Download,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface EvidenciaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemId: string;
  titulo: string;
  evidenciaNome: string | null;
  evidenciaUrl: string | null;
  evidenciaLink: string | null;
  evidenciaValidada?: boolean;
  isAdmin: boolean;
  onSaved: () => void;
}

const MAX_SIZE = 10 * 1024 * 1024; // 10MB

type PendingAction = null | 'arquivo' | 'link';

export function EvidenciaDialog({
  open,
  onOpenChange,
  itemId,
  titulo,
  evidenciaNome,
  evidenciaUrl,
  evidenciaLink,
  evidenciaValidada = false,
  isAdmin,
  onSaved,
}: EvidenciaDialogProps) {
  const [nome, setNome] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<PendingAction>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setNome(evidenciaNome || '');
      setLink(evidenciaLink || '');
      setFile(null);
    }
  }, [open, evidenciaNome, evidenciaLink]);

  const openFile = async (download: boolean) => {
    if (!evidenciaUrl) return;
    const signed = await getEvidenciaSignedUrl(evidenciaUrl);
    if (!signed) {
      toast({ title: 'Erro', description: 'Não foi possível abrir o arquivo.', variant: 'destructive' });
      return;
    }
    if (download) {
      const a = document.createElement('a');
      a.href = signed;
      a.download = evidenciaNome || 'evidencia';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      window.open(signed, '_blank');
    }
  };

  const requestUpload = () => {
    if (!file) {
      toast({ title: 'Selecione um arquivo', variant: 'destructive' });
      return;
    }
    if (file.size > MAX_SIZE) {
      toast({ title: 'Arquivo muito grande', description: 'O limite é de 10MB.', variant: 'destructive' });
      return;
    }
    setConfirmAction('arquivo');
  };

  const requestLink = () => {
    if (!link) {
      toast({ title: 'Informe o link', variant: 'destructive' });
      return;
    }
    setConfirmAction('link');
  };

  const handleUpload = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `premio/${itemId}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('evidencias').upload(path, file);
      if (upErr) throw upErr;

      const { error } = await supabase
        .from('itens_premio')
        .update({
          evidencia_url: path,
          evidencia_nome: nome || file.name,
          evidencia_validada: false,
          evidencia_validada_em: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', itemId);
      if (error) throw error;

      setConfirmAction(null);
      toast({
        title: '✓ Evidência anexada com sucesso',
        description: 'O arquivo foi enviado e vinculado ao item.',
      });
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      setConfirmAction(null);
      toast({ title: 'Erro no upload', description: err.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLink = async () => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from('itens_premio')
        .update({
          evidencia_link: link,
          evidencia_nome: nome || link,
          evidencia_validada: false,
          evidencia_validada_em: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', itemId);
      if (error) throw error;
      setConfirmAction(null);
      toast({
        title: '✓ Link da evidência salvo',
        description: 'O link foi registrado e vinculado ao item.',
      });
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      setConfirmAction(null);
      toast({ title: 'Erro ao salvar', description: err.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (tipo: 'arquivo' | 'link') => {
    setBusy(true);
    try {
      if (tipo === 'arquivo' && evidenciaUrl) {
        await supabase.storage.from('evidencias').remove([getEvidenciaFilePath(evidenciaUrl)]);
      }
      const update = tipo === 'arquivo' ? { evidencia_url: null } : { evidencia_link: null };
      const { error } = await supabase
        .from('itens_premio')
        .update({ ...update, updated_at: new Date().toISOString() })
        .eq('id', itemId);
      if (error) throw error;
      toast({ title: 'Evidência removida' });
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: 'Erro ao remover', description: err.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const toggleValidacao = async (checked: boolean) => {
    setBusy(true);
    try {
      const { error } = await supabase
        .from('itens_premio')
        .update({
          evidencia_validada: checked,
          evidencia_validada_em: checked ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', itemId);
      if (error) throw error;
      toast({
        title: checked ? '✓ Evidência validada' : 'Validação removida',
        description: checked
          ? 'A evidência foi marcada como validada.'
          : 'A evidência voltou para pendente de validação.',
      });
      onSaved();
    } catch (err: any) {
      toast({ title: 'Erro ao atualizar validação', description: err.message, variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Paperclip className="w-5 h-5 text-primary" />
              Evidência
            </DialogTitle>
            <DialogDescription className="line-clamp-2">{titulo}</DialogDescription>
          </DialogHeader>

          {/* Evidências existentes */}
          {(evidenciaUrl || evidenciaLink) && (
            <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground">Evidência atual</p>
                <Badge
                  variant="outline"
                  className={
                    evidenciaValidada
                      ? 'gap-1 bg-status-success/10 text-status-success border-status-success/30'
                      : 'gap-1 bg-status-warning/10 text-status-warning border-status-warning/30'
                  }
                >
                  {evidenciaValidada ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                  {evidenciaValidada ? 'Validada' : 'Pendente de validação'}
                </Badge>
              </div>
              {evidenciaUrl && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => openFile(false)}
                    className="flex items-center gap-2 text-sm text-primary hover:underline truncate"
                  >
                    <FileText className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{evidenciaNome || 'Arquivo anexado'}</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openFile(true)} title="Baixar">
                      <Download className="w-4 h-4 text-primary" />
                    </Button>
                    {isAdmin && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemove('arquivo')} disabled={busy}>
                        <Trash2 className="w-4 h-4 text-status-danger" />
                      </Button>
                    )}
                  </div>
                </div>
              )}
              {evidenciaLink && (
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={evidenciaLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-primary hover:underline truncate"
                  >
                    <ExternalLink className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{evidenciaNome || evidenciaLink}</span>
                  </a>
                  {isAdmin && (
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemove('link')} disabled={busy}>
                      <Trash2 className="w-4 h-4 text-status-danger" />
                    </Button>
                  )}
                </div>
              )}

              {isAdmin && (
                <div className="flex items-center justify-between pt-2 mt-1 border-t border-border">
                  <Label htmlFor="validar-evidencia" className="text-xs text-muted-foreground">
                    Marcar evidência como validada
                  </Label>
                  <Switch
                    id="validar-evidencia"
                    checked={evidenciaValidada}
                    onCheckedChange={toggleValidacao}
                    disabled={busy}
                  />
                </div>
              )}
            </div>
          )}

          {(isAdmin || !(evidenciaUrl || evidenciaLink)) ? (
            <Tabs defaultValue="arquivo">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="arquivo" className="gap-1.5">
                  <Upload className="w-4 h-4" /> Arquivo
                </TabsTrigger>
                <TabsTrigger value="link" className="gap-1.5">
                  <Link2 className="w-4 h-4" /> Link
                </TabsTrigger>
              </TabsList>

              <TabsContent value="arquivo" className="space-y-3 pt-3">
                <div className="space-y-2">
                  <Label>Nome da evidência</Label>
                  <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Relatório de produtividade 2025" />
                </div>
                <div className="space-y-2">
                  <Label>Arquivo (PDF, XLS, etc. — até 10MB)</Label>
                  <Input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.xls,.xlsx,.doc,.docx,.ppt,.pptx,.csv,.png,.jpg,.jpeg"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </div>
                <Button onClick={requestUpload} disabled={busy} className="w-full">
                  <Upload className="w-4 h-4 mr-1" />
                  {busy ? 'Enviando...' : 'Enviar arquivo'}
                </Button>
              </TabsContent>

              <TabsContent value="link" className="space-y-3 pt-3">
                <div className="space-y-2">
                  <Label>Nome da evidência</Label>
                  <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Painel de indicadores" />
                </div>
                <div className="space-y-2">
                  <Label>Link (painel, relatório ou página web)</Label>
                  <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." />
                </div>
                <Button onClick={requestLink} disabled={busy} className="w-full">
                  <Save className="w-4 h-4 mr-1" />
                  {busy ? 'Salvando...' : 'Salvar link'}
                </Button>
              </TabsContent>
            </Tabs>
          ) : (
            !evidenciaUrl && !evidenciaLink && (
              <p className="text-sm italic text-muted-foreground py-4 text-center">
                Nenhuma evidência registrada.
              </p>
            )
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmAction !== null} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === 'arquivo' ? 'Confirmar envio do arquivo?' : 'Confirmar salvamento do link?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === 'arquivo'
                ? 'O arquivo selecionado será anexado a este item e substituirá qualquer arquivo anterior. A evidência ficará como pendente de validação.'
                : 'O link informado será vinculado a este item e substituirá qualquer link anterior. A evidência ficará como pendente de validação.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (confirmAction === 'arquivo') handleUpload();
                else handleSaveLink();
              }}
              disabled={busy}
            >
              {busy ? 'Processando...' : 'Confirmar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
