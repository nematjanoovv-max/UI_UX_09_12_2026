export type DiscountStatus =
  | "REAL_DISCOUNT"
  | "FAKE_DISCOUNT"
  | "PRICE_INCREASED"
  | "NORMAL_PRICE"
  | "INSUFFICIENT_DATA";

export interface PricePoint {
  id: number;
  price: number;
  price_uzs: number;
  original_price: number | null;
  is_anomaly: boolean;
  recorded_at: string;
  zscore: number | null;
}

export interface Verdict {
  status: DiscountStatus;
  label: string;
  message: string;
  d_real: number | null;
  p_curr: number;
  p_med: number | null;
  p_min: number | null;
  p_orig: number | null;
  is_all_time_low: boolean;
  presale_spike: boolean;
  sample_count: number;
}

export type DealTone = "positive" | "neutral" | "warning" | "danger";

export interface DealScoreFactor {
  key: string;
  label: string;
  points: number;
  tone: DealTone;
  detail: string;
}

export interface DealScore {
  score: number | null;
  grade: string;
  tone: DealTone;
  factors: DealScoreFactor[];
}

export interface XrayEvent {
  event_type: string;
  label: string;
  description: string;
  occurred_at: string;
  price: number | null;
  previous_price: number | null;
  change_percent: number | null;
  severity: DealTone;
}

export interface TargetHorizon {
  days: number;
  probability: number | null;
  expected_days: number | null;
  sample_windows: number;
  label: string;
}

export type TargetRecommendation = "BUY" | "WAIT" | "WATCH" | "AVOID";

export interface TargetOutlook {
  target: number;
  target_source: "custom" | "saved" | "suggested";
  recommendation: TargetRecommendation;
  recommendation_label: string;
  reason: string;
  confidence: string;
  expected_days: number | null;
  horizons: TargetHorizon[];
  note: string;
}

export interface InsightEvidence {
  label: string;
  detail: string;
  tone: DealTone;
}

export interface Investigation {
  headline: string;
  summary: string;
  evidence: InsightEvidence[];
  confidence: string;
}

export interface ProductInsights {
  product_id: number;
  deal_score: DealScore;
  events: XrayEvent[];
  target_outlook: TargetOutlook;
  investigation: Investigation;
  median_price: number | null;
  generated_at: string;
}

export interface Product {
  id: number;
  name: string;
  url: string;
  store_name: string;
  currency: string;
  current_price: number;
  price_uzs: number;
  original_price: number | null;
  target_price: number | null;
  discount_status: DiscountStatus;
  is_all_time_low: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  real_discount_percent: number | null;
  last_change_percent: number | null;
  sparkline: number[];
  deal_score: number | null;
  deal_grade: string | null;
  deal_tone: DealTone | null;
}

export interface ProductDetail extends Product {
  history: PricePoint[];
  verdict: Verdict;
  insights: ProductInsights | null;
}

export interface ScanRun {
  id: number;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
  total_products: number;
  refreshed: number;
  failed: number;
  alerts_created: number;
  triggered_by: string;
  status: "RUNNING" | "SUCCESS" | "PARTIAL" | "FAILED";
}

export interface SystemStatus {
  status: string;
  products_total: number;
  products_active: number;
  history_points: number;
  alerts_total: number;
  alerts_unread: number;
  anomalies_24h: number;
  last_scan: ScanRun | null;
  next_scan_at: string;
  generated_at: string;
}

export interface ActivityItem {
  id: string;
  kind: "scan" | "alert" | "anomaly" | "product";
  title: string;
  description: string;
  occurred_at: string;
  tone: DealTone;
  product_id: number | null;
  product_name: string | null;
}

export interface ActivityFeed {
  items: ActivityItem[];
}

export interface AlertItem {
  id: number;
  product_id: number;
  product_name: string | null;
  alert_type: "PRICE_DROP" | "TARGET_REACHED" | "FAKE_DISCOUNT";
  old_price: number;
  new_price: number;
  change_percent: number;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AlertResponse {
  items: AlertItem[];
  unread_count: number;
}

export interface RefreshResult {
  product_id: number;
  name: string;
  status: DiscountStatus;
  old_price: number;
  new_price: number;
  change_percent: number;
  alerts_created: number;
}

export interface SeedResult {
  created_products: number;
  skipped_products: number;
  created_history_points: number;
}

export interface CreateProductPayload {
  name: string;
  url: string;
  store_name?: string;
  currency?: string;
  target_price?: number | null;
}

export interface UpdateProductPayload {
  target_price?: number | null;
  is_active?: boolean;
}

export interface ProductFilters {
  search?: string;
  status?: DiscountStatus | "ALL";
  sort?: "newest" | "price_asc" | "price_desc" | "name_asc";
  limit?: number;
  offset?: number;
}
