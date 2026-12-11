import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Target, TrendingDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DealBadge } from "@/components/dashboard/DealBadge";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import {
  ALL_TIME_LOW_META,
  STATUS_META,
  cn,
  formatPercent,
  formatPrice,
  timeAgo,
} from "@/lib/utils";
import type { Product } from "@/types";

export function ProductCard({ product }: { product: Product }) {
  const meta = STATUS_META[product.discount_status];
  const color = product.is_all_time_low ? ALL_TIME_LOW_META.chart : meta.chart;
  const discount = product.real_discount_percent;
  const change = product.last_change_percent;
  const target = product.target_price;
  const targetProgress =
    target && target > 0 && product.price_uzs > 0
      ? Math.min(100, Math.max(4, (target / product.price_uzs) * 100))
      : null;
  const targetReached = target != null && product.price_uzs <= target;

  return (
    <Link
      to={`/products/${product.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/80 p-5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${meta.gradient} opacity-60`}
      />

      <div className="relative flex flex-wrap items-center gap-1.5">
        <StatusBadge status={product.discount_status} />
        <DealBadge
          score={product.deal_score}
          tone={product.deal_tone}
          grade={product.deal_grade}
        />
        {product.is_all_time_low && (
          <Badge variant="violet" className="gap-1">
            <TrendingDown className="size-3" />
            {ALL_TIME_LOW_META.label}
          </Badge>
        )}
        {!product.is_active && <Badge variant="slate">Faol emas</Badge>}
      </div>

      <h3 className="relative mt-3 line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight">
        {product.name}
      </h3>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{product.store_name}</p>

      <div className="relative mt-4 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono text-xl font-bold tabular-nums tracking-tight">
              {formatPrice(product.current_price, product.currency)}
            </span>
            {product.original_price != null && product.original_price > product.current_price && (
              <span className="font-mono text-xs tabular-nums text-muted-foreground line-through">
                {formatPrice(product.original_price, product.currency)}
              </span>
            )}
          </div>
          {product.currency !== "UZS" && (
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              ≈ {formatPrice(product.price_uzs)} (bazaviy)
            </p>
          )}
        </div>
        {change != null && (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
              change < 0
                ? "bg-emerald-500/10 text-emerald-500"
                : "bg-rose-500/10 text-rose-500",
            )}
          >
            {change < 0 ? (
              <ArrowDownRight className="size-3" />
            ) : (
              <ArrowUpRight className="size-3" />
            )}
            {formatPercent(change)}
          </span>
        )}
      </div>

      <div className="relative my-2 -mx-1">
        <Sparkline data={product.sparkline} color={color} />
      </div>

      <div className="relative mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Real chegirma
          </p>
          <p
            className={cn(
              "font-mono text-sm font-semibold tabular-nums",
              discount != null && discount >= 10 ? "text-emerald-500" : "text-muted-foreground",
            )}
          >
            {discount != null ? formatPercent(discount) : "—"}
          </p>
        </div>

        {target != null ? (
          <div className="w-24 shrink-0">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Target className="size-3" />
                {formatPrice(target)}
              </span>
              {targetReached && <span className="font-semibold text-emerald-500">✓</span>}
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  targetReached ? "bg-emerald-500" : "bg-primary/70",
                )}
                style={{ width: `${targetProgress ?? 0}%` }}
              />
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-muted-foreground">{timeAgo(product.updated_at)}</span>
        )}
      </div>
    </Link>
  );
}
