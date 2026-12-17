import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Upload, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface UploadEvidenciaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function UploadEvidenciaDialog({ open, onOpenChange, onSuccess }: UploadEvidenciaDialogProps) {
  const { user } = useAuth();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [acaoId, setAcaoId] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [uploading, setUploading] = useState(false);

  // Fetch ações for the select dropdown
  const { data: acoes } = useQuery({
    queryKey: ['acoes-for-upload'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('acoes')
        .select('id, descricao, criterio')
        .order('criterio');
      
      if (error) throw error;
      return data;
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Arquivo muito grande. Máximo permitido: 10MB');
        return;
      }
      setSelectedFile(file);
    }
  };

  const getFileType = (fileName: string): string => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return 'PDF';
      case 'xlsx':
      case 'xls':
        return 'Excel';
      case 'doc':
      case 'docx':
        return 'Word';
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
        return 'Imagem';
      default:
        return 'Arquivo';
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !acaoId || !user) {
      toast.error('Selecione um arquivo e uma ação');
      return;
    }

    setUploading(true);

    try {
      // Generate unique file name scoped to the uploading user (ownership prefix)
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${user.id}/${acaoId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

      // Upload file to storage
      const { error: uploadError } = await supabase.storage
        .from('evidencias')
        .upload(fileName, selectedFile);

      if (uploadError) throw uploadError;

      // Store file path (bucket is private, use signed URLs to access)
      const storedPath = fileName;

      // Get user profile for responsavel name
      const { data: profile } = await supabase
        .from('profiles')
        .select('nome')
        .eq('user_id', user.id)
        .single();

      // Insert record in evidencias table
      const { error: insertError } = await supabase
        .from('evidencias')
        .insert({
          acao_id: acaoId,
          nome_arquivo: selectedFile.name,
          tipo_arquivo: getFileType(selectedFile.name),
          url: storedPath,
          responsavel: profile?.nome || user.email || 'Usuário',
          observacoes: observacoes || null,
          status: 'pendente',
        });

      if (insertError) throw insertError;

      toast.success('Evidência enviada com sucesso!');
      
      // Reset form
      setSelectedFile(null);
      setAcaoId('');
      setObservacoes('');
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error('Erro ao enviar evidência:', error);
      toast.error('Erro ao enviar evidência. Tente novamente.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Enviar Evidência
          </DialogTitle>
          <DialogDescription>
            Faça upload de um documento comprobatório para uma ação do plano.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* File Input */}
          <div className="space-y-2">
            <Label htmlFor="file">Arquivo</Label>
            <div className="flex items-center gap-2">
              <Input
                id="file"
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif"
                className="cursor-pointer"
              />
            </div>
            {selectedFile && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted p-2 rounded">
                <FileText className="w-4 h-4" />
                <span className="truncate">{selectedFile.name}</span>
                <span className="text-xs">({(selectedFile.size / 1024).toFixed(1)} KB)</span>
              </div>
            )}
          </div>

          {/* Ação Select */}
          <div className="space-y-2">
            <Label htmlFor="acao">Ação Vinculada</Label>
            <Select value={acaoId} onValueChange={setAcaoId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma ação" />
              </SelectTrigger>
              <SelectContent>
                {acoes?.map((acao) => (
                  <SelectItem key={acao.id} value={acao.id}>
                    <span className="font-medium">{acao.criterio}</span>
                    <span className="text-muted-foreground ml-2 truncate">
                      - {acao.descricao.substring(0, 50)}...
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Observações */}
          <div className="space-y-2">
            <Label htmlFor="observacoes">Observações (opcional)</Label>
            <Textarea
              id="observacoes"
              placeholder="Adicione informações relevantes sobre a evidência..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={uploading}>
            Cancelar
          </Button>
          <Button onClick={handleUpload} disabled={uploading || !selectedFile || !acaoId}>
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Enviando...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Enviar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
