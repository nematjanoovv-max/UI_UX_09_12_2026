import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  CheckCheck,
  Loader2,
  ShieldAlert,
  Target,
  TrendingDown,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api, ALERTS_QUERY_KEY } from "@/lib/api";
import { cn, formatPrice, formatPercent, timeAgo } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { AlertItem } from "@/types";

const ALERT_META = {
  PRICE_DROP: {
    icon: TrendingDown,
    className: "bg-emerald-500/10 text-emerald-500",
    variant: "emerald" as const,
    label: "Narx tushdi",
  },
  TARGET_REACHED: {
    icon: Target,
    className: "bg-violet-500/10 text-violet-500",
    variant: "violet" as const,
    label: "Target",
  },
  FAKE_DISCOUNT: {
    icon: ShieldAlert,
    className: "bg-rose-500/10 text-rose-500",
    variant: "rose" as const,
    label: "Soxta chegirma",
  },
};

function AlertRow({
  alert,
  onRead,
  marking = false,
}: {
  alert: AlertItem;
  onRead: (id: number) => void;
  marking?: boolean;
}) {
  const meta = ALERT_META[alert.alert_type] ?? ALERT_META.PRICE_DROP;
  const Icon = meta.icon;

  return (
    <div
      className={cn(
        "flex gap-3 rounded-xl border border-transparent p-3 transition-colors hover:bg-muted/50",
        !alert.is_read && "border-primary/10 bg-primary/[0.04]",
      )}
    >
      <span className={cn("mt-0.5 grid size-9 shrink-0 place-items-center rounded-full", meta.className)}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold">{alert.product_name ?? "Mahsulot"}</p>
          <Badge variant={meta.variant}>{meta.label}</Badge>
          {!alert.is_read && <span className="size-1.5 rounded-full bg-primary" />}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{alert.message}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
          <span className="font-mono tabular-nums">{formatPrice(alert.old_price)}</span>
          <span>→</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatPrice(alert.new_price)}
          </span>
          <span
            className={cn(
              "font-semibold",
              alert.change_percent < 0 ? "text-emerald-500" : "text-rose-500",
            )}
          >
            {formatPercent(alert.change_percent)}
          </span>
          <span className="ml-auto">{timeAgo(alert.created_at)}</span>
        </div>
      </div>
      {!alert.is_read && (
        <Button
          variant="ghost"
          size="icon-sm"
          title="O'qilgan deb belgilash"
          aria-label="O'qilgan deb belgilash"
          disabled={marking}
          onClick={() => onRead(alert.id)}
        >
          {marking ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CheckCheck className="size-4" />
          )}
        </Button>
      )}
    </div>
  );
}

export function AlertDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: [ALERTS_QUERY_KEY, "drawer"],
    queryFn: () => api.listAlerts(false, 50),
    enabled: open,
    refetchInterval: open ? 30_000 : false,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: [ALERTS_QUERY_KEY] });

  const markOne = useMutation({
    mutationFn: (id: number) => api.markAlertRead(id),
    onSuccess: invalidate,
    onError: (error: Error) => toast.error(error.message),
  });

  const markAll = useMutation({
    mutationFn: () => api.markAllAlertsRead(),
    onSuccess: (result) => {
      toast.success(result.message);
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const alerts = data?.items ?? [];
  const unread = data?.unread_count ?? 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="left-auto right-0 top-0 flex h-dvh w-full max-w-md translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-y-0 border-r-0 border-l data-[state=open]:animate-[slide-in-right_220ms_ease-out]"
      >
        <DialogHeader className="flex-row items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
          <span className="hidden size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary min-[400px]:grid">
            <Bell className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base">Bildirishnomalar</DialogTitle>
            <DialogDescription className="truncate text-xs">
              {unread > 0 ? `${unread} ta o'qilmagan xabar` : "Hammasi o'qilgan"}
            </DialogDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={unread === 0 || markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            {markAll.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <CheckCheck className="size-3.5" />
            )}
            <span className="hidden min-[380px]:inline">Barchasi</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label="Yopish"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
          {isLoading ? (
            <div className="space-y-3 p-2">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-24 w-full" />
              ))}
            </div>
          ) : alerts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-20 text-center">
              <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
                <BellOff className="size-6" />
              </span>
              <div>
                <p className="font-semibold">Hozircha bildirishnomalar yo'q</p>
                <p className="mx-auto mt-1 max-w-[240px] text-xs text-muted-foreground">
                  Narx 10%+ tushganda yoki target narxga yetganda shu yerda ko'rinadi.
                </p>
              </div>
            </div>
          ) : (
            alerts.map((alert) => (
              <AlertRow
                key={alert.id}
                alert={alert}
                marking={markOne.isPending && markOne.variables === alert.id}
                onRead={(id) => markOne.mutate(id)}
              />
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
