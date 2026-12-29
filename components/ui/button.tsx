import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-[8px] text-[13.5px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5CD5] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:     'bg-[#0B5CD5] text-white hover:bg-[#094BB0]',
        dark:        'bg-[#141413] text-white hover:bg-[#2A2A28]',
        secondary:   'bg-[#F2F2EE] text-[#141413] hover:bg-[#E6E6E1]',
        outline:     'border border-[#E4E4DF] bg-white text-[#141413] hover:bg-[#F9F9F7]',
        ghost:       'text-[#575752] hover:bg-[#F2F2EE] hover:text-[#141413]',
        destructive: 'bg-[#B42318] text-white hover:bg-[#912018]',
        success:     'bg-[#157F4B] text-white hover:bg-[#11663C]',
        warning:     'bg-[#FFFAEB] text-[#B54708] border border-[#FEDF89] hover:bg-[#FEF0C7]',
      },
      size: {
        sm:   'h-8 px-3 text-xs',
        md:   'h-9 px-4',
        lg:   'h-10 px-5',
        icon: 'h-8 w-8 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = 'Button';

export { Button, buttonVariants };
