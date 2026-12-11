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
| **Narx laboratoriyasi** | 0–100 Deal Score (izohli omillar), narx rentgeni eventlari, targetga yetish ehtimoli (7/30/60 kun, empirik), narx tergovchisi xulosasi |
| **System Pulse** | Live faoliyat terminali: skanerlash tarixi, alertlar, anomaliyalar; keyingi cron vaqti |
| **Ulashiladigan hisobot** | `/products/{id}/report` — QR kodli PNG kartochka, yuklab olish va Web Share |
| **Avtonom yangilash** | GitHub Actions cron har 6 soatda `POST /api/v1/cron/refresh-all` (`X-Cron-Secret`); har skan `scan_runs` jadvalida saqlanadi |
| **UI/UX** | Dark/Light, Ctrl+K command palette, Alert Drawer, Insight Hero, Deal Score badge, Target Snayper slayderi, bo'lib to'lash kalkulyatori, Recharts grafik, skeleton/empty/error, cold-start banner, `tabular-nums` |
| **Bitta servis** | Build qilingan SPA'ni FastAPI o'zi beradi (`backend/static` yoki `frontend/dist`) — CORS va ikki deploy muammosi yo'q |
| **Auto-seed** | `SEED_DEMO_DATA=true` bo'lsa bo'sh baza startda 6 mahsulot × 407 o'lchov bilan to'ldiriladi |

## Papka tuzilmasi

```text
price-tracker/
├── .github/workflows/       # ci.yml (ruff+pytest+vite build), cron-scrape.yml
├── backend/                 # FastAPI Async + SQLAlchemy 2.0 + Alembic
│   ├── app/
│   │   ├── api/v1/endpoints/   # health, products, alerts, cron, system
│   │   ├── core/               # config, database, security, logging, exceptions, rate_limit
│   │   ├── models/             # Product, PriceHistory, Alert, ScanRun
│   │   ├── schemas/            # Pydantic v2
│   │   └── services/           # currency, scraper, mock_store, analytics, insights, alert_service, seed, tracker, serializers
│   ├── alembic/versions/0001_initial.py
│   ├── pyproject.toml          # Ruff + Pytest sozlamalari
│   └── requirements.txt
├── frontend/                # React 19 + TS 5 + Vite 6 + Tailwind v4 + shadcn uslubi
│   ├── src/components/         # ui/, layout/, dashboard/, product/
│   ├── src/pages/              # Dashboard, ProductDetail, ShareReport
│   └── vercel.json             # alohida frontend deploy uchun (ixtiyoriy)
├── data/processed/seed_prices.csv   # 6 mahsulot × 60–90 kun = 407 o'lchov
├── ml/anomaly_detector.py           # Z-score & IQR (stdlib only)
├── ml/notebooks/price_analysis.ipynb
├── database/schema.sql + er_diagram.md
├── tests/                           # 15 ta pytest-asyncio testi
├── docs/spec.md + plan.md
├── api/index.py                     # Vercel serverless entrypoint (FastAPI)
├── requirements.txt                 # Vercel runtime bog'liqliklari
├── vercel.json                      # Vite static + /api → api/index.py
├── render.yaml, docker-compose.yml, .env.example
└── README.md
```

## Tez boshlash

### 1) Bitta servis (tavsiya)

```bash
cd frontend && npm install && npm run build   # SPA dist tayyorlaydi
cd ../backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
SEED_DEMO_DATA=true uvicorn app.main:app --reload --port 8000
```

- UI + API: <http://127.0.0.1:8000> (SPA `/`, API `/api/v1/*`)
- Swagger: <http://127.0.0.1:8000/docs>
- Health: <http://127.0.0.1:8000/api/v1/health>
- `frontend/dist` mavjud bo'lmasa `/` JSON ma'lumot qaytaradi; demo seed uchun
  `SEED_DEMO_DATA=true` yoki `curl -X POST http://127.0.0.1:8000/api/v1/products/seed`.

### 2) Alohida dev rejim (frontend hot-reload)

```bash
cd backend && uvicorn app.main:app --reload --port 8000
cd frontend && npm install && VITE_API_URL=http://127.0.0.1:8000 npm run dev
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
| `SEED_DEMO_DATA` | `false` | `true` bo'lsa bo'sh baza demo dataset bilan avto-to'ldiriladi |
| `REQUEST_TIMEOUT` | `12` | httpx timeout (s) |
| `VITE_API_URL` | bo'sh | Faqat alohida frontend deploy uchun API bazaviy URL |

## API shartnomasi (`/api/v1`)

| Metod | Endpoint | Vazifasi |
| :--- | :--- | :--- |
| `GET` | `/health` | Tizim + DB holati |
| `GET` | `/products` | `?search=&status=&sort=&limit=&offset=` |
| `POST` | `/products` | Yangi mahsulot (SSRF + allowlist tekshiruvi) |
| `GET` | `/products/{id}` | Tafsilot + `?days=7..365` tarix + verdict + insights |
| `GET` | `/products/{id}/insights` | Deal Score, rentgen, tergovchi, `?target=` ehtimoli |
| `PATCH` | `/products/{id}` | `target_price` / `is_active` |
| `POST` | `/products/{id}/refresh` | Darhol qayta o'lchash + alert |
| `DELETE` | `/products/{id}` | O'chirish |
| `POST` | `/products/seed` | 60–90 kunlik demo dataset |
| `POST` | `/cron/refresh-all` | Cron (X-Cron-Secret) — `scan_runs` yozuvi bilan |
| `POST` | `/cron/telegram-test` | Telegram env diagnostikasi (X-Cron-Secret) |
| `GET` | `/system/status` | Mahsulotlar, alertlar, 24s anomaliyalar, oxirgi/keyingi skan |
| `GET` | `/system/activity` | `?limit=1..50` — skan, alert, anomaliya va yangi mahsulotlar feed'i |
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
- **Deal Score** — 50 ball bazadan boshlanadi; mediana farqi, status, pre-sale spike,
  all-time-low va namuna ishonchi qo'shiladi/ayiriladi (0–100, izohli omillar bilan).
- **Target ehtimoli** — kunlik yopilish narxlari bo'yicha 7/30/60 kunlik tarixiy
  oynalarda targetga yetish chastotasi; natija kafolat emas, empirik baho.

## Deployment

### Vercel — bitta loyihada UI + API (tavsiya)

Repo ildizidagi `vercel.json`: `frontend/` Vite sifatida build bo'lib CDN'dan beriladi,
`/api/*` so'rovlari esa `api/index.py` (FastAPI) serverless funksiyasiga rewrite
qilinadi. Funksiya bundle'iga `backend/`, `data/`, `ml/` avtomatik kiradi;
`excludeFiles` frontend va dev papkalarni chiqarib tashlaydi (225 MB limit).

1. Vercel → **Add New Project** → repo → **Root Directory: repo ildizi**.
2. Env o'zgaruvchilari: `SEED_DEMO_DATA=true`, `CRON_SECRET=<random>`,
   `DATABASE_URL=sqlite+aiosqlite:////tmp/price_tracker.db` (yoki Neon PostgreSQL).
3. Deploy. UI: `https://<project>.vercel.app`, API: `.../api/v1/health`.
4. CLI bilan: `vercel link && vercel --prod`.

> Serverless `/tmp` SQLite har instansda alohida va deployda tozalanadi — doimiy
> ma'lumot uchun `DATABASE_URL` ga Neon/Supabase PostgreSQL bering. Demo maqsadida
> har cold start'da `SEED_DEMO_DATA` dataset qayta yuklanadi.
> Production URL — loyiha yaratilganda berilgan generatsiya qilingan domen; uni
> Vercel → Settings → Domains orqali o'zgartirish mumkin (preview alias domenlari
> Deployment Protection bilan yopilgan bo'lishi mumkin).

### Render — Docker (muqobil, doimiy server)

1. Neon yoki Supabase'da bepul PostgreSQL yarating (ixtiyoriy; SQLite ham ishlaydi).
2. Render → **New** → **Blueprint** → repo — `render.yaml` konteynerni avtomatik sozlaydi
   (`dockerfilePath: ./backend/Dockerfile`, `dockerContext: .`).
3. Env: `DATABASE_URL` (postgres yoki bo'sh), `CRON_SECRET`, `CORS_ORIGINS`,
   `SEED_DEMO_DATA=true`.
4. UI va API bitta domenda: `https://<service>.onrender.com`.

> Demo store (`demo.pricetracker.uz`) tarmoqqa chiqmaydi; qolgan domenlar uchun
> `robots.txt` va allowlist talablari amal qiladi.

### GitHub Actions

- `.github/workflows/ci.yml` — Ruff + Pytest + `npm run build`.
- `.github/workflows/cron-scrape.yml` — har 6 soatda yangilash. Repo secrets:
  `API_BASE_URL` (deploy qilingan URL) va `CRON_SECRET`.

### Docker (lokal)

```bash
docker compose up --build
# UI + API: http://127.0.0.1:8000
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

## Testlar (15 ta)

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
| `test_cron_endpoint_secret_protection` + `test_telegram_test_endpoint_secret_protection` + `test_seed_dataset_statuses` | cron/telegram secret, seed verdictlar |
| `test_seeded_insights_are_explainable` | Deal Score omillari, fake-discount tergovi, eventlar |
| `test_custom_target_and_insufficient_data` | custom target, 3 o'lchamli target, kam ma'lumot |
| `test_scan_runs_and_system_feed` | `scan_runs` yozuvi, `/system/status`, activity feed |

## Cheklovlar

- Scraping faqat allowlistdagi ochiq sahifalar uchun; yopiq API'lar va login talab qiladigan
  sahifalar qo'llab-quvvatlanmaydi.
- Render Free 15 daqiqada uxlaydi — shuning uchun GitHub Actions cron asosiy scheduler.
- Vercel serverless'da `/tmp` SQLite instansga bog'liq va deployda tozalanadi — demo
  uchun yetarli, doimiy ma'lumot uchun PostgreSQL (`DATABASE_URL`) bering.
- Demo va testlar mock narxlardan foydalanadi (deterministik, tarmoqsiz).
- Anomaliya detektori statistik (Z-score/IQR); murakkab ML modeli emas — bu ataylab
  yengil va izohlanadigan tanlov.

## Hujjatlar

- [`docs/spec.md`](docs/spec.md) — texnik spetsifikatsiya (Single Source of Truth)
- [`docs/plan.md`](docs/plan.md) — 7 bosqichli amalga oshirish rejasi
- [`database/er_diagram.md`](database/er_diagram.md) — Mermaid ER diagram
- [`ml/notebooks/price_analysis.ipynb`](ml/notebooks/price_analysis.ipynb) — tahlil notebooki
