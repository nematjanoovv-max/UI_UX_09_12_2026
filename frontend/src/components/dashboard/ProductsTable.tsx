import { Link, useNavigate } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { DealBadge } from "@/components/dashboard/DealBadge";
import { Sparkline } from "@/components/dashboard/Sparkline";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ALL_TIME_LOW_META,
  STATUS_META,
  cn,
  formatPercent,
  formatPrice,
  timeAgo,
} from "@/lib/utils";
import type { Product } from "@/types";

export function ProductsTable({ products }: { products: Product[] }) {
  const navigate = useNavigate();

  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card/80 backdrop-blur-sm">
      <Table className="min-w-[620px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-5">Mahsulot</TableHead>
            <TableHead>Holat</TableHead>
            <TableHead className="text-right">Joriy narx</TableHead>
            <TableHead className="text-right">Real chegirma</TableHead>
            <TableHead className="hidden lg:table-cell">7 kun</TableHead>
            <TableHead className="hidden text-right md:table-cell">Yangilangan</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((product) => {
            const meta = STATUS_META[product.discount_status];
            const color = product.is_all_time_low ? ALL_TIME_LOW_META.chart : meta.chart;
            const change = product.last_change_percent;
            return (
              <TableRow
                key={product.id}
                className="cursor-pointer"
                onClick={() => navigate(`/products/${product.id}`)}
              >
                <TableCell className="max-w-[280px] pl-5">
                  <Link
                    to={`/products/${product.id}`}
                    className="group block"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <p className="truncate font-medium tracking-tight group-hover:text-primary">
                      {product.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{product.store_name}</p>
                  </Link>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1">
                    <StatusBadge status={product.discount_status} withIcon={false} />
                    <DealBadge
                      score={product.deal_score}
                      tone={product.deal_tone}
                      grade={product.deal_grade}
                    />
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <p className="font-mono text-sm font-semibold tabular-nums">
                    {formatPrice(product.current_price, product.currency)}
                  </p>
                  {product.original_price != null &&
                    product.original_price > product.current_price && (
                      <p className="font-mono text-[11px] tabular-nums text-muted-foreground line-through">
                        {formatPrice(product.original_price, product.currency)}
                      </p>
                    )}
                </TableCell>
                <TableCell className="text-right">
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 font-mono text-sm font-semibold tabular-nums",
                      product.real_discount_percent != null &&
                        product.real_discount_percent >= 10
                        ? "text-emerald-500"
                        : "text-muted-foreground",
                    )}
                  >
                    {product.real_discount_percent != null
                      ? formatPercent(product.real_discount_percent)
                      : "—"}
                    {change != null &&
                      (change < 0 ? (
                        <ArrowDownRight className="size-3.5 text-emerald-500" />
                      ) : (
                        <ArrowUpRight className="size-3.5 text-rose-500" />
                      ))}
                  </span>
                </TableCell>
                <TableCell className="hidden w-32 lg:table-cell">
                  <Sparkline data={product.sparkline} color={color} className="h-9" />
                </TableCell>
                <TableCell className="hidden text-right text-xs text-muted-foreground md:table-cell">
                  {timeAgo(product.updated_at)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
