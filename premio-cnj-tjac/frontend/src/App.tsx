import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { EdicaoProvider } from "@/hooks/useEdicao";
import AlterarSenha from "./pages/AlterarSenha";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import PlanoAcao from "./pages/PlanoAcao";
import Evidencias from "./pages/Evidencias";
import Indicadores from "./pages/Indicadores";
import Configuracoes from "./pages/Configuracoes";
import GerenciarUsuarios from "./pages/GerenciarUsuarios";
import Admin from "./pages/Admin";
import DashboardDetalhado from "./pages/DashboardDetalhado";
import Agenda from "./pages/Agenda";
import NotFound from "./pages/NotFound";
import SimuladorDiamante from "./pages/SimuladorDiamante";
import FormularioPrevio from "./pages/FormularioPrevio";

// Apps Script tem cota de execuções simultâneas: evita refetch agressivo.
export const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 15000, retry: 1 } },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <HashRouter>
          <AuthProvider>
            <EdicaoProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/plano-acao" element={<ProtectedRoute><PlanoAcao /></ProtectedRoute>} />
              <Route path="/evidencias" element={<ProtectedRoute><Evidencias /></ProtectedRoute>} />
              <Route path="/indicadores" element={<ProtectedRoute><Indicadores /></ProtectedRoute>} />
              <Route path="/agenda" element={<ProtectedRoute><Agenda /></ProtectedRoute>} />
              <Route path="/simulador-diamante" element={<ProtectedRoute><SimuladorDiamante /></ProtectedRoute>} />
              <Route path="/dashboard-detalhado" element={<ProtectedRoute><DashboardDetalhado /></ProtectedRoute>} />
              <Route path="/formulario-previo" element={<ProtectedRoute><FormularioPrevio /></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
              <Route path="/configuracoes" element={<ProtectedRoute><Configuracoes /></ProtectedRoute>} />
              <Route path="/gerenciar-usuarios" element={<ProtectedRoute><GerenciarUsuarios /></ProtectedRoute>} />
              <Route path="/alterar-senha" element={<ProtectedRoute><AlterarSenha /></ProtectedRoute>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </EdicaoProvider>
          </AuthProvider>
        </HashRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
