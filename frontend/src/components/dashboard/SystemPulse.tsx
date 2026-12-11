import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BellRing,
  PackagePlus,
  Radar,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { api, SYSTEM_QUERY_KEY } from "@/lib/api";
import { DEAL_TONE_META, cn, parseApiDate } from "@/lib/utils";
import type { ActivityItem, ScanRun } from "@/types";

const KIND_ICONS: Record<ActivityItem["kind"], LucideIcon> = {
  scan: Radar,
  alert: BellRing,
  anomaly: Activity,
  product: PackagePlus,
};

const SCAN_STATUS_LABELS: Record<ScanRun["status"], string> = {
  RUNNING: "skaner ishlamoqda",
  SUCCESS: "skaner muvaffaqiyatli",
  PARTIAL: "qisman yakunlandi",
  FAILED: "xatolik bilan yakunlandi",
};

function countdown(target: string, now: number): string {
  const diff = parseApiDate(target).getTime() - now;
  if (Number.isNaN(diff) || diff <= 0) return "hozir";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} daq`;
  const hours = Math.floor(minutes / 60);
  return `${hours} soat ${minutes % 60} daq`;
}

function clockOf(iso: string): string {
  return new Intl.DateTimeFormat("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(parseApiDate(iso));
}

export function SystemPulse() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const { data: status } = useQuery({
    queryKey: [SYSTEM_QUERY_KEY, "status"],
    queryFn: api.getSystemStatus,
    refetchInterval: 20_000,
  });

  const { data: feed } = useQuery({
    queryKey: [SYSTEM_QUERY_KEY, "activity"],
    queryFn: () => api.getActivity(10),
    refetchInterval: 20_000,
  });

  const items = (feed?.items ?? []).slice(0, 7);
  const lastScan = status?.last_scan;

  return (
    <section className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xl shadow-black/20">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_200px_at_20%_-20%,rgba(16,185,129,0.14),transparent)]" />
      <header className="relative flex items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-emerald-400" />
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">
            System Pulse
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
          </span>
          live
        </span>
      </header>

      <div className="relative grid grid-cols-3 divide-x divide-slate-800/80 border-b border-slate-800/80">
        {[
          { label: "Mahsulotlar", value: status?.products_total ?? "—" },
          { label: "Anomaliya 24s", value: status?.anomalies_24h ?? "—" },
          { label: "O'qilmagan", value: status?.alerts_unread ?? "—" },
        ].map((stat) => (
          <div key={stat.label} className="px-3 py-2.5 text-center">
            <p className="font-mono text-base font-bold tabular-nums text-white">{stat.value}</p>
            <p className="text-[9px] font-medium uppercase tracking-wider text-slate-500">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="relative flex-1 overflow-hidden px-4 py-2.5">
        {items.length === 0 ? (
          <p className="py-6 text-center font-mono text-[11px] text-slate-500">
            <span className="text-emerald-400">$</span> faoliyat kutilmoqda...
          </p>
        ) : (
          <ul className="space-y-1.5">
            {items.map((item) => {
              const Icon = KIND_ICONS[item.kind] ?? Radar;
              const tone = DEAL_TONE_META[item.tone];
              return (
                <li key={item.id} className="flex items-start gap-2 font-mono text-[10.5px] leading-snug">
                  <span className="shrink-0 text-slate-600">[{clockOf(item.occurred_at)}]</span>
                  <Icon className={cn("mt-0.5 size-3 shrink-0", tone.text)} />
                  <div className="min-w-0">
                    <p className="truncate text-slate-300">
                      <span className={tone.text}>{item.title}</span>
                      {item.kind === "scan" && lastScan && (
                        <span className="text-slate-500"> · {SCAN_STATUS_LABELS[lastScan.status]}</span>
                      )}
                    </p>
                    <p className="truncate text-slate-500">{item.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="relative border-t border-slate-800/80 px-4 py-2.5 font-mono text-[10px] text-slate-500">
        <span className="text-emerald-400">$</span> keyingi skan:{" "}
        <span className="text-slate-300">
          {status ? countdown(status.next_scan_at, now) : "—"}
        </span>{" "}
        · cron har 6 soatda
        <span className="ml-0.5 inline-block w-1.5 animate-pulse bg-emerald-400 align-middle">
          &nbsp;
        </span>
      </footer>
    </section>
  );
}
