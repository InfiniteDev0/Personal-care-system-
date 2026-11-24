# Dewlane — Personal Care eCommerce System

## Who I am and how to work with me
- I'm **Abdimalik Mohammed**, a software engineering student at Aptech (Sem-4). Faculty: **Kenneth Mathiu** (k.mathiu@edulink.ac.ke). Use this exact name on the report and all project docs.
- eProject: **"Personal Care eCommerce System"** (spec title: *E-Commerce Intelligent Analytics & Personalization Suite*). Start **9 Nov 2026**, due **13 Dec 2026, 11:59 PM**.
- I am learning as we build. Explain like I'm a kid: short sentences, an analogy for every new idea, then the command or code.
- Before each step: say in 1–2 lines what it does and why. After each phase: a short recap of what I learned.
- Ask before anything destructive (deleting folders, force-pushing, rewriting git history, dropping databases).
- Use **pnpm**, never npm or yarn. Machine: Windows, PowerShell, VS Code.

## The reference project (READ-ONLY)
`C:\Users\USER\OneDrive\Documents\School studies\Projects\CapstoneProject` (**LuxuryShop**) is a finished project on the same spec. **Never edit it.** Copy its *structure and ideas*: phases, REST API design, security, DB schemas approach, data generator, ML models, docs. Its main differences: it renders pages with Thymeleaf; **we render pages with Next.js**.
- ⚠️ **Our UI must not look like LuxuryShop.** Improvise a fresh Dewlane design (see `docs/brand.md`).

## What we are building
**Dewlane**, an invented personal care store. Departments: Skincare, Haircare, Body & Bath, Fragrance, Men's Grooming. Tagline "Care, made personal."

### The restaurant analogy
| Restaurant | Project |
|---|---|
| Dining room + manager's office | `apps/web`: **Next.js** shop (`/`) and admin (`/admin`) → http://localhost:3001 |
| Kitchen | `apps/api`: **Java Spring Boot** REST API (JWT) → http://localhost:8082 |
| Receipt book | **MySQL** `dewlane`: users, orders, cart, transactions |
| Product album | **MongoDB** `dewlane`: products, reviews, clickstream |
| Smart waiter | `ml/`: **Python FastAPI** recommendations + churn → http://127.0.0.1:8002 |

The browser talks to Next.js; Next.js talks to Java (server side, with the user's JWT); Java talks to Python (`X-API-Key`) and the databases.

## School requirements
- **Java 17+ Spring Boot**, clean MVC. Python with scikit-learn, pandas, numpy; FastAPI with `/predict-churn` and `/get-recommendations`; models saved as `.pkl`.
- MySQL for users, credentials, orders, transactions. MongoDB for products, reviews, clickstream.
- Password hashing (BCrypt), JWT, RBAC (CUSTOMER vs ADMIN).
- **Customer:** register/login, profile (demographics, tenure, devices, preferred categories), browse by category/price/tags, product detail (specs, stock, ratings), "Recommended For You" carousel, similar items, cart, simulated checkout, order history.
- **Admin:** dashboard (sales, active users, churn rate, top categories), customer churn risk High/Medium/Low, filter at-risk + send retention discount, inventory management, model metrics (Accuracy, Precision, Recall, ROC-AUC; Precision@K / RMSE).
- **Deliverables:** source + compiled code, SQL dump + MongoDB schemas, report (ER, use case, sequence diagrams, algorithm rationale, test cases, **User Guide**, **Developer's Guide**), live demo.

## Repo structure
```
PersonalCareSystem/
├── apps/web/   Next.js 16 (App Router, TypeScript, Tailwind 4) → :3001
├── apps/api/   Spring Boot 4.1, Java 17, package com.dewlane.api → :8082
├── ml/         Python 3.14 FastAPI + scikit-learn → :8002
├── database/   MySQL scripts, MongoDB schemas + seeds
└── docs/       brand.md, diagrams, report material
```

## The phases
| # | Phase | Restaurant version |
|---|---|---|
| 1 | The building | Monorepo, three servers say hello |
| 2 | The storage | MySQL + MongoDB: tables, collections, seed catalogue |
| 3 | The kitchen | Spring Boot: auth (BCrypt + JWT), products, cart, orders, admin endpoints |
| 4 | The dining room | Next.js shop + admin pages wired to the API |
| 5 | Practice guests | Generate fake customers, orders, clicks |
| 6 | The smart waiter | Python churn model + recommender, FastAPI |
| 7 | Waiter meets kitchen | Java calls Python; recs in shop, churn + metrics in admin |
| 8 | Opening night | Demo test, DB export, report, user + developer guides, submit |

## Current status
- [x] Phase 1 — The building (done 2026-11-19)
- [x] Phase 2 — The storage (done 2026-11-20)
- [x] Phase 3 — The kitchen (done 2026-11-20)
- [x] Phase 4 — The dining room (done 2026-11-21)
- [x] Phase 5 — Practice guests (done 2026-11-22)
- [x] Phase 6 — The smart waiter (done 2026-11-22)
- [x] Phase 7 — Waiter meets kitchen (done 2026-11-23)
- [ ] Phase 8 — Opening night ← **in progress** (export, docs, rehearsal and report done 2026-11-24; left: final data run, submission package)

## Build notes
- **Ports:** web 3001, API 8082, ML 8002 (LuxuryShop uses 8080/8000; port 3000 is taken on this machine).
- **Run:** `pnpm install`, `pnpm ml:setup` once; then `pnpm dev` (all three). `pnpm dev:web|dev:api|dev:ml` alone. Tests: `pnpm test:api`, `pnpm ml:test`.
- **Next.js 16** has breaking changes: read `apps/web/node_modules/next/dist/docs/` before writing Next code. `cacheComponents` is **off** (every page is per-user and live, so the classic dynamic model is simpler).
- **Spring Boot 4.1:** MongoDB properties are `spring.mongodb.*`; MockMvc is in `org.springframework.boot.webmvc.test.autoconfigure`.
- Secrets live in the root `.env` (git-ignored); Spring imports it via `spring.config.import`.
- Databases share the machine's MySQL 9.3 (`MySQL93`, `mysql.exe` at `C:\Program Files\MySQL\MySQL Server 9.3\bin`) and MongoDB 8 (`mongosh` at `%LOCALAPPDATA%\Programs\mongosh\mongosh.exe`) with LuxuryShop, but use **their own** databases `dewlane` and user `dewlane_app`. Never touch the `luxuryshop` databases.
- Money: MySQL `DECIMAL(10,2)`, Mongo `Decimal128`, Java `BigDecimal`. Currency **KES**; payments MPESA | CARD | CASH_ON_DELIVERY.
- **Databases (Phase 2):** see `database/README.md` and `docs/diagrams/er-diagram.md`. `pnpm db:setup` (once, root password, done 2026-11-20), `pnpm db:reset` (12 MySQL tables + 3 demo users), `pnpm db:mongo` (validators, indexes, 5 departments, 26 products, 7 reviews, 12 clicks). Both scripts wipe and refill; the Mongo ones refuse any DB name other than `dewlane`.
  - Users: 1 admin, 2 Wanjiru (combination skin, curly), 3 Aisha (dry, coily), `@dewlane.local`, BCrypt `$2a$10$`; plain passwords in `database/README.md`. The seed has no orders; they come from `pnpm data:generate`.
  - Users carry a personal care profile: `skin_type`, `hair_type`, `concerns` JSON, `preferred_categories` JSON.
  - Products: fixed `_id` `6760d1000000000000000` + code (1xx skincare, 2xx haircare, 3xx body-bath, 4xx fragrance, 5xx mens-grooming). Variants are **sizes**, each with its own `price` + `stock`; `basePrice` = lowest variant price (keep in sync). SKU `DW-<DEPT>-<code>-<size><UNIT>`, e.g. `DW-SKN-103-30ML`. Fields: skinTypes, hairTypes, concerns, keyIngredients, flags, howToUse, attributes, tagline.
  - Bag and order lines are per SKU (no separate size column); `order_items` snapshots name, category, `variant_label`, price.
  - Order numbers `DW-2026-000001`; offer codes `CARE-XXXXXXXX`.

- **The kitchen (Phase 3):** every endpoint and design decision is in `apps/api/README.md`; Swagger at http://localhost:8082/swagger-ui.html.
  - **One stateless JWT door** (`security/SecurityConfig`): guests may browse `/api/store/**`, register/login, `POST /api/events`; `/api/admin/**` = ADMIN; the rest needs a login. No sessions/CSRF on the API. Principal = `AuthUser(id, email, role)` via `@AuthenticationPrincipal`.
  - **Next.js must:** keep the JWT in an http-only cookie and call the API **server side** with `Authorization: Bearer`; forward `User-Agent`, a stable `X-Device-Id` cookie (login/register) and `X-Session-Id` (bag/wishlist/checkout clicks); log VIEW/SEARCH/RECOMMENDATION_* via `POST /api/events`.
  - Errors are always `{ error, message, status }` (`GlobalExceptionHandler`). Don't put `@Validated` on controllers.
  - Pricing (`service/Pricing`): per-size price − product discount; free delivery from KES 3,000, else KES 250.
  - Checkout = Mongo atomic stock `$inc` per SKU → MySQL `OrderWriter` `@Transactional` → release stock if MySQL fails. Admin cancel/refund returns stock after commit. COD payment stays PENDING until DELIVERED. M-Pesa stores only a masked phone.
  - Visible products = LIVE + SOLD_OUT; buyable = LIVE. New admin products start DRAFT. `/similar` = AI first, topped up by the same-type rule.
  - Tests (`pnpm test:api`, 8 tests) use the real local DBs and clean up by tag `test-mockmvc`. After manual API checks, remove any test devices/orders/clicks and restore stock.
  - For my own manual checks, run the jar from `apps/api` (`java -jar target/api-0.0.1-SNAPSHOT.jar`) and stop it with `taskkill /PID <pid> /T /F`.
- **The dining room (Phase 4):** `apps/web` = shop under `src/app/(shop)/`, admin under `src/app/admin/` (`login` + `(panel)/` guarded by `requireAdmin`).
  - **Only the server talks to Java:** `lib/api.ts` (`api()`/`tryApi()`, `as: "shop" | "admin" | "guest"`, `server-only`). `API_URL` defaults to `http://127.0.0.1:8082`.
  - **Two separate logins:** http-only cookies `dw_token` (shop) and `dw_admin` (admin); `adminLogin` rejects non-admins. `src/proxy.ts` (Next 16's middleware) redirects guests from `/account`, `/bag`, `/checkout`, `/orders`, `/wishlist`, `/admin*`, and sets `dw_device` (1 year) + `dw_sid` (30 min), forwarded as `X-Device-Id` / `X-Session-Id`.
  - **Buttons = Server Actions** in `lib/actions/{auth,shop,admin}.ts` (`useActionState`, `useOptimistic` heart, `refresh()`), toasts via `sonner`. Filters are URL-driven (`next/form` GET).
  - **Look:** tokens + `@utility` classes in `app/globals.css` (ivory/sage/clay, Fraunces + Manrope); `docs/brand.md`. Product pictures are SVG bottles/jars/tubes from `components/shop/ProductArt` (shape by sub-category, tint by department). Header = two rows on desktop (search · wordmark · icons, then department strip). Charts follow the dataviz skill (bar colour `#3f8a5c`, "Show as table").
  - Cancelling a paid order marks the payment REFUNDED; cancelling an unpaid COD order marks it FAILED.
  - **Checking it end to end:** build (`pnpm build:web`, `pnpm build:api`), start the jar + `pnpm start --port 3001` in `apps/web`, drive headless Edge over CDP (login → add to bag → M-Pesa checkout → admin cancel), then put the data back with `pnpm data:generate` (it wipes + regenerates and resets `AUTO_INCREMENT`); delete any test devices/web clicks of the demo users by hand.
  - Product page reviews: 6 newest + a `<details>` "Show all N reviews", with a star breakdown.
- **Practice guests (Phase 5):** `ml/data_generation/`, explained in `ml/README.md`. `pnpm data:generate` (wipe + a year of history, ~1.5 min) / `pnpm data:wipe`.
  - 500 customers ids 1001+ with `@example.*` emails (wipe needs BOTH), shared password `GEN_CUSTOMER_PASSWORD`; ~3,500 orders, ~65k clicks (`sessionId` `gen-…`), ~700 reviews; refuses any DB not named `dewlane`.
  - Secret personas (segment devoted/enthusiast/deal_seeker/casual, fader + comeback, focus departments) only in `ml/data/generated/personas.csv` (git-ignored). Profile skin/hair/concerns drive `fit()`; bottles run out and loyal customers restock.
  - Churn cut-off = today − 60 days; 25% faders stop before it, 1 in 5 of them come back. Follows the Java money/payment rules; stock is not reduced.
  - Same seed + same `--today` = same data. Re-run it before the demo so the history ends "today".
- **The smart waiter (Phase 6):** `ml/src` + `ml/api`, explained in `ml/README.md`; numbers and reasons in `docs/algorithm-rationale.md`, churn definition in `docs/churn-definition.md`.
  - `pnpm ml:train` (both models, ~35 s) -> `ml/models/*.pkl` (git-ignored) + `metrics.json` (committed) + MySQL `model_metrics` rows. Re-run after `pnpm data:generate`, then restart `pnpm dev:ml` or `POST /refresh`.
  - Churn: 19 features as of cut-off (today − 60 days); Logistic Regression C=0.05 beats the recency rule and Random Forest; HIGH ≥ 0.65, MEDIUM ≥ 0.35; reasons = what-if vs the median customer. Number of orders / total spent / visit trend were dropped (they made the reasons confusing).
  - Recommender: hybrid of collaborative + content + **profile** (skin/hair/concerns/departments) + popularity, blend picked on a practice window and stored INSIDE the model (`Recommender.blend`); never owned, hidden or sold out.
  - FastAPI on 8002, `X-API-Key` = `ML_API_KEY`; errors `{error, message, status}`; starts even without models (`/health` explains, endpoints 503). Startup ~16 s (scores everyone); recs ~0.15 s (one MySQL connection per request).
  - Notebooks `ml/notebooks/01-04`, rebuilt by `build_notebooks.py`; chart colours sage `#3f8a5c` + plum `#8a4fb0` (validated pair).

- **Waiter meets kitchen (Phase 7):** every endpoint in `apps/api/README.md` ("Admin · AI"); `ml/MlClient` is the ONLY Java class that calls Python.
  - `MlClient` returns `Optional` (1 s connect / 2 s answer for shop pages, 90 s for admin jobs, 30 s break after a failure). Fallbacks: best sellers (`personal: false`), same-type similar items. Settings `app.ml.*` in `application.properties`.
  - Churn: `ChurnService` runs `/refresh` + `/predict-churn` and saves a snapshot in `churn_predictions` (shared `predicted_at`, readable `top_factors`); every 6 h (hourly check, first 40 s after start) or **Rescore now** (`POST /api/admin/churn/run`). Admin pages read MySQL only.
  - Offers: `RetentionService`, `CARE-XXXXXXXX`, 5–50 %, 1–60 days, one waiting code per customer; checkout redeems; hourly expiry job.
  - Dashboard churn rate = real: of customers who bought before 60 days ago, share with no order since (≈ 40 %).
  - Web: home "Recommended for you" carousel (`?ref=rec&pos=N` → RECOMMENDATION_CLICK; RECOMMENDATION_VIEW on render), `?ref=similar` on "You may also like", offer banner + code prefilled at checkout. Admin: `/admin/churn` (tick + send codes), `/admin/models` (Model Health), risk on the customer list/page, churn card on the dashboard. Chart colours in `lib/chart-colors.ts` (sage + plum, validated).
  - Java tests use `TestSettings` (AI pointed at a closed port, scheduled scoring off): 14 pass. Python: 50.
  - Python `/model-metrics` returns the full `metrics.json` sections + `test`; timestamps end in `Z` (UTC).
  - After manual checks: delete test `retention_offers`, non-`gen-` devices/clicks of the test customer, then Rescore.

- **Opening night (Phase 8):**
  - `pnpm db:export` / `pnpm db:restore` = `database/export/` (mysqldump + Mongo Extended JSON + live validators). Restore is also the clean-up after manual testing: it puts the exact exported data back. Re-export after `pnpm data:generate`.
  - Docs: `docs/user-guide.md`, `docs/developer-guide.md`, `docs/test-cases.md` (15 Java, 50 Python, 40 end-to-end TC-01..TC-40 with results), `docs/diagrams/{use-case,architecture,sequence-diagrams,er-diagram}.md`, `docs/screenshots/` (from the rehearsal).
  - Report: `pnpm docs:diagrams` (Mermaid -> `docs/diagrams/img`, Edge via puppeteer-core; ER diagrams also get a key-only `-overview` picture) and `pnpm docs:report` (`docs/report/build-report.mjs` turns the Markdown docs + report-only chapters into a Word file; `finish.ps1` makes Word fill the contents and export the PDF). Word must work on a temp copy in its own process (`word-steps.ps1`): through COM it hangs on OneDrive files and on stale `~$` lock files. Package script paths use forward slashes (`` in package.json is a JSON escape).
  - The rehearsal (headless Edge over CDP, compiled build) found and fixed: devices missing on the account page; review form offered twice (reviews now carry `mine`).
  - Cover page has fill-in lines for enrolment number, batch and centre (the student fills them in).

## Rules
- Never commit `.env`, secrets, `node_modules`, `.next`, `target/`, `.venv`, `uploads/`, `*.pkl`.
- Small commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`.
- Skip anything not needed for the spec or demo (real payments, emails, mobile app).
