import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toPng } from "html-to-image";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Download,
  Loader2,
  Share2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { DealScoreRing } from "@/components/product/DealScoreRing";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DEAL_TONE_META,
  RECOMMENDATION_META,
  cn,
  formatDateTime,
  formatPercent,
  formatPrice,
} from "@/lib/utils";

function reportName(productName: string, id: number): string {
  const slug = productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `pricetracker-${slug || id}.png`;
}

export default function ShareReportPage() {
  const params = useParams();
  const productId = Number(params.id);
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"png" | "share" | null>(null);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: [PRODUCT_QUERY_KEY, "report", productId],
    queryFn: () => api.getProduct(productId, 365),
    enabled: Number.isFinite(productId),
  });

  const capture = async (): Promise<string | null> => {
    if (!cardRef.current) return null;
    return toPng(cardRef.current, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#070b14",
      skipFonts: true,
    });
  };

  const download = async () => {
    if (!product) return;
    setBusy("png");
    try {
      const dataUrl = await capture();
      if (!dataUrl) return;
      const link = document.createElement("a");
      link.download = reportName(product.name, product.id);
      link.href = dataUrl;
      link.click();
      toast.success("Hisobot PNG sifatida yuklandi");
    } catch {
      toast.error("Rasm yaratishda xatolik. Qayta urinib ko'ring.");
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    if (!product) return;
    const url = `${window.location.origin}/products/${product.id}`;
    const title = `${product.name} — narx hisoboti`;
    setBusy("share");
    try {
      const dataUrl = await capture();
      if (dataUrl && typeof navigator.canShare === "function") {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], reportName(product.name, product.id), {
          type: "image/png",
        });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title, text: "Narx laboratoriyasi hisoboti" });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({ title, text: "Narx laboratoriyasi hisoboti", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Havola nusxalandi");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Ulashishning imkoni bo'lmadi — PNG yuklab oling.");
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-[520px] w-full rounded-3xl" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">Mahsulot topilmadi yoki yuklanmadi.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/">
            <ArrowLeft className="size-4" />
            Dashboard
          </Link>
        </Button>
      </div>
    );
  }

  const insights = product.insights;
  const deal = insights?.deal_score;
  const tone = deal?.tone ?? "neutral";
  const meta = DEAL_TONE_META[tone];
  const outlook = insights?.target_outlook;
  const recommendation = outlook ? RECOMMENDATION_META[outlook.recommendation] : null;
  const h30 = outlook?.horizons.find((horizon) => horizon.days === 30);
  const shareUrl = `${window.location.origin}/products/${product.id}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link to={`/products/${product.id}`}>
            <ArrowLeft className="size-4" />
            Laboratoriyaga qaytish
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={download} disabled={busy != null}>
            {busy === "png" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            PNG
          </Button>
          <Button size="sm" onClick={share} disabled={busy != null}>
            {busy === "share" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Share2 className="size-4" />
            )}
            Ulashish
          </Button>
        </div>
      </div>

      <div
        ref={cardRef}
        className="relative overflow-hidden rounded-3xl border border-slate-800 bg-[#070b14] p-5 text-slate-100 shadow-2xl shadow-black/30 sm:p-8"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(700px_260px_at_15%_-10%,rgba(16,185,129,0.16),transparent),radial-gradient(600px_240px_at_95%_0%,rgba(139,92,246,0.12),transparent)]" />

        <div className="relative flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-400">
              <Sparkles className="size-3" />
              Narx laboratoriyasi · hisobot
            </p>
            <h1 className="mt-2 max-w-xl text-xl font-bold leading-tight tracking-tight text-white sm:text-2xl">
              {product.name}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {product.store_name} · {product.currency} · yangilangan {formatDateTime(product.updated_at)}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
              PriceTracker
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-400">
              {insights ? formatDateTime(insights.generated_at) : formatDateTime(product.updated_at)}
            </p>
          </div>
        </div>

        <div className="relative mt-5 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
          <div className="flex justify-center sm:justify-start">
            <DealScoreRing
              score={deal?.score ?? null}
              tone={tone}
              size={132}
              caption="deal score"
            />
          </div>
          <div className="text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <StatusBadge status={product.discount_status} />
              {product.is_all_time_low && <Badge variant="violet">Tarixiy eng past</Badge>}
              {deal && (
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                    meta.border,
                    meta.soft,
                    meta.text,
                  )}
                >
                  {deal.grade}
                </span>
              )}
            </div>
            <p className="mt-3 font-mono text-3xl font-bold tabular-nums tracking-tight text-white sm:text-4xl">
              {formatPrice(product.current_price, product.currency)}
            </p>
            {product.original_price != null && product.original_price > product.current_price && (
              <p className="font-mono text-sm tabular-nums text-slate-500 line-through">
                {formatPrice(product.original_price, product.currency)}
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {product.verdict.message}
            </p>
          </div>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            {
              label: "30 kunlik mediana",
              value:
                product.verdict.p_med != null ? formatPrice(product.verdict.p_med) : "—",
            },
            {
              label: "Real chegirma",
              value:
                product.verdict.d_real != null
                  ? formatPercent(product.verdict.d_real)
                  : "—",
            },
            {
              label: "Tarixiy eng past",
              value:
                product.verdict.p_min != null ? formatPrice(product.verdict.p_min) : "—",
            },
            { label: "O'lchovlar", value: String(product.verdict.sample_count) },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2.5"
            >
              <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </p>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-100">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {outlook && recommendation && (
          <div className="relative mt-3 grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:grid-cols-2">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Target snayper
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="font-mono text-lg font-bold tabular-nums text-white">
                  {formatPrice(outlook.target)}
                </span>
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[10px] font-semibold",
                    DEAL_TONE_META[recommendation.tone].soft,
                    DEAL_TONE_META[recommendation.tone].text,
                  )}
                >
                  {recommendation.label}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{outlook.reason}</p>
            </div>
            <div className="sm:border-l sm:border-slate-800 sm:pl-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Narx tergovchisi
              </p>
              <p className={cn("mt-1.5 text-sm font-bold leading-tight", meta.text)}>
                {insights?.investigation.headline ?? "Tahlil davom etmoqda"}
              </p>
              <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-slate-400">
                {insights?.investigation.summary ?? product.verdict.message}
              </p>
              {h30 && (
                <p className="mt-1.5 font-mono text-[10px] text-slate-500">
                  30 kunlik ehtimol:{" "}
                  <span className={meta.text}>
                    {h30.probability == null ? "—" : `${h30.probability}%`}
                  </span>
                </p>
              )}
            </div>
          </div>
        )}

        <div className="relative mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-slate-800 pt-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white p-1.5">
              <QRCodeSVG value={shareUrl} size={62} level="M" />
            </div>
            <div>
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <ShieldCheck className="size-3 text-emerald-400" />
                Skanerlab tekshiring
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                pricetracker · narx laboratoriyasi
              </p>
            </div>
          </div>
          <p className="max-w-xs text-[9px] leading-snug text-slate-600">
            {outlook?.note ??
              "Tahlil deterministik: mediana, tarixiy oynalar va ML anomaliya detektori. Moliyaviy maslahat emas."}
          </p>
        </div>
      </div>
    </div>
  );
}
