import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { StatusAcao, EixoCNJ, STATUS_LABELS, EIXO_LABELS } from '@/types/cnj';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Eye, Calendar, User, Building2, FileText } from 'lucide-react';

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

interface ViewAcaoDialogProps {
  acao: Acao | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ViewAcaoDialog({ acao, open, onOpenChange }: ViewAcaoDialogProps) {
  if (!acao) return null;

  const formatDate = (dateStr: string) =>
    format(new Date(dateStr), 'dd/MM/yyyy', { locale: ptBR });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5" />
            Detalhes da Ação
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className={cn('text-xs', eixoStyles[acao.eixo])}>
              {EIXO_LABELS[acao.eixo]}
            </Badge>
            <Badge variant="outline" className={cn('text-xs', statusStyles[acao.status])}>
              {STATUS_LABELS[acao.status]}
            </Badge>
          </div>

          <div>
            <h4 className="text-sm font-medium text-muted-foreground mb-1">Descrição</h4>
            <p className="text-sm text-foreground">{acao.descricao}</p>
          </div>

          {acao.artigo && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" /> Referência
                </h4>
                <p className="text-sm text-foreground">{acao.artigo}</p>
              </div>
              {acao.requisito_atual && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">Requisito</h4>
                  <p className="text-sm text-foreground">{acao.requisito_atual}</p>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> Unidade Responsável
              </h4>
              <p className="text-sm text-foreground">{acao.unidade_responsavel}</p>
            </div>
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1">
                <User className="w-3.5 h-3.5" /> Responsável
              </h4>
              <p className="text-sm text-foreground">{acao.responsavel}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Prazo Inicial
              </h4>
              <p className="text-sm text-foreground">{formatDate(acao.prazo_inicial)}</p>
            </div>
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Prazo Final
              </h4>
              <p className="text-sm text-foreground">{formatDate(acao.prazo_final)}</p>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-medium text-muted-foreground mb-2">Execução</h4>
            <div className="flex items-center gap-3">
              <Progress value={acao.percentual_execucao} className="h-3 flex-1" />
              <span className="text-sm font-semibold">{acao.percentual_execucao}%</span>
            </div>
          </div>

          {acao.observacoes && (
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-1">Observações</h4>
              <p className="text-sm text-foreground bg-muted/50 rounded-lg p-3">{acao.observacoes}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
