import { useState } from 'react';
import { getEvidenciaSignedUrl } from '@/lib/storageUtils';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  FileText,
  Link2,
  ExternalLink,
  Download,
  Paperclip,
  CheckCircle2,
  Clock,
  Pencil,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  evidenciaNome: string | null;
  evidenciaUrl: string | null;
  evidenciaLink: string | null;
  evidenciaValidada: boolean;
  isAdmin: boolean;
  onManage: () => void;
}

export function EvidenciaInlinePreview({
  evidenciaNome,
  evidenciaUrl,
  evidenciaLink,
  evidenciaValidada,
  isAdmin,
  onManage,
}: Props) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const hasEvidencia = !!(evidenciaUrl || evidenciaLink);

  const openFile = async (download: boolean) => {
    if (!evidenciaUrl) return;
    setLoading(true);
    try {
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
    } finally {
      setLoading(false);
    }
  };

  if (!hasEvidencia) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-7 w-full justify-center gap-1.5 text-[11px] font-normal"
        onClick={onManage}
      >
        <Paperclip className="w-3.5 h-3.5 flex-shrink-0 text-muted-foreground" />
        <span className="truncate">Anexar</span>
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1.5 w-full">
      {/* Status de validação */}
      <Badge
        variant="outline"
        className={cn(
          'text-[9px] gap-1 px-1.5 py-0.5 whitespace-nowrap',
          evidenciaValidada
            ? 'bg-status-success/10 text-status-success border-status-success/30'
            : 'bg-status-warning/10 text-status-warning border-status-warning/30'
        )}
      >
        {evidenciaValidada ? (
          <CheckCircle2 className="w-3 h-3" />
        ) : (
          <Clock className="w-3 h-3" />
        )}
        {evidenciaValidada ? 'Validada' : 'Pendente'}
      </Badge>

      {/* Nome / tipo */}
      <div className="flex items-center gap-1 max-w-full">
        {evidenciaUrl ? (
          <FileText className="w-3 h-3 flex-shrink-0 text-primary" />
        ) : (
          <Link2 className="w-3 h-3 flex-shrink-0 text-primary" />
        )}
        <span className="text-[10px] leading-tight truncate max-w-[110px]" title={evidenciaNome || ''}>
          {evidenciaNome || (evidenciaUrl ? 'Arquivo' : 'Link')}
        </span>
      </div>

      {/* Ações */}
      <div className="flex items-center justify-center gap-1 w-full flex-wrap">
        {evidenciaUrl && (
          <>
            <Button
              variant="secondary"
              size="sm"
              className="h-6 px-1.5 gap-1 text-[10px]"
              disabled={loading}
              onClick={() => openFile(false)}
            >
              <ExternalLink className="w-3 h-3" /> Abrir
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              disabled={loading}
              onClick={() => openFile(true)}
              title="Baixar"
            >
              <Download className="w-3 h-3" />
            </Button>
          </>
        )}
        {evidenciaLink && (
          <a href={evidenciaLink} target="_blank" rel="noopener noreferrer">
            <Button variant="secondary" size="sm" className="h-6 px-1.5 gap-1 text-[10px]">
              <ExternalLink className="w-3 h-3" /> Link
            </Button>
          </a>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={onManage}
          title={isAdmin ? 'Gerenciar evidência' : 'Ver evidência'}
        >
          <Pencil className="w-3 h-3 text-muted-foreground" />
        </Button>
      </div>
    </div>
  );
}
