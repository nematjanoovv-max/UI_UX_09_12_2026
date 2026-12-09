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
}

export interface ProductDetail extends Product {
  history: PricePoint[];
  verdict: Verdict;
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
