# PriceTracker — mahsulot narxi tarixi va chegirma haqiqiyligi monitori

> **7-loyiha / Agent Ready** — onlayn do'konlardagi «aksiya» narxlari haqiqiy yoki sun'iymi?
> Tizim narxlarni muntazam yig'adi, valyutani normallashtiradi, 30 kunlik mediana va ML
> anomaliya detektori asosida chegirmani baholaydi.

![stack](https://img.shields.io/badge/backend-FastAPI%20Async-009688)
![stack](https://img.shields.io/badge/frontend-React%2019%20%2B%20Vite%206-61dafb)
![stack](https://img.shields.io/badge/ML-Z--score%20%2B%20IQR-8b5cf6)
![license](https://img.shields.io/badge/license-MIT-slate)

---

## Asosiy imkoniyatlar

| Modul | Tavsif |
| :--- | :--- |
| **SSRF himoyasi** | Allowlist + DNS → IP tekshiruvi (`is_private`, `is_loopback`, `is_link_local`, `is_reserved`) + `robots.txt` |
| **Yengil parser** | `httpx.AsyncClient` + `BeautifulSoup(lxml)`. Playwright/Selenium **yo'q** (512 MB RAM cheklovi) |
| **Fallback rejim** | 403/429/offline holatlarda `mock_store.py` + `seed_prices.csv` bilan uzluksiz ishlaydi |
| **Valyuta** | CBU ochiq API + 24 soatlik kesh + `FALLBACK_USD_UZS` zaxira kursi |
| **Chegirma tahlili** | `INSUFFICIENT_DATA`, `REAL_DISCOUNT`, `FAKE_DISCOUNT` (pre-sale spike), `PRICE_INCREASED`, `NORMAL_PRICE` |
| **ML anomaliya** | `ml/anomaly_detector.py`: Z-score (`|z| ≥ 2.0`) + IQR fence, grafikda qizil nuqtalar |
| **Bildirishnomalar** | In-app `alerts` + ixtiyoriy Telegram Bot; narx −10% yoki `target_price`ga yetganda |
| **Avtonom yangilash** | GitHub Actions cron har 6 soatda `POST /api/v1/cron/refresh-all` (`X-Cron-Secret`) |
| **UI/UX** | Dark/Light, Ctrl+K command palette, Alert Drawer, KPI, grid/table, Recharts grafik, skeleton/empty/error, cold-start banner, `tabular-nums` |

## Papka tuzilmasi

```text
price-tracker/
├── .github/workflows/       # ci.yml (ruff+pytest+vite build), cron-scrape.yml
├── backend/                 # FastAPI Async + SQLAlchemy 2.0 + Alembic
│   ├── app/
│   │   ├── api/v1/endpoints/   # health, products, alerts, cron
│   │   ├── core/               # config, database, security, logging, exceptions, rate_limit
│   │   ├── models/             # Product, PriceHistory, Alert
│   │   ├── schemas/            # Pydantic v2
│   │   └── services/           # currency, scraper, mock_store, analytics, alert_service, seed, tracker, serializers
│   ├── alembic/versions/0001_initial.py
│   ├── pyproject.toml          # Ruff + Pytest sozlamalari
│   └── requirements.txt
├── frontend/                # React 19 + TS 5 + Vite 6 + Tailwind v4 + shadcn uslubi
│   ├── src/components/         # ui/, layout/, dashboard/, product/
│   ├── src/pages/              # Dashboard, ProductDetail
│   └── vercel.json
├── data/processed/seed_prices.csv   # 6 mahsulot × 60–90 kun = 407 o'lchov
├── ml/anomaly_detector.py           # Z-score & IQR (stdlib only)
├── ml/notebooks/price_analysis.ipynb
├── database/schema.sql + er_diagram.md
├── tests/                           # 9 ta pytest-asyncio testi
├── docs/spec.md + plan.md
├── render.yaml, docker-compose.yml, .env.example
└── README.md
```

## Tez boshlash

### 1) Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

cp ../.env.example ../.env          # ixtiyoriy: qiymatlarni o'zgartiring
uvicorn app.main:app --reload --port 8000
```

- Swagger: <http://127.0.0.1:8000/docs>
- Health: <http://127.0.0.1:8000/api/v1/health>
- Birinchi ishga tushishda SQLite jadval va demo seed **avtomatik yaratilmaydi** —
  demo ma'lumot uchun UI'dagi «Namuna» tugmasini yoki quyidagi buyruqni ishlating:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/products/seed
```

### 2) Frontend

```bash
cd frontend
npm install
VITE_API_URL=http://127.0.0.1:8000 npm run dev
```

<http://127.0.0.1:5173> — dashboard. `VITE_API_URL` berilmasa, Vite proxy `/api` ni
`http://127.0.0.1:8000` ga yo'naltiradi.

### 3) Testlar va lint

```bash
# repo ildizidan
pytest -q

cd backend
ruff check .
```

`pytest.ini` rootda: `asyncio_mode=auto`, `pythonpath=backend .`

## Environment o'zgaruvchilari

| O'zgaruvchi | Default | Izoh |
| :--- | :--- | :--- |
| `DATABASE_URL` | `sqlite+aiosqlite:///./price_tracker.db` | Prod: Neon/Supabase PostgreSQL (`postgres://` auto → `postgresql+asyncpg://`) |
| `ALLOWED_DOMAINS` | `uzum.uz,olx.uz,texnomart.uz,demo.pricetracker.uz` | Vergul bilan; subdomenlar ham qabul qilinadi |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Vergul bilan |
| `CRON_SECRET` | `change-me-in-production` | `X-Cron-Secret` sarlavhasi uchun |
| `FALLBACK_USD_UZS` / `FALLBACK_EUR_UZS` | `12850` / `13900` | CBU API ishlamasa |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | bo'sh | Ixtiyoriy Telegram xabarnoma |
| `REQUEST_TIMEOUT` | `12` | httpx timeout (s) |
| `VITE_API_URL` | bo'sh | Frontend API bazaviy URL |

## API shartnomasi (`/api/v1`)

| Metod | Endpoint | Vazifasi |
| :--- | :--- | :--- |
| `GET` | `/health` | Tizim + DB holati |
| `GET` | `/products` | `?search=&status=&sort=&limit=&offset=` |
| `POST` | `/products` | Yangi mahsulot (SSRF + allowlist tekshiruvi) |
| `GET` | `/products/{id}` | Tafsilot + `?days=7..365` tarix + verdict |
| `PATCH` | `/products/{id}` | `target_price` / `is_active` |
| `POST` | `/products/{id}/refresh` | Darhol qayta o'lchash + alert |
| `DELETE` | `/products/{id}` | O'chirish |
| `POST` | `/products/seed` | 60–90 kunlik demo dataset |
| `POST` | `/cron/refresh-all` | Cron (X-Cron-Secret talab qilinadi) |
| `GET` | `/alerts` | `?unread_only=true` |
| `PATCH` | `/alerts/{id}/read` | O'qilgan |
| `PATCH` | `/alerts/read-all` | Barchasi o'qilgan |

Xatolar standart konvertda:

```json
{
  "error": {
    "code": "DOMAIN_NOT_ALLOWED",
    "message": "Ushbu domen ruxsat etilgan ro'yxatda yo'q.",
    "request_id": "req_9f8a7b6c"
  }
}
```

## Tahlil mantiqi (qisqacha)

- `P_med` — oxirgi 30 kunlik narxlarning medianasi (`price_uzs`).
- `D_real = (P_med − P_curr) / P_med × 100`.
- **FAKE_DISCOUNT** — sayt eski narxni ko'rsatgan, ammo `P_curr ≥ P_med × 0.98`
  yoki oxirgi 7 kunda narx ≥15% sun'iy oshirilib qaytarilgan (*pre-sale spike*).
- **REAL_DISCOUNT** — `D_real ≥ 10%`; `P_curr ≤ P_min` bo'lsa `is_all_time_low=true`.
- **PRICE_INCREASED** — `P_curr > P_med × 1.05`; qolganlari **NORMAL_PRICE**.
- `n < 3` → **INSUFFICIENT_DATA** («Kuzatuv boshlandi — kamida 3 ta o'lchov kerak»).
- Anomaliya: `|z| ≥ 2.0` **yoki** Tukey IQR fence tashqarisi.

## Deployment

### Render (backend)

1. Neon yoki Supabase'da bepul PostgreSQL yarating, connection string oling.
2. Render → **New Web Service** → repo, **Root Directory: `backend`**.
3. Build: `pip install -r requirements.txt` · Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. Env: `DATABASE_URL` (postgres), `CRON_SECRET`, `CORS_ORIGINS`, `ALLOWED_DOMAINS`,
   ixtiyoriy `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID`.
5. `render.yaml` orqali avtomatik ham sozlash mumkin.

> Demo store (`demo.pricetracker.uz`) tarmoqqa chiqmaydi; qolgan domenlar uchun
> `robots.txt` va allowlist talablari amal qiladi.

### Vercel (frontend)

- Root Directory: `frontend`
- Env: `VITE_API_URL=https://<render-app>.onrender.com`
- Render `CORS_ORIGINS` ga Vercel domenini qo'shishni unutmang.

### GitHub Actions

- `.github/workflows/ci.yml` — Ruff + Pytest + `npm run build`.
- `.github/workflows/cron-scrape.yml` — har 6 soatda yangilash. Repo secrets:
  `API_BASE_URL` (masalan `https://price-tracker-api.onrender.com`) va `CRON_SECRET`.

### Docker (lokal)

```bash
docker compose up --build
# API: http://127.0.0.1:8000  ·  Web: http://127.0.0.1:5173
```

### Termux / Android eslatmasi

`/storage/emulated/0` FUSE mount `noexec` va Android linker `.so` fayllarni u yerdan
yuklashga ruxsat bermaydi. Shu sabab frontend'ni to'g'ridan-to'g'ri storage'dagi papkada
build qilib bo'lmaydi. Yechim — vaqtincha nusxa:

```bash
cp -r frontend "$HOME/pt-build" && cd "$HOME/pt-build"
npm install --no-bin-links && npm run build
cp -r dist /storage/emulated/0/Agent/UI_UX_09_12_2026/price-tracker/frontend/
```

Backend Python'da C-extension'lar Termux prefix'ida bo'lishi shart (`pip install -r backend/requirements.txt`),
venv storage'da ishlamaydi (`lib64` symlink taqiqlangan).

## Testlar (11 ta)

| Test | Tekshiruv |
| :--- | :--- |
| `test_health_endpoint` | health + request-id headerlar |
| `test_add_product_and_insufficient_data` | yangi mahsulot → `INSUFFICIENT_DATA`, dublikat 409 |
| `test_reject_unallowed_domain_and_ssrf_private_ip` | allowlist + private IP blok |
| `test_currency_normalization_to_uzs` | USD → UZS (fallback kurs) |
| `test_real_discount_and_all_time_low` | real chegirma + all-time-low flag |
| `test_fake_discount_presale_spike` | pre-sale spike → `FAKE_DISCOUNT` |
| `test_ml_anomaly_detection` | Z-score/IQR anomaliya |
| `test_ml_anomaly_detection_and_alert_generation` | narx tushishi + target alert |
| `test_cron_endpoint_secret_protection` + `test_seed_dataset_statuses` | cron secret, seed verdictlar |

## Cheklovlar

- Scraping faqat allowlistdagi ochiq sahifalar uchun; yopiq API'lar va login talab qiladigan
  sahifalar qo'llab-quvvatlanmaydi.
- Render Free 15 daqiqada uxlaydi — shuning uchun GitHub Actions cron asosiy scheduler.
- Demo va testlar mock narxlardan foydalanadi (deterministik, tarmoqsiz).
- Anomaliya detektori statistik (Z-score/IQR); murakkab ML modeli emas — bu ataylab
  yengil va izohlanadigan tanlov.

## Hujjatlar

- [`docs/spec.md`](docs/spec.md) — texnik spetsifikatsiya (Single Source of Truth)
- [`docs/plan.md`](docs/plan.md) — 7 bosqichli amalga oshirish rejasi
- [`database/er_diagram.md`](database/er_diagram.md) — Mermaid ER diagram
- [`ml/notebooks/price_analysis.ipynb`](ml/notebooks/price_analysis.ipynb) — tahlil notebooki
