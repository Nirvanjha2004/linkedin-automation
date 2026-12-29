import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SectionCardProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function SectionCard({ title, description, actions, children, className, noPadding }: SectionCardProps) {
  return (
    <div className={cn('bg-white rounded-[10px] border border-[#E4E4DF] overflow-hidden flex flex-col', className)}>
      {(title || actions) && (
        <div className="px-6 py-4 border-b border-[#E4E4DF] flex items-center justify-between gap-3 shrink-0">
          <div>
            {title && <p className="text-[14.5px] font-semibold text-[#141413]">{title}</p>}
            {description && <p className="text-[12.5px] text-[#8C8C85] mt-0.5">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={cn(noPadding ? 'flex-1 flex flex-col' : 'p-6')}>{children}</div>
    </div>
  );
}
