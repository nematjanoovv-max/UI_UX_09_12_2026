import { Sparkles } from "lucide-react";
import { DEAL_TONE_META, cn } from "@/lib/utils";
import type { DealTone } from "@/types";

export function DealBadge({
  score,
  tone,
  grade,
  className,
}: {
  score: number | null;
  tone: DealTone | null;
  grade: string | null;
  className?: string;
}) {
  if (score == null || tone == null) return null;
  const meta = DEAL_TONE_META[tone];

  return (
    <span
      title={grade ? `Deal Score: ${score}/100 — ${grade}` : `Deal Score: ${score}/100`}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
        meta.soft,
        meta.border,
        meta.text,
        className,
      )}
    >
      <Sparkles className="size-3" />
      {score}
      <span className="font-sans font-medium opacity-70">deal</span>
    </span>
  );
}
