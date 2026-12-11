import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DealScoreRing } from "@/components/product/DealScoreRing";
import {
  DEAL_TONE_META,
  formatPercent,
  formatPrice,
  timeAgo,
  cn,
} from "@/lib/utils";
import type { Product } from "@/types";

export function InsightHero({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  const ranked = [...products].sort((a, b) => (b.deal_score ?? -1) - (a.deal_score ?? -1));
  const product = ranked[0];
  const tone = product.deal_tone ?? "neutral";
  const meta = DEAL_TONE_META[tone];

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-card/80 shadow-sm backdrop-blur-sm">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/[0.08] via-transparent to-violet-500/[0.07]" />
      <div className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <DealScoreRing score={product.deal_score} tone={tone} size={112} />

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">
            <Sparkles className="size-3" />
            Bugungi narx rentgeni
          </p>
          <Link
            to={`/products/${product.id}`}
            className="mt-1.5 block truncate text-lg font-bold tracking-tight transition-colors hover:text-primary sm:text-xl"
          >
            {product.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            <span className="truncate">{product.store_name}</span>
            <span className="size-1 rounded-full bg-border" />
            <span className={cn("font-semibold", meta.text)}>
              {product.deal_grade ?? "Tahlil kutilmoqda"}
            </span>
            <span className="size-1 rounded-full bg-border" />
            <span>{timeAgo(product.updated_at)}</span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono">
              {formatPrice(product.price_uzs)}
            </Badge>
            {product.real_discount_percent != null && (
              <Badge
                variant={product.real_discount_percent >= 10 ? "emerald" : "secondary"}
                className="font-mono"
              >
                mediana {formatPercent(product.real_discount_percent)}
              </Badge>
            )}
            {product.target_price != null && (
              <Badge variant="violet" className="gap-1 font-mono">
                <Target className="size-3" />
                {formatPrice(product.target_price)}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/60 pt-4 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
          <div className="hidden text-left sm:block sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Deal Score
            </p>
            <p className={cn("font-mono text-2xl font-bold tabular-nums", meta.text)}>
              {product.deal_score ?? "—"}
              <span className="text-xs font-medium text-muted-foreground">/100</span>
            </p>
          </div>
          <Link
            to={`/products/${product.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Laboratoriya
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
