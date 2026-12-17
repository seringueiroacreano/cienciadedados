import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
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
import { Textarea } from '@/components/ui/textarea';
import { FileText, Save, CheckCircle2 } from 'lucide-react';

interface ObservacaoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemId: string;
  titulo: string;
  valorInicial: string;
  isAdmin: boolean;
  onSaved: () => void;
}

export function ObservacaoDialog({
  open,
  onOpenChange,
  itemId,
  titulo,
  valorInicial,
  isAdmin,
  onSaved,
}: ObservacaoDialogProps) {
  const [texto, setTexto] = useState(valorInicial);
  // Avaliadores podem INCLUIR observação quando ainda não existe; alterar é exclusivo do administrador.
  const podeEditar = isAdmin || !valorInicial;
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [success, setSuccess] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setTexto(valorInicial);
      setSuccess(false);
    }
  }, [open, valorInicial]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('itens_premio')
        .update({ observacoes: texto || null, updated_at: new Date().toISOString() })
        .eq('id', itemId);
      if (error) throw error;
      setConfirmOpen(false);
      setSuccess(true);
      toast({
        title: '✓ Observação salva com sucesso',
        description: 'A alteração foi aplicada e já está visível na planilha.',
      });
      onSaved();
      setTimeout(() => onOpenChange(false), 1100);
    } catch (err: any) {
      setConfirmOpen(false);
      toast({ title: 'Erro ao salvar', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[640px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              Observações {podeEditar ? (isAdmin ? '— Edição' : '— Inclusão') : '— Visualização Executiva'}
            </DialogTitle>
            <DialogDescription className="line-clamp-2">{titulo}</DialogDescription>
          </DialogHeader>

          {success ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-status-success">
              <CheckCircle2 className="w-12 h-12" />
              <p className="font-medium">Observação atualizada!</p>
            </div>
          ) : podeEditar ? (
            <Textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={10}
              placeholder="Inclua aqui as observações e justificativas..."
              className="text-sm leading-relaxed text-justify min-h-[220px]"
            />
          ) : (
            <div className="rounded-lg border border-border bg-muted/20 p-4 max-h-[360px] overflow-y-auto">
              {texto ? (
                <p className="text-sm leading-relaxed text-justify whitespace-pre-wrap text-foreground">
                  {texto}
                </p>
              ) : (
                <p className="text-sm italic text-muted-foreground">Nenhuma observação registrada.</p>
              )}
            </div>
          )}

          {!success && (
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {podeEditar ? 'Cancelar' : 'Fechar'}
              </Button>
              {podeEditar && (
                <Button onClick={() => setConfirmOpen(true)} disabled={saving}>
                  <Save className="w-4 h-4 mr-1" />
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar atualização da observação?</AlertDialogTitle>
            <AlertDialogDescription>
              O texto informado substituirá a observação atual deste item. Deseja continuar?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); handleSave(); }} disabled={saving}>
              {saving ? 'Salvando...' : 'Confirmar e salvar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
