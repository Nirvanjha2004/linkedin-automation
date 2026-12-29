import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  subtitle?: string | null;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'px-7 h-[66px] min-h-[66px] border-b border-[#E4E4DF] bg-white flex items-center justify-between gap-4 shrink-0',
        className
      )}
    >
      <div className="min-w-0 flex items-baseline gap-3">
        <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#141413] truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13px] text-[#8C8C85] truncate hidden sm:block">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
    </header>
  );
}
