import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crosshair, Loader2, Save, Target, X } from "lucide-react";
import { toast } from "sonner";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DEAL_TONE_META,
  RECOMMENDATION_META,
  cn,
  formatPrice,
} from "@/lib/utils";
import type { ProductDetail, TargetHorizon } from "@/types";

const SOURCE_LABELS: Record<string, string> = {
  saved: "saqlangan",
  suggested: "taklif",
  custom: "sinov rejimi",
};

function probabilityTone(probability: number | null) {
  if (probability == null) return DEAL_TONE_META.neutral;
  if (probability >= 60) return DEAL_TONE_META.positive;
  if (probability >= 35) return DEAL_TONE_META.neutral;
  return DEAL_TONE_META.warning;
}

function HorizonBar({ horizon }: { horizon: TargetHorizon }) {
  const meta = probabilityTone(horizon.probability);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold text-muted-foreground">{horizon.days} kun</span>
        <span className={cn("font-mono text-xs font-bold tabular-nums", meta.text)}>
          {horizon.probability == null ? "—" : `${horizon.probability}%`}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${horizon.probability ?? 0}%`, backgroundColor: meta.hex }}
        />
      </div>
      <p className="mt-0.5 text-[10px] text-muted-foreground">{horizon.label}</p>
    </div>
  );
}

export function TargetSniperCard({ product }: { product: ProductDetail }) {
  const queryClient = useQueryClient();
  const insights = product.insights;
  const initialTarget =
    product.target_price ??
    insights?.target_outlook.target ??
    Math.round((product.price_uzs * 0.9) / 1000) * 1000;
  const [value, setValue] = useState(String(Math.round(initialTarget)));

  useEffect(() => {
    setValue(
      String(
        Math.round(
          product.target_price ??
            product.insights?.target_outlook.target ??
            product.price_uzs * 0.9,
        ),
      ),
    );
  }, [product.target_price, product.insights, product.price_uzs]);

  const parsed = Number(value);
  const validTarget = Number.isFinite(parsed) && parsed > 0;
  const baselineTarget = product.target_price ?? insights?.target_outlook.target ?? null;
  const isCustomTarget =
    validTarget && (baselineTarget == null || Math.abs(parsed - baselineTarget) > 0.5);
  const debouncedTarget = useDebouncedValue(validTarget ? parsed : 0, 350);

  const { data: customInsights, isFetching } = useQuery({
    queryKey: [PRODUCT_QUERY_KEY, "insights", product.id, debouncedTarget],
    queryFn: () => api.getInsights(product.id, debouncedTarget),
    enabled:
      validTarget &&
      debouncedTarget > 0 &&
      (baselineTarget == null || Math.abs(debouncedTarget - baselineTarget) > 0.5),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const customOutlook =
    customInsights &&
    Math.abs(customInsights.target_outlook.target - parsed) < 1
      ? customInsights.target_outlook
      : null;
  const outlook = isCustomTarget
    ? customOutlook ?? insights?.target_outlook
    : insights?.target_outlook;

  const sliderMin = useMemo(() => {
    const floor = Math.min(product.price_uzs * 0.5, product.verdict.p_min ?? product.price_uzs);
    const rounded = Math.floor(floor / 1000) * 1000;
    return Math.max(1000, rounded);
  }, [product.price_uzs, product.verdict.p_min]);
  const sliderMax = Math.max(sliderMin + 1000, Math.round(product.price_uzs));
  const step = product.price_uzs >= 10_000_000 ? 50_000 : product.price_uzs >= 1_000_000 ? 10_000 : 1_000;
  const sliderValue = validTarget
    ? Math.min(sliderMax, Math.max(sliderMin, Math.round(parsed)))
    : sliderMax;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
  };

  const saveTarget = useMutation({
    mutationFn: (target: number | null) => api.updateProduct(product.id, { target_price: target }),
    onSuccess: (updated) => {
      toast.success(
        updated.target_price != null
          ? `Target narx saqlandi: ${formatPrice(updated.target_price)}`
          : "Target narx olib tashlandi",
      );
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const activeMutation = useMutation({
    mutationFn: (isActive: boolean) => api.updateProduct(product.id, { is_active: isActive }),
    onSuccess: (updated) => {
      toast.success(updated.is_active ? "Mahsulot faol kuzatuvda" : "Kuzatuv to'xtatildi");
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const save = () => {
    if (!validTarget) {
      toast.error("Target narx noto'g'ri");
      return;
    }
    saveTarget.mutate(Math.round(parsed));
  };

  const recommendation = outlook ? RECOMMENDATION_META[outlook.recommendation] : null;
  const recTone = recommendation ? DEAL_TONE_META[recommendation.tone] : DEAL_TONE_META.neutral;

  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-10 -top-12 size-32 rounded-full bg-violet-500/10 blur-2xl" />
      <CardHeader className="relative">
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Crosshair className="size-4 text-violet-400" />
            Target snayper
          </span>
          {isFetching && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
        </CardTitle>
      </CardHeader>
      <CardContent className="relative space-y-4">
        <div className="flex gap-2">
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            placeholder="Target narx"
            aria-label="Target narx"
            className="min-w-0 font-mono tabular-nums"
          />
          <Button
            type="button"
            onClick={save}
            disabled={saveTarget.isPending}
            size="icon"
            aria-label="Target narxni saqlash"
            title="Saqlash"
          >
            {saveTarget.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
          </Button>
          {product.target_price != null && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => saveTarget.mutate(null)}
              disabled={saveTarget.isPending}
              aria-label="Target narxni tozalash"
              title="Tozalash"
            >
              <X className="size-4" />
            </Button>
          )}
        </div>

        <div>
          <input
            type="range"
            min={sliderMin}
            max={sliderMax}
            step={step}
            value={sliderValue}
            onChange={(event) => setValue(event.target.value)}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-violet-500"
            aria-label="Target narx slayderi"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
            <span>{formatPrice(sliderMin)}</span>
            <span>{formatPrice(sliderMax)}</span>
          </div>
        </div>

        {outlook && recommendation ? (
          <div className="rounded-xl border border-border/60 bg-background/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Target className="size-3.5 text-violet-400" />
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {formatPrice(outlook.target)}
                </span>
                <Badge variant="outline" className="text-[9px] uppercase">
                  {SOURCE_LABELS[outlook.target_source] ?? outlook.target_source}
                </Badge>
              </div>
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                  recTone.soft,
                  recTone.text,
                )}
              >
                {recommendation.label}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
              {outlook.reason}
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {outlook.horizons.map((horizon) => (
                <HorizonBar key={horizon.days} horizon={horizon} />
              ))}
            </div>

            <p className="mt-2.5 text-[10px] leading-snug text-muted-foreground/80">
              {outlook.note} Ishonch: {outlook.confidence}.
            </p>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-border/70 p-3 text-xs text-muted-foreground">
            Target kiriting — tizim tarixiy oynalar asosida unga yetish ehtimolini baholaydi.
          </p>
        )}

        <div className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5">
          <div>
            <p className="text-sm font-medium">Faol kuzatuv</p>
            <p className="text-[11px] text-muted-foreground">
              O'chirilsa, cron yangilashlari to'xtatiladi
            </p>
          </div>
          <Switch
            checked={product.is_active}
            onCheckedChange={(checked) => activeMutation.mutate(checked)}
            disabled={activeMutation.isPending}
          />
        </div>

        {isCustomTarget && (
          <p className="text-[10px] text-muted-foreground">
            {product.target_price != null
              ? "Slayderdagi qiymat saqlangan targetdan farq qiladi — bu sinov rejimi."
              : "Slayderdagi qiymat taklif etilgan targetdan farq qiladi — bu sinov rejimi."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
