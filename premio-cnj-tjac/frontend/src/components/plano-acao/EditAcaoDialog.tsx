import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Edit } from 'lucide-react';
import { StatusAcao, EixoCNJ, STATUS_LABELS, EIXO_LABELS } from '@/types/cnj';
import { toast } from 'sonner';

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

interface EditAcaoDialogProps {
  acao: Acao | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditAcaoDialog({ acao, open, onOpenChange }: EditAcaoDialogProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    descricao: '',
    responsavel: '',
    unidade_responsavel: '',
    prazo_inicial: '',
    prazo_final: '',
    status: 'planejada' as StatusAcao,
    percentual_execucao: 0,
    observacoes: '',
  });

  useEffect(() => {
    if (acao) {
      setForm({
        descricao: acao.descricao,
        responsavel: acao.responsavel,
        unidade_responsavel: acao.unidade_responsavel,
        prazo_inicial: acao.prazo_inicial,
        prazo_final: acao.prazo_final,
        status: acao.status,
        percentual_execucao: acao.percentual_execucao,
        observacoes: acao.observacoes || '',
      });
    }
  }, [acao]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!acao) return;
      const { error } = await supabase
        .from('acoes')
        .update({
          descricao: form.descricao,
          responsavel: form.responsavel,
          unidade_responsavel: form.unidade_responsavel,
          prazo_inicial: form.prazo_inicial,
          prazo_final: form.prazo_final,
          status: form.status,
          percentual_execucao: form.percentual_execucao,
          observacoes: form.observacoes || null,
        })
        .eq('id', acao.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['acoes-plano'] });
      toast.success('Ação atualizada com sucesso!');
      onOpenChange(false);
    },
    onError: () => {
      toast.error('Erro ao atualizar ação.');
    },
  });

  if (!acao) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="w-5 h-5" />
            Editar Ação
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Descrição</Label>
            <Textarea
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Responsável</Label>
              <Input
                value={form.responsavel}
                onChange={(e) => setForm({ ...form, responsavel: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Unidade Responsável</Label>
              <Input
                value={form.unidade_responsavel}
                onChange={(e) => setForm({ ...form, unidade_responsavel: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Prazo Inicial</Label>
              <Input
                type="date"
                value={form.prazo_inicial}
                onChange={(e) => setForm({ ...form, prazo_inicial: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Prazo Final</Label>
              <Input
                type="date"
                value={form.prazo_final}
                onChange={(e) => setForm({ ...form, prazo_final: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as StatusAcao })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Execução: {form.percentual_execucao}%</Label>
              <Slider
                value={[form.percentual_execucao]}
                onValueChange={([v]) => setForm({ ...form, percentual_execucao: v })}
                max={100}
                step={5}
                className="mt-3"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
              rows={2}
              placeholder="Opcional..."
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
