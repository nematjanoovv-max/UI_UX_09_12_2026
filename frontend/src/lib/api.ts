import type {
  ActivityFeed,
  AlertResponse,
  CreateProductPayload,
  Product,
  ProductDetail,
  ProductFilters,
  ProductInsights,
  RefreshResult,
  SeedResult,
  SystemStatus,
  UpdateProductPayload,
} from "@/types";

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  code: string;
  status: number;
  requestId: string | null;

  constructor(message: string, code = "UNKNOWN_ERROR", status = 0, requestId: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      signal: controller.signal,
      ...init,
    });

    if (!response.ok) {
      let code = "HTTP_ERROR";
      let message = `So'rov muvaffaqiyatsiz (${response.status})`;
      let requestId: string | null = response.headers.get("X-Request-ID");
      try {
        const body = await response.json();
        if (body?.error) {
          code = body.error.code ?? code;
          message = body.error.message ?? message;
          requestId = body.error.request_id ?? requestId;
        }
      } catch {
        /* body JSON emas */
      }
      throw new ApiError(message, code, response.status, requestId);
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(
        "Server javob bermadi — u uyg'onayotgan bo'lishi mumkin. Qayta urinib ko'ring.",
        "TIMEOUT",
        0,
      );
    }
    throw new ApiError(
      "Serverga ulanib bo'lmadi. Internet aloqasini tekshiring.",
      "NETWORK_ERROR",
      0,
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const api = {
  health: () => request<{ status: string }>("/api/v1/health"),

  listProducts: (filters: ProductFilters = {}) =>
    request<Product[]>(
      `/api/v1/products${query({
        search: filters.search,
        status: filters.status === "ALL" ? undefined : filters.status,
        sort: filters.sort,
        limit: filters.limit,
        offset: filters.offset,
      })}`,
    ),

  getProduct: (id: number, days = 30) =>
    request<ProductDetail>(`/api/v1/products/${id}${query({ days })}`),

  getInsights: (id: number, target?: number) =>
    request<ProductInsights>(
      `/api/v1/products/${id}/insights${query({ target })}`,
    ),

  getSystemStatus: () => request<SystemStatus>("/api/v1/system/status"),

  getActivity: (limit = 20) =>
    request<ActivityFeed>(`/api/v1/system/activity${query({ limit })}`),

  createProduct: (payload: CreateProductPayload) =>
    request<Product>("/api/v1/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProduct: (id: number, payload: UpdateProductPayload) =>
    request<Product>(`/api/v1/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  refreshProduct: (id: number) =>
    request<RefreshResult>(`/api/v1/products/${id}/refresh`, { method: "POST" }),

  deleteProduct: (id: number) =>
    request<void>(`/api/v1/products/${id}`, { method: "DELETE" }),

  seedDemo: () => request<SeedResult>("/api/v1/products/seed", { method: "POST" }),

  listAlerts: (unreadOnly = false, limit = 50) =>
    request<AlertResponse>(
      `/api/v1/alerts${query({ unread_only: unreadOnly ? "true" : undefined, limit })}`,
    ),

  markAlertRead: (id: number) =>
    request<{ message: string }>(`/api/v1/alerts/${id}/read`, { method: "PATCH" }),

  markAllAlertsRead: () =>
    request<{ message: string }>("/api/v1/alerts/read-all", { method: "PATCH" }),
};

export const PRODUCT_QUERY_KEY = "products";
export const ALERTS_QUERY_KEY = "alerts";
export const SYSTEM_QUERY_KEY = "system";
