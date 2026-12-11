import { motion } from "framer-motion";
import { DEAL_TONE_META, cn } from "@/lib/utils";
import type { DealTone } from "@/types";

export function DealScoreRing({
  score,
  tone,
  size = 132,
  strokeWidth,
  className,
  caption,
}: {
  score: number | null;
  tone: DealTone;
  size?: number;
  strokeWidth?: number;
  className?: string;
  caption?: string;
}) {
  const meta = DEAL_TONE_META[tone];
  const stroke = strokeWidth ?? Math.max(7, Math.round(size * 0.075));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = score == null ? 0 : Math.min(100, Math.max(0, score)) / 100;
  const offset = circumference * (1 - progress);

  return (
    <div
      className={cn("relative grid place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={meta.hex}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span
          className="font-mono font-bold tabular-nums leading-none"
          style={{ fontSize: size * 0.28, color: meta.hex }}
        >
          {score ?? "—"}
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {caption ?? "deal score"}
        </span>
      </div>
    </div>
  );
}
