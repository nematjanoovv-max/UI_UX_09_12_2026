import { ScanSearch, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DEAL_TONE_META, cn } from "@/lib/utils";
import type { ProductInsights } from "@/types";

export function InvestigationCard({ insights }: { insights: ProductInsights | null }) {
  if (!insights) return null;
  const { investigation, deal_score: deal } = insights;
  const meta = DEAL_TONE_META[deal.tone];

  return (
    <Card className="relative h-full overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/[0.06] via-transparent to-transparent" />
      <CardHeader className="relative">
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ScanSearch className="size-4 text-primary" />
            Narx tergovchisi
          </span>
          <Badge variant="outline" className="gap-1">
            <ShieldCheck className="size-3" />
            {investigation.confidence} ishonch
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="relative">
        <p className={cn("text-lg font-bold leading-tight sm:text-xl", meta.text)}>
          {investigation.headline}
        </p>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {investigation.summary}
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {investigation.evidence.map((item) => {
            const tone = DEAL_TONE_META[item.tone];
            return (
              <div
                key={item.label}
                className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-background/40 px-3 py-2.5"
              >
                <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", tone.dot)} />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground/80">
          Xulosa deterministik tahlilga asoslanadi: mediana, namunaviy oyna va ML anomaliya
          detektori. Bu moliyaviy maslahat emas.
        </p>
      </CardContent>
    </Card>
  );
}
