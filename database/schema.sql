-- PriceTracker — PostgreSQL / SQLite mos keladigan asosiy sxema.
-- SQLAlchemy modellari (backend/app/models) ushbu sxemaning yagona manbasidir;
-- bu fayl hujjat va qo'lda tekshirish uchun xizmat qiladi.

CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    url VARCHAR(1024) NOT NULL UNIQUE,
    store_name VARCHAR(100) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'UZS',
    current_price NUMERIC(14, 2) NOT NULL,
    price_uzs NUMERIC(14, 2) NOT NULL,
    original_price NUMERIC(14, 2),
    target_price NUMERIC(14, 2),
    discount_status VARCHAR(30) NOT NULL DEFAULT 'INSUFFICIENT_DATA',
    is_all_time_low BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE price_history (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    price NUMERIC(14, 2) NOT NULL,
    price_uzs NUMERIC(14, 2) NOT NULL,
    original_price NUMERIC(14, 2),
    is_anomaly BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_price_history_product_date ON price_history(product_id, recorded_at);

CREATE TABLE alerts (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    alert_type VARCHAR(30) NOT NULL, -- 'PRICE_DROP', 'TARGET_REACHED', 'FAKE_DISCOUNT'
    old_price NUMERIC(14, 2) NOT NULL,
    new_price NUMERIC(14, 2) NOT NULL,
    change_percent NUMERIC(6, 2) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
