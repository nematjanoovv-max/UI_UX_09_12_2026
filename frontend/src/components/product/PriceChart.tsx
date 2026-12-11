import { useMemo, type ReactElement } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartLine, CircleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ALL_TIME_LOW_META,
  STATUS_META,
  formatDateTime,
  formatPrice,
  parseApiDate,
} from "@/lib/utils";
import type { PricePoint, ProductDetail } from "@/types";

const RANGES = [
  { value: "7", label: "7K" },
  { value: "30", label: "30K" },
  { value: "90", label: "90K" },
  { value: "365", label: "Barchasi" },
];

function formatAxisPrice(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)} mlrd`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(2)} mln`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)} ming`;
  return String(value);
}

interface ChartPoint extends PricePoint {
  label: string;
}

function AnomalyDot(props: {
  cx?: number;
  cy?: number;
  payload?: ChartPoint;
}): ReactElement<SVGElement> {
  const { cx, cy, payload } = props;
  if (!payload?.is_anomaly || cx == null || cy == null) {
    return <circle r={0} />;
  }
  return (
    <g>
      <circle cx={cx} cy={cy} r={8} fill="#f43f5e" opacity={0.16} />
      <circle cx={cx} cy={cy} r={3.5} fill="#f43f5e" stroke="var(--card)" strokeWidth={1.5} />
    </g>
  ) as ReactElement<SVGElement>;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-border bg-popover/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur">
      <p className="font-medium text-muted-foreground">{formatDateTime(point.recorded_at)}</p>
      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
        {formatPrice(point.price, "UZS")}
      </p>
      {point.price_uzs !== point.price && (
        <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
          asl narx: {point.price}
        </p>
      )}
      {point.is_anomaly && (
        <p className="mt-1 inline-flex items-center gap-1 font-medium text-rose-500">
          <CircleAlert className="size-3" />
          Anomaliya (z={point.zscore ?? "—"})
        </p>
      )}
      {point.is_anomaly && (
        <p className="sr-only">Narx anomal nuqtasi</p>
      )}
    </div>
  );
}

export function PriceChart({
  product,
  days,
  onDaysChange,
}: {
  product: ProductDetail;
  days: number;
  onDaysChange: (value: string) => void;
}) {
  const meta = STATUS_META[product.discount_status];
  const color = product.is_all_time_low ? ALL_TIME_LOW_META.chart : meta.chart;

  const data = useMemo<ChartPoint[]>(
    () =>
      product.history.map((point) => ({
        ...point,
        label: new Intl.DateTimeFormat("uz-UZ", { day: "2-digit", month: "2-digit" }).format(
          parseApiDate(point.recorded_at),
        ),
      })),
    [product.history],
  );

  const gradientId = `price-fill-${product.id}`;
  const hasAnomalies = data.some((point) => point.is_anomaly);
  const [yMin, yMax] = useMemo(() => {
    if (data.length === 0) return [0, 1];
    const prices = data.map((point) => point.price_uzs);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const pad = max === min ? Math.max(max * 0.02, 1) : (max - min) * 0.15;
    return [min - pad, max + pad];
  }, [data]);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            <ChartLine className="size-4 text-primary" />
            Narx dinamikasi
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Qizil nuqtalar — ML anomaliya detektori (Z-score / IQR) topgan keskin o'zgarishlar
          </p>
        </div>
        <Tabs value={String(days)} onValueChange={onDaysChange}>
          <TabsList>
            {RANGES.map((range) => (
              <TabsTrigger key={range.value} value={range.value}>
                {range.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-72 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <ChartLine className="size-8 opacity-40" />
            Bu oraliqda o'lchovlar yo'q. «Yangilash» tugmasini sinab ko'ring.
          </div>
        ) : (
          <div className="h-72 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity={0.32} />
                    <stop offset="100%" stopColor={color} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#8494ad" }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(148,163,184,0.2)" }}
                  minTickGap={28}
                />
                <YAxis
                  tickFormatter={formatAxisPrice}
                  tick={{ fontSize: 11, fill: "#8494ad" }}
                  tickLine={false}
                  axisLine={false}
                  width={72}
                  domain={[yMin, yMax]}
                />
                <Tooltip content={<ChartTooltip />} />
                {product.target_price != null && (
                  <ReferenceLine
                    y={product.target_price}
                    stroke="#8b5cf6"
                    strokeDasharray="5 4"
                    strokeWidth={1.5}
                    label={{
                      value: "Target",
                      position: "insideTopRight",
                      fill: "#a78bfa",
                      fontSize: 11,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="price_uzs"
                  stroke={color}
                  strokeWidth={2.25}
                  fill={`url(#${gradientId})`}
                  dot={
                    data.length <= 3
                      ? { r: 3, fill: color, stroke: "var(--card)", strokeWidth: 1.5 }
                      : (AnomalyDot as never)
                  }
                  activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 rounded-full" style={{ backgroundColor: color }} />
            UZS narxi
          </span>
          {product.target_price != null && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 rounded-full border-t border-dashed border-violet-400" />
              Target: {formatPrice(product.target_price)}
            </span>
          )}
          {hasAnomalies && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-rose-500" />
              Anomaliya nuqtalari
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
