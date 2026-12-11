import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Database,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useLayoutActions } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InsightHero } from "@/components/dashboard/InsightHero";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { ProductCard } from "@/components/dashboard/ProductCard";
import { SystemPulse } from "@/components/dashboard/SystemPulse";
import { ProductsTable } from "@/components/dashboard/ProductsTable";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { ErrorState } from "@/components/dashboard/ErrorState";
import { STATUS_META } from "@/lib/utils";
import type { DiscountStatus, ProductFilters } from "@/types";

const STATUS_OPTIONS: { value: DiscountStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "Barcha holatlar" },
  { value: "REAL_DISCOUNT", label: STATUS_META.REAL_DISCOUNT.label },
  { value: "FAKE_DISCOUNT", label: STATUS_META.FAKE_DISCOUNT.label },
  { value: "PRICE_INCREASED", label: STATUS_META.PRICE_INCREASED.label },
  { value: "NORMAL_PRICE", label: STATUS_META.NORMAL_PRICE.label },
  { value: "INSUFFICIENT_DATA", label: STATUS_META.INSUFFICIENT_DATA.label },
];

const SORT_OPTIONS: { value: NonNullable<ProductFilters["sort"]>; label: string }[] = [
  { value: "newest", label: "Yangilanganlar" },
  { value: "price_asc", label: "Narx: arzon → qimmat" },
  { value: "price_desc", label: "Narx: qimmat → arzon" },
  { value: "name_asc", label: "Nomi: A–Z" },
];

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { openAddProduct } = useLayoutActions();

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput, 350);
  const [status, setStatus] = useState<DiscountStatus | "ALL">("ALL");
  const [sort, setSort] = useState<NonNullable<ProductFilters["sort"]>>("newest");
  const [view, setView] = useState<"grid" | "table">("grid");

  const hasFilters = search.trim() !== "" || status !== "ALL";

  const {
    data: products,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: [PRODUCT_QUERY_KEY, "list", { search, status, sort }],
    queryFn: () => api.listProducts({ search, status, sort, limit: 100 }),
    placeholderData: keepPreviousData,
  });

  const { data: allProducts } = useQuery({
    queryKey: [PRODUCT_QUERY_KEY, "kpi"],
    queryFn: () => api.listProducts({ limit: 100 }),
    staleTime: 60_000,
  });

  const seed = useMutation({
    mutationFn: api.seedDemo,
    onSuccess: (result) => {
      if (result.created_products === 0) {
        toast.info("Demo dataset allaqachon yuklangan.");
      } else {
        toast.success(
          `${result.created_products} ta mahsulot va ${result.created_history_points} ta o'lchov yuklandi`,
        );
      }
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const clearFilters = () => {
    setSearchInput("");
    setStatus("ALL");
  };

  const insightProducts = allProducts ?? products ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            Narx monitoringi
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Chegirmalar haqiqatan ham foydalimi?
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Tizim har bir mahsulot narxini muntazam o'lchaydi, medianani hisoblaydi va
            chegirmaning sun'iy yoki haqiqiy ekanini aniqlaydi.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none"
            onClick={() => seed.mutate()}
            disabled={seed.isPending}
          >
            {seed.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Database className="size-4" />
            )}
            Namuna
          </Button>
          <Button size="sm" className="flex-1 sm:flex-none" onClick={openAddProduct}>
            <Plus className="size-4" />
            Mahsulot qo'shish
          </Button>
        </div>
      </div>

      <div className="mt-6">
        <KpiCards products={insightProducts} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {insightProducts.length > 0 && (
          <div className="min-w-0 lg:col-span-2">
            <InsightHero products={insightProducts} />
          </div>
        )}
        <div className={insightProducts.length > 0 ? "min-w-0" : "min-w-0 lg:col-span-3"}>
          <SystemPulse />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/70 p-3 backdrop-blur-sm md:flex-row md:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Mahsulot yoki do'kon qidirish..."
            className="pl-9 pr-9"
            aria-label="Mahsulot qidirish"
          />
          {searchInput && (
            <button
              type="button"
              aria-label="Qidiruvni tozalash"
              onClick={() => setSearchInput("")}
              className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 items-center gap-2 md:flex md:flex-wrap">
          <Select value={status} onValueChange={(value) => setStatus(value as DiscountStatus | "ALL")}>
            <SelectTrigger className="w-full md:w-[190px]" aria-label="Holat bo'yicha filtr">
              <SelectValue placeholder="Holat" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(value) => setSort(value as NonNullable<ProductFilters["sort"]>)}>
            <SelectTrigger className="w-full md:w-[200px]" aria-label="Saralash">
              <SelectValue placeholder="Saralash" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="col-span-2 flex items-center justify-end gap-2 md:col-auto">
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Tozalash
              </Button>
            )}
            <div className="flex items-center rounded-lg border border-border bg-background/60 p-0.5">
              <button
                type="button"
                aria-label="Grid ko'rinish"
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
                className={`grid size-8 place-items-center rounded-md transition-colors ${
                  view === "grid" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Jadval ko'rinish"
                aria-pressed={view === "table"}
                onClick={() => setView("table")}
                className={`grid size-8 place-items-center rounded-md transition-colors ${
                  view === "table" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
        <p>
          {products ? `${products.length} ta mahsulot` : "Yuklanmoqda..."}
          {hasFilters && products ? " (filtrlangan)" : ""}
        </p>
        {isFetching && !isLoading && (
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="size-3.5 animate-spin" />
            yangilanmoqda
          </span>
        )}
      </div>

      <div className="mt-3">
        {isLoading ? (
          view === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} className="h-[290px] w-full rounded-2xl" />
              ))}
            </div>
          ) : (
            <Skeleton className="h-96 w-full rounded-2xl" />
          )
        ) : isError && error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : !products || products.length === 0 ? (
          <EmptyState filtered={hasFilters} onClearFilters={clearFilters} />
        ) : view === "grid" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <ProductsTable products={products} />
        )}
      </div>
    </div>
  );
}
