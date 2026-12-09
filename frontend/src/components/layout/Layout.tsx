import { createContext, useContext, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Navbar } from "@/components/layout/Navbar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { ColdStartBanner } from "@/components/layout/ColdStartBanner";
import { AddProductModal } from "@/components/AddProductModal";
import { useColdStart } from "@/hooks/useColdStart";

interface LayoutActions {
  openAddProduct: () => void;
}

const LayoutActionsContext = createContext<LayoutActions | null>(null);

export function useLayoutActions(): LayoutActions {
  const context = useContext(LayoutActionsContext);
  if (!context) throw new Error("useLayoutActions Layout ichida ishlatilishi kerak");
  return context;
}

export function Layout() {
  const [commandOpen, setCommandOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const isColdStarting = useColdStart();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <LayoutActionsContext.Provider value={{ openAddProduct: () => setAddOpen(true) }}>
      <div className="flex min-h-dvh flex-col">
        <Navbar onOpenCommand={() => setCommandOpen(true)} onAddProduct={() => setAddOpen(true)} />
        {isColdStarting && <ColdStartBanner />}
        <main className="flex-1">
          <Outlet />
        </main>
        <footer className="border-t border-border/60 py-6">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
            <p>PriceTracker — chegirma haqiqiyligini matematik tahlil qiluvchi monitor.</p>
            <p className="font-mono">FastAPI · React 19 · Recharts · ML anomaly detector</p>
          </div>
        </footer>

        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          onAddProduct={() => setAddOpen(true)}
        />
        <AddProductModal open={addOpen} onOpenChange={setAddOpen} />
      </div>
    </LayoutActionsContext.Provider>
  );
}
