# Dewlane Developer's Guide

For a developer who has to install, understand, test or extend Dewlane. It describes every module and
where its code lives. How to *use* the shop and admin is in the [User Guide](user-guide.md).

| Read next | For |
|---|---|
| [`docs/diagrams/architecture.md`](diagrams/architecture.md) | the three tiers and who talks to whom |
| [`docs/diagrams/er-diagram.md`](diagrams/er-diagram.md) | every MySQL table and MongoDB collection |
| [`docs/diagrams/sequence-diagrams.md`](diagrams/sequence-diagrams.md) | login, recommendations, checkout, churn, model health step by step |
| [`apps/api/README.md`](../apps/api/README.md) | every REST endpoint |
| [`ml/README.md`](../ml/README.md) | the data generator, models and AI endpoints |
| [`database/README.md`](../database/README.md) | database scripts and demo logins |
| [`docs/algorithm-rationale.md`](algorithm-rationale.md) | why these models, with the numbers |

---

## 1. The system in one picture

```
Browser ──► Next.js :3001 ──(JWT, server side)──► Spring Boot :8082 ──(signed)──► FastAPI :8002
  (pages, forms)   apps/web                        apps/api   │   │                    ml/
                                                              ▼   ▼                     │ reads
                                                          MySQL  MongoDB ◄──────────────┘
```

| Part | Folder | Stack | Job (restaurant analogy) |
|---|---|---|---|
| Web | `apps/web` | Next.js 16.4 (App Router), React 19.3, TypeScript 5, Tailwind CSS 4.3 | the dining room and the manager's office: every page the browser sees |
| API | `apps/api` | Java 17, Spring Boot 4.1.2, Spring Security, Spring Data JPA + MongoDB, jjwt, springdoc | the kitchen: rules, money, stock, accounts |
| AI | `ml` | Python 3.14, pandas, numpy, scikit-learn, FastAPI, uvicorn | the smart waiter: churn risk and recommendations |
| Data | `database` | MySQL 9.3 (8+ works), MongoDB 8 (7+ works) | the receipt book (MySQL) and the product album (MongoDB) |

**Why the split?** MySQL holds what needs strict rules and transactions (accounts, orders, payments).
MongoDB holds what varies in shape or grows fast (products with different attributes, reviews, clicks).
The browser only ever talks to Next.js; only Java holds the database passwords and the AI key.

---

## 2. Repository layout

```
PersonalCareSystem/
├── package.json              every command (pnpm scripts), see section 3.4
├── .env.example              copy to .env (git-ignored): ports, DB logins, JWT secret, AI key
├── apps/
│   ├── web/                  Next.js: src/app (pages), src/components, src/lib
│   └── api/                  Spring Boot: src/main/java/com/dewlane/api, src/test
├── ml/
│   ├── data_generation/      Phase 5: 500 practice customers and a year of history
│   ├── src/                  Phase 6: features, models, training, evaluation
│   ├── api/                  Phase 6: the FastAPI service
│   ├── notebooks/            01 explore · 02 features · 03 churn · 04 recommender
│   ├── tests/                pytest
│   └── models/               *.pkl (git-ignored, rebuilt by pnpm ml:train) + metrics.json
├── database/
│   ├── mysql/                schema.sql, seed.sql, setup/reset/migrate scripts
│   ├── mongodb/              schemas/*.json validators, init.js, seed.js
│   └── export/               SQL dump + MongoDB export with the practice data
└── docs/                     guides, diagrams, algorithm rationale, test cases, brand
```

---

## 3. Setting up a development machine (Windows)

### 3.1 Install
| Tool | Version | Check |
|---|---|---|
| JDK | 17 or newer | `java -version` |
| Node.js + pnpm | Node 22, pnpm 11 (`npm i -g pnpm` once, then only pnpm) | `pnpm -v` |
| Python | 3.14 (the `py` launcher) | `py -3.14 --version` |
| MySQL Server | 8+ | service running |
| MongoDB Community + mongosh | 7+ | `mongosh --eval "db.version()"` |

Maven is **not** needed: `apps/api/mvnw.cmd` downloads it.

### 3.2 Configure
```powershell
Copy-Item .env.example .env
```
Fill in `MYSQL_PASSWORD` (choose one for the app user), `JWT_SECRET` (the file shows how to generate one),
`GEN_CUSTOMER_PASSWORD` and `ML_API_KEY`. Spring imports this same file (`spring.config.import`), and so do
the Python scripts (`python-dotenv`). Never commit `.env`.

| Variable | Used by | Meaning |
|---|---|---|
| `API_PORT` | Java | 8082 |
| `CORS_ALLOWED_ORIGINS` | Java | `http://localhost:3001` |
| `MYSQL_HOST/PORT/DATABASE/USER/PASSWORD` | Java, Python | `dewlane` database, `dewlane_app` user |
| `MONGODB_URI`, `MONGODB_DATABASE` | Java, Python | `mongodb://localhost:27017`, `dewlane` |
| `JWT_SECRET`, `JWT_EXPIRATION_MINUTES` | Java | signing key (Base64, ≥ 32 bytes), 1440 = 24 h |
| `GEN_CUSTOMER_PASSWORD` | Python generator | the practice customers' shared password |
| `ML_API_URL`, `ML_API_KEY` | Java, Python | `http://127.0.0.1:8002`; the shared secret that signs every call (`X-Dewlane-Auth`) |
| `API_URL` (optional, web) | Next.js | where Java runs; default `http://127.0.0.1:8082` |

### 3.3 Build the databases and the models
```powershell
pnpm install          # web + dev tools
pnpm ml:setup         # Python virtual environment ml\.venv (once)
pnpm db:setup         # creates database dewlane + user dewlane_app (asks for the MySQL ROOT password, once)

# EITHER load the ready-made export (fastest, the exact data in the report):
pnpm db:restore
# OR build from scratch:
pnpm db:reset         # 11 MySQL tables + 3 demo users
pnpm db:mongo         # MongoDB validators, indexes, 26 products, reviews
pnpm data:generate    # 500 customers, ~3,500 orders, ~65,000 clicks (about 1.5 min)

pnpm ml:train         # trains both models (~35 s): ml/models/*.pkl + metrics.json + MySQL model_metrics
```

### 3.4 Run
```powershell
pnpm dev              # web :3001, api :8082, ml :8002 together (coloured logs)
```
| Command | What it does |
|---|---|
| `pnpm dev:web` / `dev:api` / `dev:ml` | start one part |
| `pnpm build:web` / `build:api` | production build / `target/api-0.0.1-SNAPSHOT.jar` |
| `pnpm test:api` / `ml:test` | Java tests (15) / Python tests (50) |
| `pnpm db:export` / `db:restore` | write / load `database/export` |
| `pnpm data:generate` / `data:wipe` | regenerate / remove the practice data |
| `pnpm ml:train` | retrain after new data, then restart `dev:ml` (or `POST /refresh`) |
| `pnpm ml:notebook` | open the lesson notebooks in Jupyter Lab |
| `pnpm docs:diagrams` | redraw the Mermaid diagrams as PNGs (`docs/diagrams/img`, uses Edge) |
| `pnpm docs:report` | rebuild the eProject report from the docs: `docs/report/*.docx` + `.pdf` (needs Microsoft Word) |

Useful addresses: shop http://localhost:3001 · admin http://localhost:3001/admin · Swagger
http://localhost:8082/swagger-ui.html · API health http://localhost:8082/api/health · AI docs
http://127.0.0.1:8002/docs.

---

## 4. Module: the Java API (`apps/api`)

Package `com.dewlane.api`, a clean **MVC** layering. A request goes *controller → service → repository*
and comes back as a DTO.

| Package | Classes | Responsibility |
|---|---|---|
| `controller` | `AuthController`, `StoreController`, `UserController`, `CartController`, `WishlistController`, `OrderController`, `EventController`, `RecommendationController`, `HealthController` | REST endpoints for guests and customers. Thin: validate (`@Valid`), call one service, return a DTO |
| `controller/admin` | `AdminDashboardController`, `AdminProductController`, `AdminOrderController`, `AdminCustomerController`, `AdminChurnController` | `/api/admin/**`, ADMIN role only |
| `service` | `AuthService`, `CatalogService`, `CartService`, `CheckoutService`, `OrderWriter`, `StockService`, `Pricing`, `OrderService`, `ProfileService`, `WishlistService`, `ReviewService`, `ClickstreamService`, `DeviceService`, `RecommendationService`, `UserAgentParser`, `Ids` | business rules |
| `service/admin` | `DashboardService`, `AdminProductService`, `ProductPhotoService`, `AdminOrderService`, `AdminCustomerService`, `ChurnService`, `RetentionService`, `ModelHealthService` | admin rules, product photos, AI jobs |
| `repository/jpa` | `UserRepository`, `OrderRepository`, `ChurnPredictionRepository`, `RetentionOfferRepository`, … (9) | MySQL via Spring Data JPA (derived queries + JPQL) |
| `repository/mongo` | `ProductRepository`, `CategoryRepository`, `ReviewRepository`, `ClickstreamRepository` | MongoDB via Spring Data MongoDB |
| `model/entity` | `User`, `Order`, `OrderItem`, `Payment`, `CartItem`, `WishlistItem`, `UserDevice`, `ChurnPrediction`, `RetentionOffer` + enums | MySQL rows (`ddl-auto=validate`: the SQL script owns the tables) |
| `model/document` | `Product` (with `Variant` sizes), `Category`, `Review`, `ClickstreamEvent`, `EventType` | MongoDB documents |
| `dto/**` | Java records | request / response shapes; never expose an entity or a password hash |
| `security` | `SecurityConfig`, `JwtAuthFilter`, `JwtService`, `AuthUser` | BCrypt, JWT, access rules |
| `exception` | `ApiException`, `ApiError`, `GlobalExceptionHandler` | one error shape `{ error, message, status }` |
| `config` | `JwtProperties`, `MlProperties`, `MlConfig`, `OpenApiConfig` | settings, scheduler, Swagger |
| `ml` | `MlClient`, `MlDto` | the **only** code that calls Python |

### 4.1 Security
- `SecurityConfig`: stateless (no HTTP session, so no CSRF), CORS for the web origin. Rules: `/api/store/**`,
  `/api/auth/register|login`, `POST /api/events`, `/api/health`, Swagger = open; `/api/admin/**` = `ADMIN`;
  everything else = logged in.
- `JwtAuthFilter` reads `Authorization: Bearer …`, checks it with `JwtService` (HMAC, `JWT_SECRET`) and puts
  an `AuthUser(id, email, role)` in the security context. Controllers receive it with
  `@AuthenticationPrincipal AuthUser me`, so a customer can only ever touch their own bag and orders.
- Passwords: `BCryptPasswordEncoder` (`$2a$10$…`). Sign-up rules are on `RegisterRequest`.

### 4.2 Important rules in the services
- **Prices** (`Pricing`): size price − product discount; delivery KES 250, free from KES 3,000; money is
  `BigDecimal` everywhere (MySQL `DECIMAL(10,2)`, Mongo `Decimal128`).
- **Checkout across two databases** (`CheckoutService`, sequence diagram SD3): price the bag → check the
  retention code → `StockService.reserve` takes stock with an atomic conditional `$inc` per size →
  `OrderWriter.place` writes order, lines, payment, code redemption and empties the bag in **one
  `@Transactional`** → if MySQL fails, `StockService.release` gives the stock back.
- **Payments are simulated:** M-Pesa keeps a masked phone and a fake receipt; cards keep the last 4 digits;
  cash on delivery stays PENDING until DELIVERED. Cancel → REFUNDED (paid) or FAILED (unpaid COD), stock returned after commit.
- **Product visibility:** LIVE and SOLD_OUT are visible; only LIVE is buyable; admin-created products start DRAFT.
- **Clickstream** (`ClickstreamService`): the web logs VIEW / SEARCH / RECOMMENDATION_VIEW / RECOMMENDATION_CLICK
  through `POST /api/events`; services log ADD_TO_CART, REMOVE_FROM_CART, WISHLIST, PURCHASE. Logging never
  fails the user's action.

### 4.3 Talking to the AI (`ml/MlClient`)
- Every method returns `Optional`: empty means "no answer", never an exception to the caller.
- Shop calls: 1 s to connect, 2 s to answer; after a failure the client rests 30 s (shop pages then skip the
  AI). Admin jobs wait up to 90 s and ignore the rest period. Settings: `app.ml.*` in `application.properties`.
- Fallbacks: `RecommendationService` → best sellers (`personal: false`); `CatalogService.similar` → AI first,
  topped up with the same sub-category / department.
- `ChurnService`: `@Scheduled` hourly check (first after 40 s); if the latest run is older than 6 h, or the
  admin presses Rescore, it calls `/refresh` then `/predict-churn` and saves one snapshot in
  `churn_predictions` (readable reasons in `top_factors`; runs older than 30 days are deleted).
- `RetentionService`: `CARE-` + 8 characters (SecureRandom, no look-alike letters), 5–50 %, 1–60 days, one
  waiting code per customer; hourly job expires old codes.

### 4.4 Adding an endpoint (example)
1. Create a request/response `record` in `dto/…` with Jakarta validation annotations.
2. Put the rule in a `@Service` method; throw `ApiException.badRequest/notFound/conflict(...)` for problems.
3. Add a method on a controller (`@GetMapping`…), take `@AuthenticationPrincipal AuthUser me` if it is personal.
   Admin endpoints go under `controller/admin` (the `/api/admin` prefix makes them ADMIN-only).
4. Add a MockMvc test in `src/test` and run `pnpm test:api`. Swagger shows the endpoint automatically.

---

## 5. Module: the web app (`apps/web`)

Next.js 16 App Router. **Every page is rendered on the server** with the user's data (no client-side API
calls), and `cacheComponents` is off because every page is personal and live. Next 16 renamed middleware to
**`src/proxy.ts`**. Before changing Next code, read `apps/web/node_modules/next/dist/docs/`.

| Folder / file | Responsibility |
|---|---|
| `src/app/(shop)/…` | shop routes: `/`, `/shop`, `/shop/[category]`, `/search`, `/products/[slug]`, `/bag`, `/checkout`, `/wishlist`, `/account`, `/orders/[id]`, `/login`, `/register` |
| `src/app/admin/login` | admin login |
| `src/app/admin/(panel)/…` | admin routes behind `requireAdmin()`: dashboard, products (list/new/edit), inventory, orders, customers, churn, models |
| `src/lib/api.ts` | `api()` / `tryApi()`: the only way to call Java. `server-only`, adds `Authorization: Bearer`, `User-Agent`, `X-Device-Id`, `X-Session-Id`; turns errors into `ApiError` |
| `src/lib/session.ts` | `getUser()`, `requireUser()`, `requireAdmin()` |
| `src/lib/actions/{auth,shop,admin}.ts` | **Server Actions** for every button/form (login, add to bag, checkout, send codes…); they call `api()` then `refresh()` / `redirect()` |
| `src/proxy.ts` | redirects guests from private pages; sets `dw_device` (1 year) and `dw_sid` (30 min) cookies |
| `src/lib/types.ts` | TypeScript types matching the Java DTOs |
| `src/lib/format.ts`, `shop-data.ts`, `chart-colors.ts` | KES/date formatting, labels, filters, validated chart colours |
| `src/components/shop/*` | header, footer, catalogue filters, product card, `ProductArt` (SVG bottles/jars/tubes), bag and checkout forms, offer banner |
| `src/components/admin/*` | admin nav, product form, controls, charts (`SalesColumns`, `CategoryBars`, `MeterBars`), AI controls (rescore, churn table, send codes) |
| `src/app/globals.css` | design tokens and utility classes (ivory/sage/clay, Fraunces + Manrope), see `docs/brand.md` |

**Two logins in one browser:** cookies `dw_token` (shop) and `dw_admin` (admin), both **http-only**, so
JavaScript in the page cannot steal them. `api(path, { as: "admin" })` picks the cookie.

**Patterns to copy:** forms use `useActionState` with a Server Action and show `sonner` toasts; the wishlist
heart uses `useOptimistic`; filters are plain GET forms (`next/form`), so the URL is the state.

**Adding a page:** create `src/app/(shop)/my-page/page.tsx` as an `async` server component, fetch with
`await api<MyType>("/my-endpoint")`, add the type to `lib/types.ts`. For a button, add a Server Action in
`lib/actions/*` and call it from a small `"use client"` component.

---

## 6. Module: the AI service (`ml`)

### 6.1 Practice data (`ml/data_generation`)
`generate.py` (entry) → `people.py` (500 customers: names, cities, care profiles) → `personas.py` (hidden
segments: devoted, enthusiast, deal seeker, casual; faders who stop) → `simulate.py` (a year of visits, clicks,
bags, orders, refills, reviews) → `writer.py` (bulk insert, same money/payment rules as Java). `config.py` holds
the seed and sizes; `db.py` refuses any database not named `dewlane`. Same seed + same `--today` = same data.

### 6.2 Models (`ml/src`)
| File | Responsibility |
|---|---|
| `data_loader.py` | MySQL + MongoDB → pandas DataFrames; live lookups for one customer |
| `features.py` | 19 churn features "as of" a cut-off date (today − 60 days) + labels; the **leakage guard** |
| `train_churn.py` | baseline rule vs Logistic Regression (C = 0.05) vs Random Forest; 5-fold CV; HIGH/MEDIUM/LOW; what-if reasons |
| `recommender.py` | `Recommender`: popularity, item–item collaborative, TF-IDF content, care profile, hybrid blend + shop rules |
| `train_recommender.py` | blend chosen on a practice window, then a time-based exam, then save |
| `evaluate.py` | accuracy, precision, recall, F1, ROC-AUC, precision@k, recall@k, hit rate |
| `train.py` | `pnpm ml:train`: both models → `models/*.pkl`, `models/metrics.json`, MySQL `model_metrics` |

### 6.3 FastAPI (`ml/api`)
`main.py` (endpoints), `schemas.py` (Pydantic request/response models), `store.py` (models in memory, scores
everyone at start-up, ~16 s), `security.py` (checks the `X-Dewlane-Auth` signature; `MlSignature.java` makes it,
so change both together), `training.py` (retrain on a worker thread). Endpoints: `GET /health`,
`POST /predict-churn`, `POST /get-recommendations`, `GET /similar-items`, `GET /model-metrics`, `POST /refresh`,
`POST /train`, `GET /train/status`.
It starts even without trained models (`/health` explains; the others answer 503).

**Changing a model:** edit `src/…`, run `pnpm ml:test`, `pnpm ml:train`, compare `models/metrics.json` with
the committed one, then restart `pnpm dev:ml`. Update `docs/algorithm-rationale.md` if the numbers move.

---

## 7. Module: the databases (`database`)

- **MySQL** (11 tables): `users`, `user_devices`, `wishlist_items`, `cart_items`, `orders`, `order_items`,
  `payments`, `churn_predictions`, `retention_offers`, `model_metrics`, `auto_winback` (one settings row).
  Defined in `mysql/schema.sql` with foreign keys and CHECK constraints.
  To change a table without losing data, put an `ALTER` in `mysql/migrations/` and run `mysql/migrate.ps1`,
  then also update `schema.sql` and the JPA entity.
- **MongoDB** (4 collections): `categories`, `products`, `reviews`, `clickstream_events`, each with a
  `$jsonSchema` validator in `mongodb/schemas/` and indexes in `mongodb/init.js`.
- **Cross-database links:** MySQL `product_id` = Mongo `products._id` (24 hex), `sku` = a size of that product;
  Mongo `userId` = MySQL `users.id`. No foreign key can cross databases, so Java checks them before writing.
- **Export:** `pnpm db:export` / `pnpm db:restore`, see [`database/export/README.md`](../database/export/README.md).

---

## 8. Testing

| Suite | Command | Notes |
|---|---|---|
| Java (15) | `pnpm test:api` | MockMvc through the real security and both local databases; puts everything back; the AI is pointed at a closed port (`TestSettings`) |
| Python (50) | `pnpm ml:test` | generator rules, leakage guard, model quality, recommender rules, API contract |
| End to end (40 cases) | by hand | [`docs/test-cases.md`](test-cases.md) |

After manual testing, delete test orders/devices/clicks/retention codes you created (or `pnpm db:restore`).

---

## 9. Building the compiled code

```powershell
pnpm build:api    # apps/api/target/api-0.0.1-SNAPSHOT.jar  → run: java -jar target/api-0.0.1-SNAPSHOT.jar (from apps/api)
pnpm build:web    # apps/web/.next                          → run: pnpm start --port 3001 (in apps/web)
```
The AI service is interpreted Python; its "compiled" form is the trained `ml/models/*.pkl`.

---

## 10. Conventions

- **pnpm** only (never npm/yarn). Small commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`.
- Errors everywhere (Java and Python) are `{ "error", "message", "status" }`.
- Money: KES, `BigDecimal` / `DECIMAL(10,2)` / `Decimal128`, never floats. Times are stored in UTC.
- IDs: order numbers `DW-2026-000001`, SKUs `DW-SKN-103-30ML`, retention codes `CARE-XXXXXXXX`.
- Only `MlClient` calls Python; only `lib/api.ts` calls Java; only the server ever sees a JWT.
- Never commit `.env`, `node_modules`, `.next`, `target/`, `.venv`, `uploads/`, `*.pkl`.

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| Java won't start: `Schema-validation: missing table` | the MySQL tables are missing: `pnpm db:reset` or `pnpm db:restore` |
| Java won't start: JWT secret error | set a Base64 `JWT_SECRET` of at least 32 bytes in `.env` |
| AI `/health` says models not loaded | run `pnpm ml:train`, then restart `pnpm dev:ml` |
| "Recommended for you" shows best sellers | the AI is off or resting 30 s after a failure; check http://127.0.0.1:8002/health and `ML_API_KEY` in `.env` |
| Port already in use | another copy is running: `netstat -ano | findstr :8082`, then `taskkill /PID <pid> /T /F` |
| Calls to the AI take 0.2 s longer than expected | use `127.0.0.1`, not `localhost`, in `ML_API_URL` |
