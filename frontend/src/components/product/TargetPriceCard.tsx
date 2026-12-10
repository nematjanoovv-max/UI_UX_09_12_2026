import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Save, Target, X } from "lucide-react";
import { toast } from "sonner";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { formatPercent, formatPrice } from "@/lib/utils";
import type { ProductDetail } from "@/types";

export function TargetPriceCard({ product }: { product: ProductDetail }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(
    product.target_price != null ? String(Math.round(product.target_price)) : "",
  );

  useEffect(() => {
    setValue(product.target_price != null ? String(Math.round(product.target_price)) : "");
  }, [product.target_price]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
  };

  const targetMutation = useMutation({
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

  const saveTarget = () => {
    const parsed = value.trim() === "" ? null : Number(value);
    if (parsed != null && (Number.isNaN(parsed) || parsed < 0)) {
      toast.error("Target narx noto'g'ri");
      return;
    }
    targetMutation.mutate(parsed);
  };

  const target = product.target_price;
  const remaining =
    target != null && product.price_uzs > target
      ? ((product.price_uzs - target) / product.price_uzs) * 100
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="size-4 text-violet-400" />
          Target narx va kuzatuv
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            saveTarget();
          }}
        >
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="numeric"
            placeholder="Masalan: 2500000"
            aria-label="Target narx"
            className="min-w-0"
          />
          <Button
            type="submit"
            disabled={targetMutation.isPending}
            size="icon"
            aria-label="Target narxni saqlash"
            title="Saqlash"
          >
            {targetMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
          </Button>
          {target != null && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Targetni tozalash"
              aria-label="Target narxni tozalash"
              onClick={() => targetMutation.mutate(null)}
              disabled={targetMutation.isPending}
            >
              <X className="size-4" />
            </Button>
          )}
        </form>

        {target != null ? (
          <div className="rounded-xl border border-violet-500/20 bg-violet-500/[0.06] p-3 text-xs">
            <p className="flex items-center gap-1.5 font-medium text-violet-500 dark:text-violet-300">
              <BellRing className="size-3.5" />
              Target: {formatPrice(target)}
            </p>
            <p className="mt-1 text-muted-foreground">
              {remaining != null
                ? `Targetga yetish uchun yana ${formatPercent(-remaining)} tushishi kerak.`
                : "Narx targetga yetdi yoki undan past — bildirishnoma yuboriladi."}
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Target narx belgilang — narx unga tushganda bildirishnoma olasiz.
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
      </CardContent>
    </Card>
  );
}
