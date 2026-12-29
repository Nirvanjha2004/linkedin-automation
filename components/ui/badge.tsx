import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset capitalize',
  {
    variants: {
      variant: {
        default:     'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]',
        secondary:   'bg-[#F4F4F1] text-[#575752] ring-[#E4E4DF]',
        destructive: 'bg-[#FEF3F2] text-[#B42318] ring-[#FECDCA]',
        outline:     'bg-transparent text-[#575752] ring-[#D4D4CE]',
        success:     'bg-[#ECFDF3] text-[#157F4B] ring-[#ABEFC6]',
        warning:     'bg-[#FFFAEB] text-[#B54708] ring-[#FEDF89]',
        info:        'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]',
        purple:      'bg-[#EFF5FF] text-[#0B5CD5] ring-[#C9DCFD]',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
