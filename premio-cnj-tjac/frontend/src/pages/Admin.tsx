import { useEdicao } from '@/hooks/useEdicao';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { useAuth } from '@/hooks/useAuth';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AcoesSpreadsheet } from '@/components/admin/AcoesSpreadsheet';
import { IndicadoresSpreadsheet } from '@/components/admin/IndicadoresSpreadsheet';
import { EvidenciasSpreadsheet } from '@/components/admin/EvidenciasSpreadsheet';
import { Badge } from '@/components/ui/badge';
import { Table2, BarChart3, FileText, Shield } from 'lucide-react';

export default function Admin() {
  const { user, loading, isAdmin } = useAuth();
  const { edicao } = useEdicao();
  const [activeTab, setActiveTab] = useState('acoes');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <MainLayout 
      title="Administração do Sistema" 
      subtitle={`Gerenciamento de dados do Prêmio CNJ de Qualidade ${edicao}`}
    >
      <div className="space-y-6">
        {/* Status Banner */}
        <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50 border border-border">
          <div className="p-2 rounded-full bg-primary/10">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-foreground">
              {isAdmin ? 'Modo Administrador Ativo' : 'Modo Visualização'}
            </p>
            <p className="text-sm text-muted-foreground">
              {isAdmin 
                ? 'Você pode editar todos os dados do sistema'
                : 'Você pode visualizar os dados, mas não editá-los'}
            </p>
          </div>
          <Badge variant={isAdmin ? 'default' : 'secondary'}>
            {isAdmin ? 'Administrador' : 'Avaliador'}
          </Badge>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full max-w-md grid-cols-3">
            <TabsTrigger value="acoes" className="gap-2">
              <Table2 className="w-4 h-4" />
              <span className="hidden sm:inline">Ações</span>
            </TabsTrigger>
            <TabsTrigger value="indicadores" className="gap-2">
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Indicadores</span>
            </TabsTrigger>
            <TabsTrigger value="evidencias" className="gap-2">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Evidências</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="acoes" className="mt-6">
            <AcoesSpreadsheet />
          </TabsContent>

          <TabsContent value="indicadores" className="mt-6">
            <IndicadoresSpreadsheet />
          </TabsContent>

          <TabsContent value="evidencias" className="mt-6">
            <EvidenciasSpreadsheet />
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
