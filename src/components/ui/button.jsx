import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover',
        destructive:
          'border border-border bg-surface text-destructive hover:bg-destructive/10',
        outline: 'border border-border bg-surface text-foreground hover:bg-surface-muted',
        secondary: 'bg-surface-muted text-foreground hover:bg-surface-muted/70',
        ghost: 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      // `coarse:` heights lift every control to the 44px touch minimum on a
      // touch device and change nothing for a mouse. `lg` is already 44px.
      size: {
        default: 'h-9 coarse:h-11 px-4 py-2',
        sm: 'h-8 coarse:h-11 rounded-md px-3 text-xs',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-9 w-9 coarse:h-11 coarse:w-11 shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = 'Button';

export { Button, buttonVariants };
