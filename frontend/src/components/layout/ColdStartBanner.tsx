import { Loader2, ServerCog } from "lucide-react";

export function ColdStartBanner() {
  return (
    <div className="border-b border-amber-500/20 bg-amber-500/10">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 text-sm text-amber-700 dark:text-amber-300 sm:px-6 lg:px-8">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-70" />
          <span className="relative inline-flex size-2.5 rounded-full bg-amber-500" />
        </span>
        <ServerCog className="size-4 shrink-0" />
        <p className="font-medium">Server uyg'onmoqda, iltimos kuting...</p>
        <Loader2 className="ml-auto size-4 shrink-0 animate-spin" />
      </div>
    </div>
  );
}
