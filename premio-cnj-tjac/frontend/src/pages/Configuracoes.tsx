import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Users, Bell, Download, Settings2, Loader2, FileSpreadsheet, FileText, Database } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useSuperAdmin } from '@/hooks/useSuperAdmin';
import { useToast } from '@/hooks/use-toast';
import { useSystemSettings } from '@/hooks/useSystemSettings';
import { generateRelatorioIndicadores } from '@/lib/exportUtils';
import { ExportPlanoAcaoPdfDialog } from '@/components/configuracoes/ExportPlanoAcaoPdfDialog';
import type { Acao, Indicador, Evidencia } from '@/types/cnj';

export default function Configuracoes() {
  const { isAdmin, role } = useAuth();
  const { isSuperAdmin } = useSuperAdmin();
  const { toast } = useToast();
  const { settings, isLoading: settingsLoading, updateSetting } = useSystemSettings();

  const [exporting, setExporting] = useState<string | null>(null);
  const [sendingAlerts, setSendingAlerts] = useState(false);
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [exportDialogType, setExportDialogType] = useState<'pdf' | 'csv' | 'executivo' | 'backup'>('pdf');

  // Local state for general settings form
  const [tribunalName, setTribunalName] = useState('');
  const [anoPremio, setAnoPremio] = useState('');
  const [diasAlerta, setDiasAlerta] = useState(5);
  const [generalInitialized, setGeneralInitialized] = useState(false);

  // Sync from loaded settings
  if (settings && !generalInitialized) {
    setTribunalName(settings.general.tribunal_name);
    setAnoPremio(settings.general.ano_premio);
    setDiasAlerta(settings.general.dias_alerta_prazo);
    setGeneralInitialized(true);
  }

  // Fetch data for exports
  const { data: acoes = [] } = useQuery({
    queryKey: ['acoes-export'],
    queryFn: async () => {
      const { data, error } = await supabase.from('acoes').select('*').order('eixo');
      if (error) throw error;
      return data as Acao[];
    },
    enabled: !!role,
  });

  const { data: indicadores = [] } = useQuery({
    queryKey: ['indicadores-export'],
    queryFn: async () => {
      const { data, error } = await supabase.from('indicadores').select('*').order('eixo');
      if (error) throw error;
      return data.map(ind => ({
        ...ind,
        evolucao: [],
      })) as Indicador[];
    },
    enabled: !!role,
  });

  const { data: evidencias = [] } = useQuery({
    queryKey: ['evidencias-export'],
    queryFn: async () => {
      const { data, error } = await supabase.from('evidencias').select('*');
      if (error) throw error;
      return data as Evidencia[];
    },
    enabled: !!role,
  });

  const openExportDialog = (type: 'pdf' | 'csv' | 'executivo' | 'backup') => {
    setExportDialogType(type);
    setShowExportDialog(true);
  };

  const handleExport = async (type: string) => {
    setExporting(type);
    try {
      switch (type) {
        case 'indicadores':
          generateRelatorioIndicadores(indicadores);
          toast({ title: 'Sucesso', description: 'Relatório de Indicadores gerado! Use Ctrl+P para salvar como PDF.' });
          break;
      }
    } catch (error) {
      toast({ title: 'Erro', description: 'Erro ao exportar. Tente novamente.', variant: 'destructive' });
    } finally {
      setExporting(null);
    }
  };

  const handleSendAlerts = async () => {
    setSendingAlerts(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-deadline-alerts');
      if (error) throw error;
      
      toast({
        title: 'Alertas enviados',
        description: `${data.notifications_created || 0} notificações criadas, ${data.emails_sent || 0} emails enviados.`,
      });
    } catch (error) {
      console.error('Error sending alerts:', error);
      toast({
        title: 'Erro',
        description: 'Não foi possível enviar os alertas.',
        variant: 'destructive',
      });
    } finally {
      setSendingAlerts(false);
    }
  };

  const handleNotificationToggle = async (key: keyof typeof settings.notifications, value: boolean) => {
    if (!settings) return;
    const updated = { ...settings.notifications, [key]: value };
    updateSetting.mutate(
      { key: 'notifications', value: updated },
      {
        onSuccess: () => toast({ title: 'Salvo', description: 'Preferência de notificação atualizada.' }),
        onError: () => toast({ title: 'Erro', description: 'Não foi possível salvar.', variant: 'destructive' }),
      }
    );
  };

  const handleSaveGeneral = async () => {
    setSavingGeneral(true);
    updateSetting.mutate(
      {
        key: 'general',
        value: {
          tribunal_name: tribunalName,
          ano_premio: anoPremio,
          dias_alerta_prazo: diasAlerta,
        },
      },
      {
        onSuccess: () => {
          toast({ title: 'Salvo', description: 'Configurações do sistema atualizadas.' });
          setSavingGeneral(false);
        },
        onError: () => {
          toast({ title: 'Erro', description: 'Não foi possível salvar.', variant: 'destructive' });
          setSavingGeneral(false);
        },
      }
    );
  };

  return (
    <MainLayout title="Configurações" subtitle="Gerenciamento do sistema">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Perfis de Usuário */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Perfis de Usuário
            </CardTitle>
            <CardDescription>Gerencie os usuários e suas permissões no sistema</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Gerencie os perfis de acesso dos usuários: Administrador, Gestor de Unidade e Consulta.
            </p>
            <Button className="w-full" asChild>
              <Link to="/gerenciar-usuarios">Gerenciar Usuários</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Notificações */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Notificações
            </CardTitle>
            <CardDescription>Configure os alertas e notificações do sistema</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Alertas de prazo</p>
                <p className="text-sm text-muted-foreground">Notificar antes do vencimento</p>
              </div>
              <Switch
                checked={settings?.notifications.alertas_prazo ?? true}
                onCheckedChange={(v) => handleNotificationToggle('alertas_prazo', v)}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Ações atrasadas</p>
                <p className="text-sm text-muted-foreground">Alertas para ações atrasadas</p>
              </div>
              <Switch
                checked={settings?.notifications.acoes_atrasadas ?? true}
                onCheckedChange={(v) => handleNotificationToggle('acoes_atrasadas', v)}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Evidências pendentes</p>
                <p className="text-sm text-muted-foreground">Notificar quando há evidências para validar</p>
              </div>
              <Switch
                checked={settings?.notifications.evidencias_pendentes ?? true}
                onCheckedChange={(v) => handleNotificationToggle('evidencias_pendentes', v)}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Email de resumo semanal</p>
                <p className="text-sm text-muted-foreground">Receber relatório toda segunda-feira</p>
              </div>
              <Switch
                checked={settings?.notifications.email_resumo_semanal ?? false}
                onCheckedChange={(v) => handleNotificationToggle('email_resumo_semanal', v)}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            {isAdmin && (
              <>
                <Separator />
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={handleSendAlerts}
                  disabled={sendingAlerts}
                >
                  {sendingAlerts ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4 mr-2" />
                      Enviar Alertas de Prazo Agora
                    </>
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Exportação */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="w-5 h-5" />
              Exportação de Dados
            </CardTitle>
            <CardDescription>Exporte relatórios e dados do sistema com filtros avançados</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              variant="outline" 
              className="w-full justify-start gap-2"
              onClick={() => openExportDialog('csv')}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar Plano de Ação (Excel/CSV)
            </Button>
            <Button 
              variant="outline" 
              className="w-full justify-start gap-2"
              onClick={() => openExportDialog('pdf')}
            >
              <FileText className="w-4 h-4" />
              Exportar Plano de Ação (PDF) com Filtros
            </Button>
            <Button 
              variant="outline" 
              className="w-full justify-start gap-2"
              onClick={() => openExportDialog('executivo')}
            >
              <FileText className="w-4 h-4" />
              Relatório Executivo (HTML/PDF)
            </Button>
            <Button 
              variant="outline" 
              className="w-full justify-start gap-2"
              onClick={() => handleExport('indicadores')}
              disabled={exporting === 'indicadores'}
            >
              {exporting === 'indicadores' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              Relatório de Indicadores (HTML/PDF)
            </Button>
            {isSuperAdmin && (
              <Button 
                variant="outline" 
                className="w-full justify-start gap-2"
                onClick={() => openExportDialog('backup')}
              >
                <Database className="w-4 h-4" />
                Backup Completo (JSON)
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Sistema */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              Configurações do Sistema
            </CardTitle>
            <CardDescription>Parâmetros gerais da aplicação</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tribunal">Nome do Tribunal</Label>
              <Input
                id="tribunal"
                value={tribunalName}
                onChange={(e) => setTribunalName(e.target.value)}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ano">Ano do Prêmio</Label>
              <Input
                id="ano"
                value={anoPremio}
                onChange={(e) => setAnoPremio(e.target.value)}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prazo-alerta">Dias para alerta de prazo</Label>
              <Input
                id="prazo-alerta"
                type="number"
                value={diasAlerta}
                onChange={(e) => setDiasAlerta(Number(e.target.value))}
                disabled={!isAdmin || settingsLoading}
              />
            </div>
            <Button
              className="w-full"
              onClick={handleSaveGeneral}
              disabled={!isAdmin || savingGeneral || settingsLoading}
            >
              {savingGeneral ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                'Salvar Configurações'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      <ExportPlanoAcaoPdfDialog
        open={showExportDialog}
        onOpenChange={setShowExportDialog}
        acoes={acoes}
        indicadores={indicadores}
        evidencias={evidencias}
        exportType={exportDialogType}
      />
    </MainLayout>
  );
}
