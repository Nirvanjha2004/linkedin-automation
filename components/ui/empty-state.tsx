import { type LucideIcon } from 'lucide-react';
import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex-1 flex flex-col items-center justify-center py-20 px-6 text-center', className)}>
      <div className="w-11 h-11 rounded-[10px] bg-[#F4F4F1] border border-[#E4E4DF] flex items-center justify-center mb-4">
        <Icon className="h-5 w-5 text-[#787872] stroke-[1.6]" />
      </div>
      <p className="text-[15px] font-semibold text-[#141413] mb-1">{title}</p>
      {description && <p className="text-[13.5px] text-[#8C8C85] max-w-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
