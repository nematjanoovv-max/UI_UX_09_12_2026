import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DealScoreRing } from "@/components/product/DealScoreRing";
import { DEAL_TONE_META, cn } from "@/lib/utils";
import type { ProductInsights } from "@/types";

export function DealScoreCard({ insights }: { insights: ProductInsights | null }) {
  if (!insights) return null;
  const deal = insights.deal_score;
  const meta = DEAL_TONE_META[deal.tone];

  return (
    <Card className="relative h-full overflow-hidden">
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b opacity-60",
          deal.tone === "positive" && "from-emerald-500/15",
          deal.tone === "neutral" && "from-sky-500/15",
          deal.tone === "warning" && "from-orange-500/15",
          deal.tone === "danger" && "from-rose-500/15",
        )}
      />
      <CardHeader className="relative">
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            Deal Score
          </span>
          <Badge variant="outline" className="font-mono text-[10px]">
            izohli
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="relative">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          <DealScoreRing score={deal.score} tone={deal.tone} size={126} />
          <div className="min-w-0 text-center sm:text-left">
            <p className={cn("text-lg font-bold leading-tight", meta.text)}>{deal.grade}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {deal.score == null
                ? "Ball uchun kamida 3 ta o'lchov kerak. Tizim kuzatuvni davom ettirmoqda."
                : "Ball omillar yig'indisidan hisoblanadi — har biri quyida izohlangan."}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-1 sm:justify-start">
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                0–100
              </span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                median ± status
              </span>
            </div>
          </div>
        </div>

        <ul className="mt-4 space-y-2">
          {deal.factors.map((factor) => {
            const factorMeta = DEAL_TONE_META[factor.tone];
            return (
              <li
                key={factor.key}
                className="rounded-xl border border-border/60 bg-background/40 px-3 py-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold leading-tight">{factor.label}</p>
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                      factorMeta.soft,
                      factorMeta.text,
                    )}
                  >
                    {factor.points > 0 ? `+${factor.points}` : factor.points}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {factor.detail}
                </p>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
