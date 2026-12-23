import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius)] border text-sm font-medium whitespace-nowrap outline-none transition-colors select-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        primary: "border-primary bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/85",
        secondary: "border-border bg-background text-foreground hover:bg-muted active:bg-muted/80",
        ghost: "border-transparent bg-transparent text-foreground hover:bg-muted active:bg-muted/80",
        danger: "border-destructive/35 bg-background text-destructive hover:border-destructive/55 hover:bg-destructive/10 active:bg-destructive/15",
      },
      size: {
        default: "h-9 px-3.5",
        icon: "h-8 w-8 p-0",
        small: "h-8 px-2.5 text-[13px]",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
