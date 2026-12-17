import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { KeyRound, Eye, EyeOff, ShieldCheck, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import logoTjac from '@/assets/logo-tjac.png';

/** Regras mínimas de senha (validadas também no servidor). */
export function validarSenha(senha: string): string | null {
  if (senha.length < 8) return 'A senha deve ter pelo menos 8 caracteres.';
  if (!/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return 'A senha deve conter letras e números.';
  if (senha === '1234' || /^(\d)\1+$/.test(senha)) return 'Escolha uma senha diferente da senha inicial.';
  return null;
}

/**
 * Troca de senha. Quando `obrigatoria`, é exibida no primeiro acesso (senha inicial 1234)
 * e bloqueia o restante do sistema até que uma senha pessoal seja definida.
 */
export default function AlterarSenha({ obrigatoria = false }: { obrigatoria?: boolean }) {
  const { user, changePassword, signOut } = useAuth();
  const navigate = useNavigate();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [confirma, setConfirma] = useState('');
  const [mostrar, setMostrar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    const msg = validarSenha(nova);
    if (msg) return setErro(msg);
    if (nova !== confirma) return setErro('A confirmação não confere com a nova senha.');
    setSalvando(true);
    try {
      await changePassword(nova, atual);
      toast.success('Senha alterada com sucesso!');
      navigate('/');
    } catch (err: any) {
      setErro(err?.message || 'Não foi possível alterar a senha.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/30 p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="w-full max-w-md">
        <Card className="border-border shadow-xl">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-20 h-20 bg-white rounded-xl flex items-center justify-center p-2 shadow-sm">
              <img src={logoTjac} alt="TJAC" className="w-full h-full object-contain" />
            </div>
            <CardTitle className="text-xl font-bold flex items-center justify-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" />
              {obrigatoria ? 'Defina sua senha pessoal' : 'Alterar senha'}
            </CardTitle>
            <CardDescription>
              {obrigatoria
                ? 'Este é o seu primeiro acesso. Por segurança, substitua a senha inicial antes de continuar.'
                : user?.email}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="atual">Senha atual{obrigatoria ? ' (senha inicial)' : ''}</Label>
                <Input id="atual" type={mostrar ? 'text' : 'password'} value={atual} onChange={(e) => setAtual(e.target.value)} required autoComplete="current-password" className="h-11" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nova">Nova senha</Label>
                <div className="relative">
                  <Input id="nova" type={mostrar ? 'text' : 'password'} value={nova} onChange={(e) => setNova(e.target.value)} required autoComplete="new-password" className="h-11 pr-10" />
                  <button type="button" onClick={() => setMostrar(!mostrar)} aria-label={mostrar ? 'Ocultar senhas' : 'Mostrar senhas'} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {mostrar ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres, com letras e números.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirma">Confirme a nova senha</Label>
                <Input id="confirma" type={mostrar ? 'text' : 'password'} value={confirma} onChange={(e) => setConfirma(e.target.value)} required autoComplete="new-password" className="h-11" />
              </div>
              {erro && (
                <div className="bg-destructive/10 border border-destructive/30 text-destructive rounded-lg p-3 text-sm text-center">{erro}</div>
              )}
              <Button type="submit" className="w-full h-11 gap-2" disabled={salvando}>
                <ShieldCheck className="w-4 h-4" />
                {salvando ? 'Salvando...' : 'Salvar nova senha'}
              </Button>
              {obrigatoria ? (
                <Button type="button" variant="ghost" className="w-full gap-2 text-muted-foreground" onClick={() => signOut()}>
                  <LogOut className="w-4 h-4" /> Sair
                </Button>
              ) : (
                <Button type="button" variant="ghost" className="w-full" onClick={() => navigate(-1)}>
                  Voltar
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
