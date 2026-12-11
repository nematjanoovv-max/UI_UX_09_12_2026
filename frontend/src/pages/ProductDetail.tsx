import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowLeft,
  CircleAlert,
  Clock,
  ExternalLink,
  FlaskConical,
  History,
  Loader2,
  RefreshCw,
  Share2,
  Store,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { toast } from "sonner";
import { api, ALERTS_QUERY_KEY, PRODUCT_QUERY_KEY } from "@/lib/api";
import { formatDate, formatPercent, formatPrice, timeAgo } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { VerdictBanner } from "@/components/product/VerdictBanner";
import { PriceChart } from "@/components/product/PriceChart";
import { DealScoreCard } from "@/components/product/DealScoreCard";
import { InvestigationCard } from "@/components/product/InvestigationCard";
import { InstallmentCard } from "@/components/product/InstallmentCard";
import { TargetSniperCard } from "@/components/product/TargetSniperCard";
import { XrayTimeline } from "@/components/product/XrayTimeline";
import { ErrorState } from "@/components/dashboard/ErrorState";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export default function ProductDetailPage() {
  const params = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const productId = Number(params.id);
  const [days, setDays] = useState(30);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const {
    data: product,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [PRODUCT_QUERY_KEY, "detail", productId, days],
    queryFn: () => api.getProduct(productId, days),
    enabled: Number.isFinite(productId),
    placeholderData: (previous) => (previous?.id === productId ? previous : undefined),
  });

  const refresh = useMutation({
    mutationFn: () => api.refreshProduct(productId),
    onSuccess: (result) => {
      toast.success(
        `Narx yangilandi: ${formatPrice(result.new_price)} (${formatPercent(result.change_percent)})`,
      );
      if (result.alerts_created > 0) {
        toast.info(`${result.alerts_created} ta yangi bildirishnoma yaratildi`);
      }
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [ALERTS_QUERY_KEY] });
      void refetch();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteProduct(productId),
    onSuccess: () => {
      toast.success("Mahsulot o'chirildi");
      queryClient.removeQueries({ queryKey: [PRODUCT_QUERY_KEY, "detail"] });
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY, "list"] });
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY, "kpi"] });
      queryClient.invalidateQueries({ queryKey: [ALERTS_QUERY_KEY] });
      navigate("/");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState
          error={error instanceof Error ? error : new Error("Mahsulot topilmadi")}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const verdict = product.verdict;
  const history = [...product.history].slice(-10).reverse();

  const metrics = [
    {
      label: "30 kunlik mediana",
      value: verdict.p_med != null ? formatPrice(verdict.p_med) : "—",
      icon: Activity,
    },
    {
      label: "Tarixiy eng past",
      value: verdict.p_min != null ? formatPrice(verdict.p_min) : "—",
      icon: TrendingDown,
    },
    {
      label: "Haqiqiy chegirma",
      value: verdict.d_real != null ? formatPercent(verdict.d_real) : "—",
      icon: History,
    },
    {
      label: "30 kunlik o'lchovlar",
      value: String(verdict.sample_count),
      icon: RefreshCw,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Dashboard
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            {product.name}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {product.store_name !== hostOf(product.url) && (
              <span className="inline-flex items-center gap-1">
                <Store className="size-3.5" />
                {product.store_name}
              </span>
            )}
            <a
              href={product.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-primary"
            >
              {hostOf(product.url)}
              <ExternalLink className="size-3" />
            </a>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              yangilangan: {timeAgo(product.updated_at)}
            </span>
            {!product.is_active && <Badge variant="slate">Faol emas</Badge>}
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none">
            <Link to={`/products/${product.id}/report`}>
              <Share2 className="size-4" />
              Hisobot
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
          >
            {refresh.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <RefreshCw className="size-4" />
            )}
            Yangilash
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-rose-500"
            aria-label="Mahsulotni o'chirish"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>

      <div className="mt-5">
        <VerdictBanner product={product} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label} className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <metric.icon className="size-3.5" />
              <p className="text-[11px] font-semibold uppercase tracking-wider">{metric.label}</p>
            </div>
            <p className="mt-1.5 font-mono text-base font-bold leading-tight tabular-nums sm:text-lg">
              {metric.value}
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">
            <FlaskConical className="size-3" />
            Narx laboratoriyasi
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight sm:text-xl">
            Deal Score, narx rentgeni va target ehtimoli
          </h2>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Deterministik tahlil · ML anomaliya detektori
        </p>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="min-w-0">
          <DealScoreCard insights={product.insights} />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <InvestigationCard insights={product.insights} />
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <PriceChart product={product} days={days} onDaysChange={(value) => setDays(Number(value))} />
        </div>
        <div className="min-w-0 space-y-4">
          <TargetSniperCard product={product} />
          <InstallmentCard product={product} />
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <XrayTimeline insights={product.insights} />
        </div>
        <div className="min-w-0">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-primary" />
                So'nggi o'lchovlar
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {history.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  O'lchovlar hali yo'q.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-0">Sana</TableHead>
                      <TableHead className="text-right">Narx</TableHead>
                      <TableHead className="pr-0 text-right">Belgi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((point) => (
                      <TableRow key={point.id}>
                        <TableCell className="whitespace-nowrap pl-0 text-[11px] text-muted-foreground">
                          {formatDate(point.recorded_at, {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right font-mono text-[11px] font-medium tabular-nums">
                          {formatPrice(point.price_uzs)}
                        </TableCell>
                        <TableCell className="pr-0 text-right">
                          {point.is_anomaly ? (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500"
                              title={`Z-score: ${point.zscore ?? "—"}`}
                              aria-label="Anomaliya"
                            >
                              <CircleAlert className="size-3.5 shrink-0" />
                              <span className="hidden min-[380px]:inline">anomaliya</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
              <Trash2 className="size-5" />
            </div>
            <DialogTitle>Mahsulotni o'chirish</DialogTitle>
            <DialogDescription>
              «{product.name}» va uning barcha narx tarixi butunlay o'chiriladi. Bu amalni
              qaytarib bo'lmaydi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Bekor qilish
            </Button>
            <Button
              variant="destructive"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              {remove.isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              O'chirish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
