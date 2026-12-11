import { useState } from "react";
import { CreditCard } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatPrice } from "@/lib/utils";
import type { ProductDetail } from "@/types";

const MONTHS = [3, 6, 12] as const;

export function InstallmentCard({ product }: { product: ProductDetail }) {
  const [months, setMonths] = useState<(typeof MONTHS)[number]>(6);
  const monthly = product.price_uzs / months;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="size-4 text-sky-400" />
          Bo'lib to'lash
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted p-1">
          {MONTHS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMonths(option)}
              aria-pressed={months === option}
              className={cn(
                "rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                months === option
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option} oy
            </button>
          ))}
        </div>

        <div className="mt-3 rounded-xl border border-sky-500/20 bg-sky-500/[0.06] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Taxminiy oylik to'lov
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-500 dark:text-sky-400">
            {formatPrice(monthly)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {months} oy × {formatPrice(monthly)} · 0% ustama sharti bilan
          </p>
        </div>

        <p className="mt-2 text-[10px] leading-snug text-muted-foreground/80">
          Bu shartli hisob — bank yoki do'kon to'lov rejasi emas. Aniq shartlarni sotuvchida
          tekshiring.
        </p>
      </CardContent>
    </Card>
  );
}
