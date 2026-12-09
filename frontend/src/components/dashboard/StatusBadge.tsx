import {
  BadgePercent,
  Minus,
  Radar,
  ShieldAlert,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { STATUS_META, cn } from "@/lib/utils";
import type { DiscountStatus } from "@/types";

const STATUS_ICONS: Record<DiscountStatus, LucideIcon> = {
  REAL_DISCOUNT: BadgePercent,
  FAKE_DISCOUNT: ShieldAlert,
  PRICE_INCREASED: TrendingUp,
  NORMAL_PRICE: Minus,
  INSUFFICIENT_DATA: Radar,
};

const STATUS_VARIANTS = {
  REAL_DISCOUNT: "emerald",
  FAKE_DISCOUNT: "rose",
  PRICE_INCREASED: "orange",
  NORMAL_PRICE: "sky",
  INSUFFICIENT_DATA: "slate",
} as const;

export function StatusBadge({
  status,
  className,
  withIcon = true,
}: {
  status: DiscountStatus;
  className?: string;
  withIcon?: boolean;
}) {
  const meta = STATUS_META[status];
  const Icon = STATUS_ICONS[status];

  return (
    <Badge variant={STATUS_VARIANTS[status]} className={cn("gap-1.5", className)}>
      {withIcon && <Icon className="size-3" />}
      {meta.label}
    </Badge>
  );
}
