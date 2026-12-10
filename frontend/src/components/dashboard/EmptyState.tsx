import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Database, Loader2, PackageOpen, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { useLayoutActions } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";

export function EmptyState({
  filtered = false,
  onClearFilters,
}: {
  filtered?: boolean;
  onClearFilters?: () => void;
}) {
  const queryClient = useQueryClient();
  const { openAddProduct } = useLayoutActions();

  const seed = useMutation({
    mutationFn: api.seedDemo,
    onSuccess: (result) => {
      if (result.created_products === 0) {
        toast.info("Demo dataset allaqachon yuklangan.");
      } else {
        toast.success(`${result.created_products} ta demo mahsulot yuklandi`);
      }
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/40 px-6 py-20 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-primary/15 to-accent/10 text-primary">
        <PackageOpen className="size-7" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">
        {filtered ? "Filtrga mos mahsulot topilmadi" : "Hali mahsulot kuzatilmayapti"}
      </h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {filtered
          ? "Qidiruv so'zi yoki holat filtrini o'zgartirib ko'ring."
          : "Namuna dataset 6 ta mahsulot va 60–90 kunlik narx tarixi bilan tizimni darhol sinab ko'rish imkonini beradi."}
      </p>
      {filtered ? (
        onClearFilters && (
          <Button variant="outline" className="mt-5" onClick={onClearFilters}>
            <X className="size-4" />
            Filtrlarni tozalash
          </Button>
        )
      ) : (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button onClick={() => seed.mutate()} disabled={seed.isPending}>
            {seed.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Database className="size-4" />
            )}
            Namuna yuklash
          </Button>
          <Button variant="outline" onClick={openAddProduct}>
            <Plus className="size-4" />
            Mahsulot qo'shish
          </Button>
        </div>
      )}
    </div>
  );
}
