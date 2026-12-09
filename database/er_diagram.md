# ER Diagram — PriceTracker

```mermaid
erDiagram
    PRODUCTS ||--o{ PRICE_HISTORY : "o'lchovlar tarixi"
    PRODUCTS ||--o{ ALERTS : "bildirishnomalar"

    PRODUCTS {
        int id PK
        string name
        string url UK
        string store_name
        string currency
        decimal current_price
        decimal price_uzs
        decimal original_price
        decimal target_price
        string discount_status
        bool is_all_time_low
        bool is_active
        datetime created_at
        datetime updated_at
    }

    PRICE_HISTORY {
        int id PK
        int product_id FK
        decimal price
        decimal price_uzs
        decimal original_price
        bool is_anomaly
        datetime recorded_at
    }

    ALERTS {
        int id PK
        int product_id FK
        string alert_type
        decimal old_price
        decimal new_price
        decimal change_percent
        text message
        bool is_read
        datetime created_at
    }
```

## Munosabatlar

- **products → price_history**: 1:N. Har bir o'lchov `ON DELETE CASCADE` bilan bog'langan.
  Tezkor so'rovlar uchun `(product_id, recorded_at)` kompozit indeksi mavjud.
- **products → alerts**: 1:N. Narx ≥10% tushganda, `target_price`ga yetganda yoki
  soxta chegirma aniqlanganda yoziladi. `ON DELETE CASCADE`.

## Statuslar (`discount_status`)

| Status | Ma'nosi |
| :--- | :--- |
| `INSUFFICIENT_DATA` | 30 kunlik oynada 3 tadan kam o'lchov |
| `REAL_DISCOUNT` | `D_real ≥ 10%` (mediana asosida) |
| `FAKE_DISCOUNT` | Chegirma da'vo qilingan, ammo narx mediana darajasida yoki pre-sale spike |
| `PRICE_INCREASED` | Narx medianadan 5%+ yuqori |
| `NORMAL_PRICE` | Qolgan holatlar |
