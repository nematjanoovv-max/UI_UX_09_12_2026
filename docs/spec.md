# Texnik Spetsifikatsiya: Mahsulot narxi tarixini va chegirmani kuzatish (7-loyiha)

> **Agent uchun ko‘rsatma:** Ushbu hujjat yagona haqiqat manbai (Single Source of Truth) hisoblanadi. Barcha fayl yo‘llari, API shartnomalari, matematik formulalar va xavfsizlik cheklovlariga qat’iy amal qiling.

---

## 1. Loyiha maqsadi va muammo
Onlayn savdo platformalarida «aksiya» sifatida ko‘rsatilayotgan narxlar ko‘pincha avval sun’iy oshirilib, so‘ngra tushirilgan bo‘lishi mumkin (*pre-sale price spike*). Ushbu tizim ruxsat etilgan do‘kon sahifalari yoki ochiq API manbalaridan mahsulot narxlarini muntazam yig‘ib boradi, vaqt bo‘yicha tarixini saqlaydi, valyutani normallashtiradi, eng past narxni aniqlaydi va matematik/statistik mezonlar asosida chegirma haqiqiy yoki soxta ekanini tahlil qiladi.

---

## 2. Qonuniy ma’lumot yig‘ish, Xavfsizlik (SSRF) va Zaxira strategiyasi
Ruxsatsiz scraping va yopiq tizimlarga kirish qat’iyan taqiqlanadi.
1. **Allowlist & Qat’iy SSRF himoyasi (`backend/app/core/security.py`):**
   * Faqat `ALLOWED_DOMAINS` ro‘yxatidagi domenlar qabul qilinadi.
   * URL’dagi host DNS orqali IP’ga yechiladi; `ipaddress` moduli orqali `is_private`, `is_loopback`, `is_link_local`, `is_reserved` IP manzillarga so‘rov yuborish qat’iyan bloklanadi.
   * Har bir so‘rovdan oldin `urllib.robotparser` orqali `robots.txt` tekshiriladi.
2. **Yengil Parser (Render 512 MB RAM cheklovi):**
   * **Playwright / Selenium / Chromium ISHLATILMAYDI** (bepul serverda OOM xatosini keltirib chiqaradi).
   * Faqat yengil `httpx.AsyncClient` + `BeautifulSoup4 (lxml)` yoki ochiq JSON API ishlatiladi.
   * Har bir domenga so‘rovlar orasida $2\text{--}5$ soniya pauza va `User-Agent: PriceTrackerEduBot/1.0` sarlavhasi qo‘yiladi.
3. **Zaxira manba (Fallback / Demo Mode):**
   * Tashqi sayt 403/429 qaytarsa yoki internet uzilsa, tizim `backend/app/services/mock_store.py` hamda `data/processed/seed_prices.csv` (60–90 kunlik tarixiy dataset) orqali uzluksiz ishlayveradi.

---

## 3. Valyuta normallashtirish
* Har bir mahsulot asl valyutasida (`currency`: `UZS`, `USD`, `EUR`) va yagona bazaviy valyutada (`price_uzs`) saqlanadi.
* `backend/app/services/currency.py`: CBU (Markaziy Bank) ochiq JSON API’sidan kursni oladi (24 soatlik kesh bilan); API ishlamasa `.env` dagi zaxira kurslardan (`FALLBACK_USD_UZS=12850`) foydalanadi.
* Barcha chegirma va statistika hisob-kitoblari `price_uzs` (yoki bir xil valyuta) asosida bajariladi.

---

## 4. Chegirma haqiqiyligi va ML Anomaliya algoritmi (Core Logic)
Har bir mahsulot uchun oxirgi 30 kunlik narxlar to‘plami $P_{30} = \{p_1, p_2, \dots, p_n\}$ olinadi.

### 4.1. Cold-Start (Tarix yetishmasligi) himoyasi
* Agar narx nuqtalari soni $n < 3$ bo‘lsa, chegirma tahlili qilinmaydi va holat **`INSUFFICIENT_DATA`** («Kuzatuv boshlandi — tahlil uchun kamida 3 ta o‘lchov kerak») deb belgilanadi.

### 4.2. Matematik formulalar ($n \ge 3$ bo‘lganda)
* **Joriy narx:** $P_{\text{curr}}$
* **Saytda chizilgan eski narx:** $P_{\text{orig}}$ (ixtiyoriy)
* **30 kunlik mediana:** $P_{\text{med}} = \text{median}(P_{30})$
* **Tarixiy eng past narx:** $P_{\text{min}} = \min(P_{\text{all}})$
* **Haqiqiy chegirma foizi:**
$$D_{\text{real}} = \frac{P_{\text{med}} - P_{\text{curr}}}{P_{\text{med}}} \times 100\%$$

**Tasniflash qoidalari:**
1. **`FAKE_DISCOUNT` (Soxta chegirma):** Saytda chegirma ko‘rsatilgan ($P_{\text{orig}} > P_{\text{curr}}$), ammo $P_{\text{curr}} \ge P_{\text{med}} \times 0.98$, **yoki** oxirgi 7 kun ichida narx avval $\ge 15\%$ ga sun’iy oshirilib, so‘ngra yana eski darajaga tushirilgan (*pre-sale spike*).
2. **`REAL_DISCOUNT` (Haqiqiy chegirma):** $D_{\text{real}} \ge 10\%$. Agar $P_{\text{curr}} \le P_{\text{min}}$ bo‘lsa, qo‘shimcha `is_all_time_low = true` belgisi beriladi.
3. **`PRICE_INCREASED` (Narx oshgan):** $P_{\text{curr}} > P_{\text{med}} \times 1.05$.
4. **`NORMAL_PRICE` (Odatiy narx):** Qolgan barcha holatlar ($-5\% < D_{\text{real}} < 10\%$).

### 4.3. Statistik Anomaliya Detektori (`ml/anomaly_detector.py`)
* `ml/` papkasida **IQR (Interquartile Range)** va **Z-score** ($z = \frac{P_{\text{curr}} - \mu}{\sigma}$) asosida narx anomaliyalarini (keskin sakrash yoki qulash) aniqlovchi mustaqil Python moduli yoziladi va `analytics.py` dan chaqiriladi.
* $|z| \ge 2.0$ bo‘lgan nuqtalar grafikda anomaliya nuqtasi sifatida belgilanadi.

### 4.4. Bildirishnomalar (In-App + Ixtiyoriy Telegram Bot)
* Avvalgi o‘lchovga nisbatan $\Delta P = \frac{P_{\text{curr}} - P_{\text{prev}}}{P_{\text{prev}}} \times 100\% \le -10\%$ **yoki** $P_{\text{curr}} \le \text{target\_price}$ bo‘lsa:
  1. `alerts` jadvaliga yoziladi.
  2. Agar `.env` da `TELEGRAM_BOT_TOKEN` va `TELEGRAM_CHAT_ID` berilgan bo‘lsa, `httpx` orqali Telegram Bot’ga qisqa xabar yuboriladi (xato bo‘lsa logga yoziladi, asosiy jarayonni to‘xtatmaydi).

---

## 5. Backend Arxitekturasi (Python 3.12+ / FastAPI Async)
* **Framework:** FastAPI (`async/await`, `lifespan`), Pydantic v2 (`pydantic-settings`).
* **ORM & DB:** SQLAlchemy 2.0 Async + Alembic.
  * Lokal dev: **SQLite (`aiosqlite`)**.
  * Production: **Neon** yoki **Supabase PostgreSQL (`asyncpg`)** (Render’ning 30 kunlik bepul bazasi o‘rniga doimiy bepul PostgreSQL). `postgres://` URL avtomatik `postgresql+asyncpg://` ga o‘giriladi.
* **Avtomatik yangilash (Render uyqu muammosi yechimi):**
  * Render Free 15 daqiqada uxlab qolgani sababli, asosiy scheduler sifatida **GitHub Actions Cron** (`.github/workflows/cron-scrape.yml`) ishlatiladi. U har 6 soatda `POST /api/v1/cron/refresh-all` endpointiga `X-Cron-Secret` header bilan so‘rov yuboradi.
* **Logging & Xavfsizlik:** `Loguru` (`X-Request-ID`, `X-Process-Time`), `SlowAPI` rate-limiting, `Tenacity` (retry), qat’iy `CORS_ORIGINS`.
* **Standart xato formati:**
```json
{
  "error": {
    "code": "DOMAIN_NOT_ALLOWED",
    "message": "Ushbu domen ruxsat etilgan ro‘yxatda yo‘q.",
    "request_id": "req_9f8a7b6c"
  }
}
```

---

## 6. Frontend Arxitekturasi (React 19 + TypeScript + Vite 6)
* **Stek:** React 19, TypeScript 5 (strict), Vite 6, Tailwind CSS v4, **shadcn/ui** (Radix UI), **Lucide React**, **TanStack Query v5**, **Recharts**, **React Hook Form + Zod**, **Framer Motion**, **Sonner**.
* **UX detallari:**
  * Dark/Light rejim, narxlar uchun `tabular-nums`, valyuta formatlash (`12 450 000 so‘m`).
  * Semantik ranglar: `REAL_DISCOUNT` (Emerald), `FAKE_DISCOUNT` (Rose), `ALL_TIME_LOW` (Violet), `PRICE_INCREASED` (Orange), `NORMAL_PRICE` / `INSUFFICIENT_DATA` (Slate).
  * Render cold-start (20–40 soniya) paytida foydalanuvchiga «Server uyg‘onmoqda, iltimos kuting...» banneri va TanStack Query `retry: 3`.
  * Ekranlar: Sticky Navbar (`Ctrl+K`, Alert Drawer, Theme Toggle), Dashboard (4 KPI Card, Filter/Sort, Grid/Table, 7 kunlik Sparkline), Product Detail (Verdict Banner, Recharts grafik `7K/30K/90K/Barchasi` + anomaliya nuqtalari + `target_price` reference line, inline `target_price` tahrirlash), Skeleton/Empty («Namuna yuklash» tugmasi bilan)/Error holatlar.

---

## 7. Ma’lumotlar bazasi sxemasi (`database/schema.sql`)
```sql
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
```

---

## 8. API Shartnomasi (`/api/v1`)
| Metod | Endpoint | Vazifasi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Tizim va DB holatini tekshirish (Render Health Check) |
| `GET` | `/api/v1/products` | Ro‘yxat (`?search=&status=&sort=&limit=&offset=`) |
| `POST` | `/api/v1/products` | Yangi mahsulot qo‘shish (SSRF + Allowlist tekshiruvi bilan) |
| `GET` | `/api/v1/products/{id}` | Tafsilot, narx tarixi (`?days=30`), anomaliyalar va Verdict |
| `PATCH` | `/api/v1/products/{id}` | `target_price` yoki `is_active` ni yangilash |
| `POST` | `/api/v1/products/{id}/refresh` | Narxni darhol qayta tekshirish |
| `DELETE` | `/api/v1/products/{id}` | Mahsulotni o‘chirish |
| `POST` | `/api/v1/products/seed` | 60–90 kunlik demo datasetni bazaga yuklash |
| `POST` | `/api/v1/cron/refresh-all` | GitHub Actions Cron uchun (`X-Cron-Secret` talab qilinadi) |
| `GET` | `/api/v1/alerts` | Bildirishnomalar (`?unread_only=true`) |
| `PATCH` | `/api/v1/alerts/{id}/read` | O‘qilgan deb belgilash |
| `PATCH` | `/api/v1/alerts/read-all` | Barchasini o‘qilgan deb belgilash |

---

## 9. Deployment va Majburiy papka tuzilmasi
* **GitHub Actions:** `.github/workflows/ci.yml` (Ruff + Pytest + Vite build) va `.github/workflows/cron-scrape.yml` (har 6 soatda narxlarni yangilash).
* **Vercel (Frontend):** Root `frontend/`, `frontend/vercel.json` (SPA rewrites), `VITE_API_URL`.
* **Render (Backend):** Root `backend/`, `render.yaml`, `DATABASE_URL` (Neon/Supabase PostgreSQL), `CRON_SECRET`, `CORS_ORIGINS`, `ALLOWED_DOMAINS`, `TELEGRAM_BOT_TOKEN` (ixtiyoriy).

```text
price-tracker/
├── .github/workflows/
│   ├── ci.yml
│   └── cron-scrape.yml
├── frontend/                 # React 19 + TS + Vite 6 + Tailwind v4 + shadcn/ui
│   ├── vercel.json
│   └── src/
├── backend/                  # FastAPI Async + SQLAlchemy 2.0 + Alembic
│   ├── app/
│   ├── alembic/
│   ├── pyproject.toml
│   └── requirements.txt
├── data/
│   ├── raw/
│   └── processed/seed_prices.csv   # 60–90 kunlik realistik demo dataset
├── ml/
│   ├── anomaly_detector.py         # Z-score & IQR anomaliya detektori
│   └── notebooks/price_analysis.ipynb
├── database/
│   ├── schema.sql
│   └── er_diagram.md
├── tests/                    # Kamida 7 ta pytest-asyncio testi
├── docs/                     # spec.md, plan.md, screenshotlar
├── render.yaml
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```