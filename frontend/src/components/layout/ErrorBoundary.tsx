import { Component, type ErrorInfo, type ReactNode } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI render xatosi", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-rose-500/10 text-rose-500">
          <TriangleAlert className="size-6" />
        </span>
        <h1 className="mt-4 text-lg font-semibold">Sahifani ko'rsatishda xatolik yuz berdi</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {this.state.message ?? "Kutilmagan xatolik. Sahifani qayta yuklab ko'ring."}
        </p>
        <Button className="mt-5" onClick={() => window.location.reload()}>
          <RefreshCw className="size-4" />
          Qayta yuklash
        </Button>
      </div>
    );
  }
}
