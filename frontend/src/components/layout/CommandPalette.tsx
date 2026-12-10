import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  Database,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Sun,
  TrendingDown,
} from "lucide-react";
import { toast } from "sonner";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { STATUS_META, formatPrice } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export function CommandPalette({
  open,
  onOpenChange,
  onAddProduct,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddProduct: () => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) setSearch("");
  }, [open]);

  const { data: products } = useQuery({
    queryKey: [PRODUCT_QUERY_KEY, "palette"],
    queryFn: () => api.listProducts({ limit: 100 }),
    enabled: open,
    staleTime: 60_000,
  });

  const seed = useMutation({
    mutationFn: api.seedDemo,
    onSuccess: (result) => {
      if (result.created_products === 0) {
        toast.info("Demo dataset allaqachon yuklangan.");
      } else {
        toast.success(`${result.created_products} ta demo mahsulot yuklandi`);
      }
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const run = (action: () => void) => {
    onOpenChange(false);
    window.setTimeout(action, 150);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose className="max-w-xl overflow-hidden p-0">
        <DialogTitle className="sr-only">Buyruqlar paneli</DialogTitle>
        <DialogDescription className="sr-only">
          Mahsulot qidirish, sahifaga o'tish yoki amal bajarish uchun buyruqlar ro'yxati.
        </DialogDescription>
        <Command shouldFilter className="cmdbk">
          <div className="flex items-center gap-2 border-b border-border px-3.5">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder="Mahsulot yoki amal qidiring..."
              className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ESC
            </kbd>
          </div>
          <Command.List className="max-h-[340px] overflow-y-auto p-2">
            <Command.Empty className="py-10 text-center text-sm text-muted-foreground">
              Hech narsa topilmadi.
            </Command.Empty>

            <Command.Group heading="Amallar">
              <Command.Item onSelect={() => run(onAddProduct)}>
                <Plus className="size-4 text-primary" />
                <span>Yangi mahsulot qo'shish</span>
              </Command.Item>
              <Command.Item value="dashboard bosh sahifa" onSelect={() => run(() => navigate("/"))}>
                <LayoutDashboard className="size-4 text-muted-foreground" />
                <span>Dashboard</span>
              </Command.Item>
              <Command.Item
                value="namuna demo dataset yuklash"
                onSelect={() => run(() => seed.mutate())}
              >
                <Database className="size-4 text-muted-foreground" />
                <span>Namuna datasetni yuklash</span>
              </Command.Item>
              <Command.Item
                value="mavzu theme dark light almashtirish"
                onSelect={() => run(toggleTheme)}
              >
                {theme === "dark" ? (
                  <Moon className="size-4 text-muted-foreground" />
                ) : (
                  <Sun className="size-4 text-muted-foreground" />
                )}
                <span>{theme === "dark" ? "Yorug' rejimga o'tish" : "Tungi rejimga o'tish"}</span>
              </Command.Item>
            </Command.Group>

            {products && products.length > 0 && (
              <Command.Group heading={`Mahsulotlar (${products.length})`}>
                {products.map((product) => (
                  <Command.Item
                    key={product.id}
                    value={`${product.name} ${product.store_name}`}
                    onSelect={() => run(() => navigate(`/products/${product.id}`))}
                  >
                    <TrendingDown className={`size-4 ${STATUS_META[product.discount_status].icon}`} />
                    <span className="min-w-0 flex-1 truncate">{product.name}</span>
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatPrice(product.price_uzs)}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
          <div className="flex items-center justify-between border-t border-border px-3.5 py-2 text-[11px] text-muted-foreground">
            <span>↑↓ navigatsiya · ↵ tanlash · esc yopish</span>
            <span>{products?.length ?? 0} mahsulot</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
