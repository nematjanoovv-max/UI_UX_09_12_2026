# Amalga Oshirish Rejasi (Agent Execution Plan): 7-loyiha

> **Agent uchun qoida:** Har bir bosqichni ketma-ket bajaring. Har bir bosqich yakunida kod sintaksisi va testlar ishlashini tekshiring. `spec.md` dagi barcha cheklovlarga (Playwright ishlatmaslik, SSRF himoyasi, `INSUFFICIENT_DATA` holati) qat’iy amal qiling.

---

## 1-bosqich: Repozitoriy, CI/CD va Deployment konfiguratsiyasi
* [ ] `spec.md` 9-bo‘limdagi barcha papkalarni yaratish (`frontend/`, `backend/`, `data/`, `ml/`, `database/`, `tests/`, `docs/`, `.github/workflows/`).
* [ ] `.gitignore`, `.env.example` (barcha o‘zgaruvchilar: `DATABASE_URL`, `ALLOWED_DOMAINS`, `CORS_ORIGINS`, `CRON_SECRET`, `FALLBACK_USD_UZS`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` bilan), `render.yaml`, `frontend/vercel.json` va `docker-compose.yml` yaratish.
* [ ] `.github/workflows/ci.yml` (Ruff + Pytest + Vite build) va `.github/workflows/cron-scrape.yml` (har 6 soatda `/api/v1/cron/refresh-all` ga `X-Cron-Secret` bilan so‘rov) yozish.

## 2-bosqich: Ma’lumotlar bazasi va Async Backend poydevori (20 ball)
* [ ] `database/schema.sql` va `database/er_diagram.md` (Mermaid) yaratish.
* [ ] `backend/requirements.txt` va `backend/pyproject.toml` (Ruff + Pytest sozlamalari) tayyorlash.
* [ ] `backend/app/core/`:
  * `config.py`: Pydantic v2 Settings.
  * `database.py`: SQLAlchemy 2.0 AsyncEngine (`aiosqlite` / `asyncpg` avtomatik konvertatsiyasi).
  * `security.py`: Allowlist + DNS/IP SSRF himoyasi (`is_private`, `is_loopback`, `is_reserved`) + `X-Cron-Secret` tekshiruvi.
  * `logging.py` (Loguru + `X-Request-ID`) va `exceptions.py` (standart JSON xato formati).
* [ ] `backend/app/models/` (`Product`, `PriceHistory`, `Alert`), Alembic migratsiya va `backend/app/schemas/` (Pydantic v2) yaratish.

## 3-bosqich: Valyuta, Yengil Parser va 60–90 kunlik Seed Dataset
* [ ] `backend/app/services/currency.py`: CBU API + 24 soatlik kesh + fallback kurslar orqali `price_uzs` hisoblash.
* [ ] `backend/app/services/scraper.py`: `httpx.AsyncClient` + `BeautifulSoup4 (lxml)` + `robots.txt` + `tenacity` retry + `asyncio.Semaphore`.
* [ ] `data/processed/seed_prices.csv` va `backend/app/services/mock_store.py`: 6 ta mahsulot uchun 60–90 kunlik tarix (`REAL_DISCOUNT`, `FAKE_DISCOUNT` pre-sale spike bilan, `ALL_TIME_LOW`, `PRICE_INCREASED`, `NORMAL_PRICE`, `INSUFFICIENT_DATA`).

## 4-bosqich: Chegirma tahlili, ML Anomaliya va Bildirishnomalar (25 ball)
* [ ] `ml/anomaly_detector.py`: IQR va Z-score ($|z| \ge 2.0$) orqali anomaliya nuqtalarini aniqlovchi modul.
* [ ] `ml/notebooks/price_analysis.ipynb`: `seed_prices.csv` asosida qisqa tahlil notebooki.
* [ ] `backend/app/services/analytics.py`: `INSUFFICIENT_DATA` ($n < 3$), `median_30d`, `min_price`, $D_{\text{real}}$, *pre-sale spike* va ML anomaliya integratsiyasi.
* [ ] `backend/app/services/alert_service.py`: In-app `alerts` jadvaliga yozish + ixtiyoriy Telegram Bot xabarnomasi.
* [ ] `backend/app/api/v1/endpoints/`: barcha REST endpointlarni (`health`, `products`, `alerts`, `cron`, `seed`) ulash va `SlowAPI` qo‘shish.

## 5-bosqich: Zamonaviy UI/UX — Frontend (15 ball)
* [ ] Vite 6 + React 19 + TypeScript 5 + Tailwind CSS v4 + shadcn/ui + Lucide + TanStack Query v5 + Recharts + React Hook Form + Zod + Framer Motion + Sonner o‘rnatish.
* [ ] `src/lib/api.ts`: `VITE_API_URL`, xatolarni tutish va Render cold-start (`retry: 3`, «Server uyg‘onmoqda...» holati).
* [ ] Komponentlar: Sticky Navbar (`Ctrl+K`, Alert Drawer, Dark/Light Toggle), Dashboard (4 KPI Card, Filter/Sort, Grid/Table, 7 kunlik Sparkline), Product Detail (Verdict Banner, Recharts grafik `7K/30K/90K/Barchasi` + anomaliya nuqtalari + `target_price` chizig‘i, inline tahrirlash), Add Product Modal.
* [ ] Polish: Skeleton loaderlar, Empty state («Namuna yuklash»), Error state, `tabular-nums`, responsivlik va a11y.

## 6-bosqich: Funksional testlar va Xavfsizlik tekshiruvi (15 ball)
* [ ] `tests/` papkasida `pytest-asyncio` yordamida kamida **7 ta funksional test** yozish:
  1. `test_add_product_and_insufficient_data`
  2. `test_reject_unallowed_domain_and_ssrf_private_ip`
  3. `test_currency_normalization_to_uzs`
  4. `test_real_discount_and_all_time_low`
  5. `test_fake_discount_presale_spike`
  6. `test_ml_anomaly_detection_and_alert_generation`
  7. `test_cron_endpoint_secret_protection`
* [ ] `ruff check` va `pytest` barcha testlardan o‘tishini, `npm run build` xatosiz yig‘ilishini tekshirish.

## 7-bosqich: Jonli Deployment (GitHub + Neon/Supabase + Render + Vercel) va Hujjatlar (15 ball)
* [ ] GitHub’ga push qilish va CI workflow yashil ekanini tasdiqlash.
* [ ] Neon/Supabase’da PostgreSQL yaratish, Render’da FastAPI’ni ishga tushirish va `/api/v1/health` ni tekshirish.
* [ ] Vercel’da `frontend/` ni deploy qilish, `VITE_API_URL` va Render `CORS_ORIGINS` ni bog‘lash.
* [ ] `README.md` ni to‘liq yozish (jonli havolalar, o‘rnatish, API ro‘yxati, test natijalari, screenshotlar, cheklovlar).