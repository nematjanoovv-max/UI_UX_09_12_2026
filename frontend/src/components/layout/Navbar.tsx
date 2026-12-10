import { Link, NavLink } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, Plus, Search, TrendingDown } from "lucide-react";
import { api, ALERTS_QUERY_KEY } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AlertDrawer } from "@/components/layout/AlertDrawer";

export function Navbar({
  alertsOpen,
  onAlertsOpenChange,
  onOpenCommand,
  onAddProduct,
}: {
  alertsOpen: boolean;
  onAlertsOpenChange: (open: boolean) => void;
  onOpenCommand: () => void;
  onAddProduct: () => void;
}) {
  const { data } = useQuery({
    queryKey: [ALERTS_QUERY_KEY, "unread-count"],
    queryFn: () => api.listAlerts(true, 1),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const unread = data?.unread_count ?? 0;

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="PriceTracker bosh sahifa" className="group flex shrink-0 items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 shadow-lg shadow-emerald-500/25 transition-transform group-hover:scale-105">
            <TrendingDown className="size-5 text-emerald-950" strokeWidth={2.5} />
          </span>
          <span className="hidden leading-none min-[400px]:block">
            <span className="block text-[15px] font-extrabold tracking-tight">PriceTracker</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Narx razvedkasi
            </span>
          </span>
        </Link>

        <nav className="ml-5 hidden items-center gap-1 md:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                isActive && "bg-muted text-foreground",
              )
            }
          >
            Dashboard
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCommand}
            aria-label="Qidirish va buyruqlar"
            className="flex h-8 items-center gap-2 rounded-lg border border-border bg-card/60 px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:px-2.5"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">Qidirish</span>
            <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              Ctrl K
            </kbd>
          </button>

          <Button
            variant="ghost"
            size="icon"
            className="sm:hidden"
            aria-label="Mahsulot qo'shish"
            onClick={onAddProduct}
          >
            <Plus className="size-[18px]" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Bildirishnomalar"
            onClick={() => onAlertsOpenChange(true)}
          >
            <Bell className="size-[18px]" />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white shadow">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Button>

          <ThemeToggle />

          <Button size="sm" className="hidden sm:inline-flex" onClick={onAddProduct}>
            <Plus className="size-4" />
            Mahsulot
          </Button>
        </div>
      </div>

      <AlertDrawer open={alertsOpen} onOpenChange={onAlertsOpenChange} />
    </header>
  );
}
