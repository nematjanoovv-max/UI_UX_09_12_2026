import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Loader2, Plus, Sparkles, Tag } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { api, PRODUCT_QUERY_KEY } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const schema = z.object({
  name: z.string().trim().min(2, "Kamida 2 belgi kiriting").max(255, "Juda uzun nom"),
  url: z
    .string()
    .trim()
    .min(10, "URL juda qisqa")
    .refine((value) => /^https?:\/\/.+\..+/.test(value), "To'liq http(s) URL kiriting"),
  target_price: z
    .string()
    .optional()
    .refine(
      (value) => !value || (!Number.isNaN(Number(value)) && Number(value) >= 0),
      "Target narx noto'g'ri",
    ),
});

type FormValues = z.infer<typeof schema>;

export function AddProductModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", url: "", target_price: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.createProduct({
        name: values.name,
        url: values.url,
        target_price: values.target_price ? Number(values.target_price) : null,
      }),
    onSuccess: (product) => {
      toast.success(`"${product.name}" kuzatuvga qo'shildi`);
      queryClient.invalidateQueries({ queryKey: [PRODUCT_QUERY_KEY] });
      reset();
      setServerError(null);
      onOpenChange(false);
    },
    onError: (error: Error) => {
      setServerError(error.message);
      toast.error(error.message);
    },
  });

  const close = (next: boolean) => {
    if (!next) {
      setServerError(null);
      reset();
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-0">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Tag className="size-5" />
          </div>
          <DialogTitle>Yangi mahsulot kuzatish</DialogTitle>
          <DialogDescription>
            Ruxsat etilgan do'kondan mahsulot havolasini kiriting — narx tarixi avtomatik yig'iladi.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit((values) => mutation.mutate(values))}
          className="space-y-4 px-6 pb-6 pt-1"
        >
          <div className="space-y-1.5">
            <label htmlFor="product-name" className="text-sm font-medium">
              Mahsulot nomi
            </label>
            <Input
              id="product-name"
              placeholder="Masalan: Samsung Galaxy A55 128GB"
              autoFocus
              {...register("name")}
            />
            {errors.name && <p className="text-xs text-rose-500">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="product-url" className="text-sm font-medium">
              Mahsulot URL
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="product-url"
                placeholder="https://demo.pricetracker.uz/p/mahsulot"
                className="pl-9"
                {...register("url")}
              />
            </div>
            {errors.url && <p className="text-xs text-rose-500">{errors.url.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="product-target" className="text-sm font-medium">
              Target narx <span className="font-normal text-muted-foreground">(ixtiyoriy)</span>
            </label>
            <Input
              id="product-target"
              inputMode="numeric"
              placeholder="Masalan: 2500000"
              {...register("target_price")}
            />
            {errors.target_price && (
              <p className="text-xs text-rose-500">{errors.target_price.message}</p>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs text-muted-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              Demo uchun:{" "}
              <code className="rounded bg-background/80 px-1 py-0.5 font-mono text-[11px]">
                https://demo.pricetracker.uz/p/yangi-mahsulot
              </code>{" "}
              — birinchi o'lchovdan so'ng holat{" "}
              <span className="font-semibold text-foreground">INSUFFICIENT_DATA</span> bo'ladi.
            </p>
          </div>

          {serverError && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500">
              {serverError}
            </div>
          )}

          <DialogFooter className="p-0 pt-2">
            <Button type="button" variant="outline" onClick={() => close(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Qo'shish
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
