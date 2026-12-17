import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { AIAssistant } from '@/components/ai/AIAssistant';
import { useIsMobile } from '@/hooks/use-mobile';

interface MainLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
}

export function MainLayout({ children, title, subtitle }: MainLayoutProps) {
  const isMobile = useIsMobile();

  return (
    <div className="min-h-[100dvh] bg-background">
      <Sidebar />
      <div className={isMobile ? 'pl-0 pb-[env(safe-area-inset-bottom)]' : 'pl-20 lg:pl-[280px] transition-all duration-300'}>
        <Header title={title} subtitle={subtitle} />
        <main className={isMobile ? 'p-3 pt-4 pb-20' : 'p-6 max-w-[1600px]'}>
          {children}
        </main>
      </div>
      <AIAssistant />
    </div>
  );
}
