import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { UsersRound } from 'lucide-react';

/**
 * Cadastro em lote de avaliadores. Uma linha por pessoa:
 *   email@tjac.jus.br;Nome Completo;UNIDADE
 * Todos entram como Avaliador, com senha inicial 1234 e troca obrigatória no 1º acesso.
 */
export function CadastroLoteDialog() {
  const [open, setOpen] = useState(false);
  const [texto, setTexto] = useState('');
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean);

  const enviar = async () => {
    setBusy(true);
    try {
      const lista = linhas.map((l) => {
        const [email, nome, unidade] = l.split(/[;\t,]/).map((p) => (p || '').trim());
        return { email: email.toLowerCase(), nome: nome || email.split('@')[0], unidade: unidade || null, role: 'avaliador' };
      });
      const { data, error } = await supabase.functions.invoke('create-users-batch', { body: { lista } });
      if (error) throw error;
      toast({
        title: 'Cadastro em lote concluído',
        description: `${data?.criados ?? 0} criado(s), ${data?.existentes ?? 0} já existente(s), ${data?.invalidos ?? 0} inválido(s).`,
      });
      queryClient.invalidateQueries({ queryKey: ['users-with-roles'] });
      setTexto('');
      setOpen(false);
    } catch (e: any) {
      toast({ title: 'Erro', description: e?.message || 'Falha no cadastro em lote.', variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <UsersRound className="w-4 h-4" /> Cadastro em lote
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Cadastro em lote de avaliadores</DialogTitle>
          <DialogDescription>
            Uma pessoa por linha, no formato <code>email@tjac.jus.br;Nome Completo;UNIDADE</code>. Todos recebem o
            perfil Avaliador e a senha inicial 1234, com troca obrigatória no primeiro acesso.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={10}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={'maria.souza@tjac.jus.br;Maria Souza;SEGEP\njoao.lima@tjac.jus.br;João Lima;SETIC'}
          className="font-mono text-xs"
        />
        <DialogFooter>
          <span className="text-xs text-muted-foreground mr-auto self-center">{linhas.length} linha(s)</span>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={enviar} disabled={busy || linhas.length === 0}>{busy ? 'Cadastrando...' : 'Cadastrar'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
