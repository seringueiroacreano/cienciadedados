import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  trend?: {
    value: number;
    positive: boolean;
  };
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  delay?: number;
}

const variantStyles = {
  default: 'bg-card border-0',
  primary: 'bg-primary text-primary-foreground border-0',
  success: 'bg-status-success text-status-success-foreground border-0',
  warning: 'bg-status-warning text-status-warning-foreground border-0',
  danger: 'bg-status-danger text-status-danger-foreground border-0',
};

export function StatCard({ title, value, subtitle, icon, trend, variant = 'default', delay = 0 }: StatCardProps) {
  const isPrimary = variant !== 'default';
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      className={cn(
        'rounded-2xl p-5 shadow-card transition-all duration-300 hover:shadow-elevated',
        variantStyles[variant]
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <p className={cn('text-xs font-medium uppercase tracking-wider', isPrimary ? 'opacity-80' : 'text-muted-foreground')}>
            {title}
          </p>
          <p className="text-3xl font-bold tracking-tight">{value}</p>
          {subtitle && (
            <p className={cn('text-sm', isPrimary ? 'opacity-70' : 'text-muted-foreground')}>
              {subtitle}
            </p>
          )}
          {trend && (
            <div className={cn('flex items-center gap-1 text-sm font-medium', trend.positive ? 'text-status-success' : 'text-status-danger')}>
              <span>{trend.positive ? '↑' : '↓'}</span>
              <span>{Math.abs(trend.value)}%</span>
              <span className="text-muted-foreground font-normal text-xs">vs mês anterior</span>
            </div>
          )}
        </div>
        <div className={cn(
          'p-2.5 rounded-xl',
          isPrimary ? 'bg-white/20' : 'bg-primary/8'
        )}>
          {icon}
        </div>
      </div>
    </motion.div>
  );
}
