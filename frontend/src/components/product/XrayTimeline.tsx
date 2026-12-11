import {
  Activity,
  BadgePercent,
  Minus,
  ScanLine,
  ShieldAlert,
  Target,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DEAL_TONE_META, cn, formatPercent, formatPrice, timeAgo } from "@/lib/utils";
import type { ProductInsights, XrayEvent } from "@/types";

const EVENT_ICONS: Record<string, LucideIcon> = {
  ANOMALY: Activity,
  PRICE_INFLATION: TrendingUp,
  FAKE_DISCOUNT: ShieldAlert,
  REAL_DISCOUNT: BadgePercent,
  PRICE_INCREASED: TrendingUp,
  NORMAL: Minus,
  ALL_TIME_LOW: TrendingDown,
  TARGET_REACHED: Target,
};

function EventRow({ event, last }: { event: XrayEvent; last: boolean }) {
  const Icon = EVENT_ICONS[event.event_type] ?? ScanLine;
  const meta = DEAL_TONE_META[event.severity];

  return (
    <li className="relative flex gap-3">
      {!last && (
        <span className="absolute left-[15px] top-9 h-[calc(100%-1rem)] w-px bg-border" />
      )}
      <span
        className={cn(
          "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border",
          meta.soft,
          meta.border,
          meta.text,
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1 pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="text-sm font-semibold leading-tight">{event.label}</p>
          <span className="font-mono text-[10px] text-muted-foreground">
            {timeAgo(event.occurred_at)}
          </span>
        </div>
        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
          {event.description}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
          {event.price != null && (
            <span className="font-semibold">{formatPrice(event.price)}</span>
          )}
          {event.change_percent != null && (
            <span className={event.change_percent < 0 ? "text-emerald-500" : "text-rose-500"}>
              {formatPercent(event.change_percent)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export function XrayTimeline({ insights }: { insights: ProductInsights | null }) {
  const events = insights?.events ?? [];

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ScanLine className="size-4 text-primary" />
          Narx rentgeni
        </CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            Hali sezilarli hodisa qayd etilmagan. Skanerlar davom etmoqda.
          </p>
        ) : (
          <ol className="space-y-3">
            {events.slice(0, 7).map((event, index, list) => (
              <EventRow key={`${event.event_type}-${event.occurred_at}`} event={event} last={index === list.length - 1} />
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
