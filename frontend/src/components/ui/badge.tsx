import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-5 tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary/15 text-primary",
        secondary: "border-transparent bg-muted text-muted-foreground",
        outline: "border-border text-muted-foreground",
        emerald:
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        rose: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
        orange: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400",
        sky: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
        violet: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
        slate: "border-slate-400/30 bg-slate-400/10 text-slate-600 dark:text-slate-400",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
