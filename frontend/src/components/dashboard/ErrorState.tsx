import { RefreshCw, ServerCrash } from "lucide-react";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const apiError = error instanceof ApiError ? error : null;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/[0.04] px-6 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-rose-500/10 text-rose-500">
        <ServerCrash className="size-6" />
      </span>
      <h2 className="mt-4 text-base font-semibold">Ma'lumotlarni yuklab bo'lmadi</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{error.message}</p>
      {apiError && (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground/80">
          {apiError.code}
          {apiError.requestId ? ` · ${apiError.requestId}` : ""}
        </p>
      )}
      <Button className="mt-5" variant="outline" onClick={onRetry}>
        <RefreshCw className="size-4" />
        Qayta urinish
      </Button>
    </div>
  );
}
