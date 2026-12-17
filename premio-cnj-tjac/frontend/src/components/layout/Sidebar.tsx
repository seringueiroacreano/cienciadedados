import { useEdicao } from '@/hooks/useEdicao';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  ClipboardList,
  FileCheck,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Table2,
  Building2,
  Menu,
  X,
  CalendarDays,
  Gem,
  FileText,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { useIsMobile } from '@/hooks/use-mobile';
import logoTjac from '@/assets/logo-tjac.png';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

const menuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
  { icon: Building2, label: 'Detalhado', path: '/dashboard-detalhado' },
  { icon: FileText, label: 'Formulário Prévio', path: '/formulario-previo' },
  { icon: ClipboardList, label: 'Plano de Ação', path: '/plano-acao' },
  { icon: FileCheck, label: 'Evidências', path: '/evidencias' },
  { icon: BarChart3, label: 'Indicadores', path: '/indicadores' },
  { icon: CalendarDays, label: 'Agenda', path: '/agenda' },
  { icon: Gem, label: 'Simulador', path: '/simulador-diamante' },
  { icon: Table2, label: 'Administração', path: '/admin', adminOnly: false },
  { icon: Users, label: 'Usuários', path: '/gerenciar-usuarios', adminOnly: true },
  { icon: Settings, label: 'Configurações', path: '/configuracoes' },
];

function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut, isAdmin } = useAuth();
  const { edicao, edicoes, ativa, encerradas, setEdicao } = useEdicao();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="flex flex-col h-full">
      {/* Logo TJAC */}
      <div className="flex items-center gap-3 p-4 border-b border-sidebar-border">
        <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-white flex items-center justify-center p-1">
          <img src={logoTjac} alt="TJAC" className="w-full h-full object-contain" />
        </div>
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <p className="text-sidebar-foreground font-bold text-sm leading-tight">
                Planos de Ação
              </p>
              <p className="text-sidebar-foreground/60 text-xs leading-tight">Prêmio CNJ de Qualidade · TJAC</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Seletor de edição (memória 2025/2026; vigente 2027) */}
      {!collapsed && (
        <div className="px-4 pt-4">
          <label className="block text-[10px] uppercase tracking-wider text-sidebar-foreground/50 mb-1">Edição do Prêmio</label>
          <select
            value={edicao}
            onChange={(e) => setEdicao(e.target.value)}
            className="w-full rounded-lg bg-sidebar-accent text-sidebar-foreground text-sm px-3 py-2 border border-sidebar-border focus:outline-none focus:ring-2 focus:ring-sidebar-ring"
            aria-label="Selecionar edição do Prêmio CNJ"
          >
            {edicoes.map((e) => (
              <option key={e} value={e} className="text-foreground">
                {e}{encerradas.includes(e) ? ' · memória' : e === ativa ? ' · vigente' : ''}
              </option>
            ))}
          </select>
        </div>
      )}
      {collapsed && (
        <div className="px-2 pt-4 text-center text-xs font-bold text-sidebar-foreground/80" title={`Edição ${edicao}`}>{edicao}</div>
      )}

      {/* Navigation */}
      <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto">
        {menuItems.filter((item) => !item.adminOnly || isAdmin).map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 group relative',
                isActive
                  ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
              )}
            >
              <item.icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-sidebar-primary-foreground')} />
              <AnimatePresence>
                {!collapsed && (
                  <motion.span
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 0 }}
                    transition={{ duration: 0.2 }}
                    className="font-medium overflow-hidden whitespace-nowrap"
                  >
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-foreground text-background text-sm rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
                  {item.label}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Info & Logout */}
      <div className="p-3 border-t border-sidebar-border">
        {user && !collapsed && (
          <div className="px-3 py-2 mb-2">
            <p className="text-xs text-sidebar-foreground/60 truncate">
              {user.email}
            </p>
            <p className="text-[10px] text-sidebar-foreground/50">{isAdmin ? 'Administrador' : 'Avaliador'}
            </p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className={cn(
            'flex items-center gap-3 px-3 py-3 rounded-lg w-full transition-all duration-200',
            'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
          )}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
                className="font-medium overflow-hidden whitespace-nowrap"
              >
                Sair
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useIsMobile();

  // Mobile: hamburger + sheet drawer
  if (isMobile) {
    return (
      <>
        <button
          onClick={() => setMobileOpen(true)}
          className="fixed top-3 left-3 z-50 w-11 h-11 rounded-lg bg-sidebar text-sidebar-foreground flex items-center justify-center shadow-lg mt-[env(safe-area-inset-top)]"
          aria-label="Abrir menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-[280px] p-0 bg-sidebar border-sidebar-border">
            <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
            <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>
      </>
    );
  }

  // Desktop: original fixed sidebar
  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 80 : 280 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className="fixed left-0 top-0 h-screen bg-sidebar flex flex-col z-50 shadow-xl"
    >
      <SidebarContent collapsed={collapsed} />

      {/* Toggle Button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-1/2 transform -translate-y-1/2 w-6 h-6 bg-sidebar-primary text-sidebar-primary-foreground rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform"
      >
        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </motion.aside>
  );
}
