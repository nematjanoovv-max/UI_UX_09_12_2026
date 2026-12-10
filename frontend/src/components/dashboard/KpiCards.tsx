import { motion } from "framer-motion";
import { BadgePercent, Flame, Package, ShieldAlert, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatPercent } from "@/lib/utils";
import type { Product } from "@/types";

interface Kpi {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  iconClass: string;
  glow: string;
}

export function KpiCards({ products }: { products: Product[] }) {
  const total = products.length;
  const real = products.filter((product) => product.discount_status === "REAL_DISCOUNT").length;
  const fake = products.filter((product) => product.discount_status === "FAKE_DISCOUNT").length;
  const discounts = products
    .map((product) => product.real_discount_percent)
    .filter((value): value is number => value != null && value > 0);
  const best = discounts.length > 0 ? Math.max(...discounts) : null;

  const kpis: Kpi[] = [
    {
      label: "Jami mahsulotlar",
      value: String(total),
      hint: "faol kuzatuvda",
      icon: Package,
      iconClass: "text-sky-500",
      glow: "from-sky-500/10",
    },
    {
      label: "Haqiqiy chegirmalar",
      value: String(real),
      hint: "mediana asosida tasdiqlangan",
      icon: BadgePercent,
      iconClass: "text-emerald-500",
      glow: "from-emerald-500/10",
    },
    {
      label: "Soxta chegirmalar",
      value: String(fake),
      hint: "narx sun'iy oshirilgan",
      icon: ShieldAlert,
      iconClass: "text-rose-500",
      glow: "from-rose-500/10",
    },
    {
      label: "Eng katta chegirma",
      value: best != null ? formatPercent(-best, false).replace("-", "") : "—",
      hint: best != null ? "30 kunlik medianaga nisbatan" : "hali chegirma yo'q",
      icon: Flame,
      iconClass: "text-orange-500",
      glow: "from-orange-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {kpis.map((kpi, index) => (
        <motion.div
          key={kpi.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: index * 0.05 }}
        >
          <Card className="relative h-full overflow-hidden p-3 min-[400px]:p-4 sm:p-5">
            <div
              className={`pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-gradient-to-br ${kpi.glow} to-transparent blur-2xl`}
            />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {kpi.label}
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums sm:text-[28px]">
                  {kpi.value}
                </p>
                <p className="mt-0.5 line-clamp-3 text-[11px] leading-snug text-muted-foreground">
                  {kpi.hint}
                </p>
              </div>
              <span
                className={`hidden size-9 shrink-0 place-items-center rounded-xl bg-muted min-[360px]:grid ${kpi.iconClass}`}
              >
                <kpi.icon className="size-[18px]" />
              </span>
            </div>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
