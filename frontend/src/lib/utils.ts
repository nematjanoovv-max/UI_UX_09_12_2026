import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { DealTone, DiscountStatus, TargetRecommendation } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const numberFormatter = new Intl.NumberFormat("uz-UZ");

const UZ_MONTHS = [
  "yan",
  "fev",
  "mar",
  "apr",
  "may",
  "iyn",
  "iyl",
  "avg",
  "sen",
  "okt",
  "noy",
  "dek",
];

export function parseApiDate(iso: string): Date {
  if (!iso) return new Date(Number.NaN);
  return new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Math.round(value));
}

export function formatPrice(value: number, currency = "UZS"): string {
  const rounded = Math.round(value);
  if (currency === "USD") return `$${numberFormatter.format(rounded)}`;
  if (currency === "EUR") return `€${numberFormatter.format(rounded)}`;
  return `${numberFormatter.format(rounded)} so'm`;
}

export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} mlrd`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} mln`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)} ming`;
  return numberFormatter.format(value);
}

export function formatPercent(value: number | null | undefined, withSign = true): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = withSign && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  const date = parseApiDate(iso);
  if (opts) return new Intl.DateTimeFormat("uz-UZ", opts).format(date);
  return `${String(date.getDate()).padStart(2, "0")} ${UZ_MONTHS[date.getMonth()]}`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parseApiDate(iso));
}

export function timeAgo(iso: string): string {
  const date = parseApiDate(iso).getTime();
  const seconds = Math.floor((Date.now() - date) / 1000);
  if (seconds < 60) return "hozir";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} daq oldin`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} kun oldin`;
  const dateValue = parseApiDate(iso);
  return `${String(dateValue.getDate()).padStart(2, "0")} ${UZ_MONTHS[dateValue.getMonth()]} ${dateValue.getFullYear()}`;
}

export interface StatusMeta {
  label: string;
  short: string;
  badge: string;
  dot: string;
  icon: string;
  gradient: string;
  chart: string;
}

export const STATUS_META: Record<DiscountStatus, StatusMeta> = {
  REAL_DISCOUNT: {
    label: "Haqiqiy chegirma",
    short: "Chegirma",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
    icon: "text-emerald-500",
    gradient: "from-emerald-500/15 via-emerald-500/5 to-transparent",
    chart: "#10b981",
  },
  FAKE_DISCOUNT: {
    label: "Soxta chegirma",
    short: "Soxta",
    badge: "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
    dot: "bg-rose-500",
    icon: "text-rose-500",
    gradient: "from-rose-500/15 via-rose-500/5 to-transparent",
    chart: "#f43f5e",
  },
  PRICE_INCREASED: {
    label: "Narx oshgan",
    short: "Oshgan",
    badge: "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400",
    dot: "bg-orange-500",
    icon: "text-orange-500",
    gradient: "from-orange-500/15 via-orange-500/5 to-transparent",
    chart: "#f97316",
  },
  NORMAL_PRICE: {
    label: "Odatiy narx",
    short: "Odatiy",
    badge: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    dot: "bg-sky-500",
    icon: "text-sky-500",
    gradient: "from-sky-500/15 via-sky-500/5 to-transparent",
    chart: "#0ea5e9",
  },
  INSUFFICIENT_DATA: {
    label: "Kuzatuv boshlandi",
    short: "Kuzatuv",
    badge: "border-slate-400/30 bg-slate-400/10 text-slate-600 dark:text-slate-400",
    dot: "bg-slate-400",
    icon: "text-slate-400",
    gradient: "from-slate-400/15 via-slate-400/5 to-transparent",
    chart: "#94a3b8",
  },
};

export const ALL_TIME_LOW_META = {
  label: "Tarixiy eng past",
  badge: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
  dot: "bg-violet-500",
  chart: "#8b5cf6",
};

export const DEAL_TONE_META: Record<
  DealTone,
  { hex: string; text: string; soft: string; border: string; dot: string }
> = {
  positive: {
    hex: "#10b981",
    text: "text-emerald-500",
    soft: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    dot: "bg-emerald-500",
  },
  neutral: {
    hex: "#0ea5e9",
    text: "text-sky-500",
    soft: "bg-sky-500/10",
    border: "border-sky-500/30",
    dot: "bg-sky-500",
  },
  warning: {
    hex: "#f97316",
    text: "text-orange-500",
    soft: "bg-orange-500/10",
    border: "border-orange-500/30",
    dot: "bg-orange-500",
  },
  danger: {
    hex: "#f43f5e",
    text: "text-rose-500",
    soft: "bg-rose-500/10",
    border: "border-rose-500/30",
    dot: "bg-rose-500",
  },
};

export const RECOMMENDATION_META: Record<
  TargetRecommendation,
  { label: string; tone: DealTone; action: string }
> = {
  BUY: { label: "Sotib olish mumkin", tone: "positive", action: "BUY" },
  WAIT: { label: "Kutish mantiqiy", tone: "warning", action: "WAIT" },
  WATCH: { label: "Kuzatishda davom", tone: "neutral", action: "WATCH" },
  AVOID: { label: "Kutmang", tone: "danger", action: "AVOID" },
};
