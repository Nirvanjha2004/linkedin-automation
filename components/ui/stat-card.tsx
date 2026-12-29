import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon?: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  accent?: boolean;
  href?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  href,
  className,
}: StatCardProps) {
  const content = (
    <div
      className={cn(
        'bg-[#F9F9F7] px-6 py-5 flex flex-col justify-between gap-2 transition-colors',
        href && 'hover:bg-[#F3F3EF]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[#575752]">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-[#8C8C85] shrink-0 stroke-[1.6]" />}
      </div>
      <div>
        <p
          className={cn(
            'text-[30px] font-semibold tracking-[-0.03em] leading-tight tabular-nums',
            accent ? 'text-[#0B5CD5]' : 'text-[#141413]'
          )}
        >
          {typeof value === 'number' ? value.toLocaleString() : value}
        </p>
        {sub && <p className="text-[12px] text-[#8C8C85] mt-1">{sub}</p>}
      </div>
    </div>
  );

  if (href) return <Link href={href} className="block no-underline">{content}</Link>;
  return content;
}
