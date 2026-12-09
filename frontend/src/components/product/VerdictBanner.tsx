import { motion } from "framer-motion";
import {
  BadgePercent,
  Minus,
  Radar,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  ALL_TIME_LOW_META,
  STATUS_META,
  cn,
  formatPercent,
  formatPrice,
} from "@/lib/utils";
import type { DiscountStatus, ProductDetail } from "@/types";

const ICONS: Record<DiscountStatus, LucideIcon> = {
  REAL_DISCOUNT: BadgePercent,
  FAKE_DISCOUNT: ShieldAlert,
  PRICE_INCREASED: TrendingUp,
  NORMAL_PRICE: Minus,
  INSUFFICIENT_DATA: Radar,
};

export function VerdictBanner({ product }: { product: ProductDetail }) {
  const meta = STATUS_META[product.discount_status];
  const Icon = ICONS[product.discount_status];
  const verdict = product.verdict;
  const original =
    product.original_price != null && product.original_price > product.current_price
      ? product.original_price
      : null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative overflow-hidden rounded-2xl border border-border/80 bg-card/80 shadow-sm backdrop-blur-sm"
    >
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${meta.gradient}`} />
      <div className="relative flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-center">
        <span
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-2xl bg-muted",
            meta.icon,
          )}
        >
          <Icon className="size-6" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={cn("border", meta.badge)}>
              {meta.label}
            </Badge>
            {product.is_all_time_low && (
              <Badge variant="violet" className="gap-1">
                <TrendingDown className="size-3" />
                {ALL_TIME_LOW_META.label}
              </Badge>
            )}
            {verdict.presale_spike && (
              <Badge variant="rose">Pre-sale spike aniqlandi</Badge>
            )}
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            {verdict.message}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground/80">
            30 kunlik oyna · {verdict.sample_count} ta o'lchov asosida
          </p>
        </div>

        <div className="shrink-0 border-t border-border/60 pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0 md:text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Joriy narx
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums tracking-tight sm:text-[28px]">
            {formatPrice(product.current_price, product.currency)}
          </p>
          {original != null && (
            <p className="font-mono text-xs tabular-nums text-muted-foreground line-through">
              {formatPrice(original, product.currency)}
            </p>
          )}
          {verdict.d_real != null && (
            <span
              className={cn(
                "mt-1.5 inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                verdict.d_real >= 10
                  ? "bg-emerald-500/10 text-emerald-500"
                  : verdict.d_real < -5
                    ? "bg-orange-500/10 text-orange-500"
                    : "bg-muted text-muted-foreground",
              )}
            >
              mediana: {formatPercent(verdict.d_real)}
            </span>
          )}
        </div>
      </div>
    </motion.section>
  );
}
