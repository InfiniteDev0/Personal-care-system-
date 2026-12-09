# Dewlane API (Spring Boot)

The **kitchen** of Dewlane: a **Java 17 / Spring Boot 4.1** REST API. The Next.js site (`apps/web`) calls it
for everything; it stores accounts, bags and orders in **MySQL** and the catalogue, reviews and clickstream in
**MongoDB**, and it calls the Python AI service for churn risk and recommendations.

```
Browser ─► Next.js :3001 ──(JWT)──► Spring Boot :8082 /api/** ─┬─► MySQL   users, devices, wishlist, bag, orders, payments
                                                                ├─► MongoDB products, categories, reviews, clickstream
                                                                └─► FastAPI :8002 (signed)    churn risk, recommendations, similar items
```

## Run it

Needs JDK 17+ and the `dewlane` databases (see [`database/README.md`](../../database/README.md)). Maven is not
needed: the wrapper (`mvnw`) downloads it. Secrets come from the root `.env`.

```powershell
pnpm dev:api        # from the project root (or: cd apps/api; .\mvnw.cmd spring-boot:run)
pnpm test:api       # JUnit + MockMvc tests (databases must be running)
pnpm build:api      # builds target/api-0.0.1-SNAPSHOT.jar (the compiled code)
```

| What | URL |
|---|---|
| Health (app, MySQL, MongoDB) | http://localhost:8082/api/health |
| Swagger UI (try every endpoint) | http://localhost:8082/swagger-ui.html |

In Swagger: run `POST /api/auth/login` with a demo login, copy the `token`, click **Authorize** and paste it.

## How the code is organised (MVC)

| Package | Role | Restaurant analogy |
|---|---|---|
| `controller`, `controller/admin` | REST endpoints: read the request, call a service, return JSON | the order window |
| `service`, `service/admin` | business rules: prices, stock, checkout, login | the chefs |
| `repository/jpa`, `repository/mongo` | read/write MySQL (Spring Data JPA) and MongoDB (Spring Data MongoDB) | the storeroom keepers |
| `model/entity`, `model/document` | the shape of MySQL rows and MongoDB documents | the moulds |
| `dto` | request and response records (never the password hash) | order tickets |
| `security` | BCrypt, JWT issue/check, the access rules | the bouncer and wristbands |
| `exception` | one JSON error shape `{ error, message, status }` for everything | the complaints desk |
| `config` | Swagger, JWT and AI settings, the scheduler | the house settings |
| `ml` | `MlClient`: the only class that calls the Python AI server | the phone line to the smart waiter |

### Key decisions
- **One stateless door.** Every request carries a JWT (`Authorization: Bearer …`) or comes in as a guest. The
  Next.js server keeps the token in an http-only cookie and forwards it, so the browser never sees it.
  Roles: `CUSTOMER` and `ADMIN` (`/api/admin/**`). No sessions, so CSRF protection is not needed here.
- **`ddl-auto=validate`.** Tables come from `database/mysql/schema.sql`; Hibernate only checks the Java classes match.
- **No cross-database foreign keys.** Before writing a bag or order row, the services check in MongoDB that
  the product, size (SKU) and stock exist.
- **Checkout across two databases.** Stock is taken in MongoDB with one atomic conditional update per size
  ("take 1 only if at least 1 is left"). The order, its lines, the payment and the emptied bag are written in one
  MySQL `@Transactional` (`OrderWriter`). If the MySQL write fails, the stock is given back.
  Cancelling or refunding an order returns the stock **after** MySQL commits.
- **Prices** live in `Pricing`: per-size price minus any product discount, KES, free delivery from KES 3,000
  (else KES 250). Money is `BigDecimal` / `DECIMAL(10,2)` / `Decimal128`, never floating point.
- **Payments are simulated.** M-Pesa gets a receipt like `SIM7K2Q9XA4B` and only a masked phone (`2547****5678`)
  is stored; cards keep only the last 4 digits; cash on delivery stays PENDING until the order is DELIVERED.
- **Clickstream.** The site logs VIEW / SEARCH / recommendation events via `POST /api/events`; the services log
  ADD_TO_CART, REMOVE_FROM_CART, WISHLIST and PURCHASE themselves. A failed log never breaks the shopper's action.
- **Devices.** Login records the device from the `User-Agent` and the site's `X-Device-Id` ("devices registered").
- **The AI never breaks the shop (Phase 7).** `MlClient` signs every call (`MlSignature`: an `X-Dewlane-Auth` header,
  HMAC-SHA256 over the time, method, path, query and body, keyed with `ML_API_KEY`; refused after 5 minutes) and returns an
  `Optional`: shop pages wait at most 1 s to connect + 2 s to answer, then fall back (best sellers for "Recommended
  For You", the same-department rule for "similar"). After a failure, shop pages skip the AI for 30 s. Admin jobs
  may wait up to 90 s.
- **Churn scores are stored, not fetched per page.** A scoring run asks Python to `/refresh` (re-read the shop),
  then `/predict-churn` for everyone, and saves one snapshot in `churn_predictions` (one shared `predicted_at`,
  readable reasons in `top_factors`). It runs when the latest run is older than 6 h (checked hourly, first check
  40 s after start-up) or on **Rescore now**. Admin pages read MySQL only, so they work while the AI is off.
  Runs older than 30 days are deleted.
- **Auto win-back.** One settings row (`auto_winback`). When it is on, every scoring run sends a code to the customers
  who have *just* become HIGH risk (high now, not in the run before); someone who stays high isn't sent another.
  Those codes have no sender, so the lists mark them "by auto win-back". `GET/PUT /api/admin/offers/auto`.
- **Retraining.** `POST /api/admin/models/train` asks Python to retrain both models in the background (~15 s);
  `GET /api/admin/models/train` says how it is going. Model Health shows a history row per training run.
- **Retention codes.** `CARE-XXXXXXXX` (no 0/O/1/I/L), 5–50 % off the products, valid 1–60 days, one waiting code
  per customer, linked to the churn score that triggered it. Checkout redeems it; an hourly job expires old ones.
- **Churn rate on the dashboard** is what really happened: of the customers who had bought before 60 days ago,
  the share with no order since. The AI's forecast (HIGH/MEDIUM counts) sits next to it.

## REST API

🔓 public · 🔑 any logged-in user · 👑 ADMIN only. Errors are always `{ "error", "message", "status" }`.
Optional headers the site sends: `X-Device-Id` (login/register), `X-Session-Id` (ties server clicks to a visit).

### Auth and health
| Method | Path | | What it does |
|---|---|---|---|
| GET | `/api/health` | 🔓 | App, MySQL and MongoDB status |
| POST | `/api/auth/register` | 🔓 | Create a customer `{ name, email, password, phone?, city?, gender?, dateOfBirth?, skinType?, hairType?, concerns?, preferredCategories? }` → token |
| POST | `/api/auth/login` | 🔓 | `{ email, password }` → token (records the device) |
| GET | `/api/auth/me` | 🔑 | Who am I |

### Store (MongoDB)
| Method | Path | | What it does |
|---|---|---|---|
| GET | `/api/store/products` | 🔓 | Browse. Filters: `category`, `subCategory`, `skinType`, `hairType`, `concern`, `flag` (e.g. vegan), `isNew`, `isBestSeller`, `minPrice`, `maxPrice`, `q` (text search over name, ingredients, concerns…). `sort` = newest, price_asc, price_desc, rating, popular, relevance. `page` (from 0), `size` |
| GET | `/api/store/products/{slug}` | 🔓 | Product page: every size with price and stock, ingredients, how to use, specs, ratings |
| GET | `/api/store/products/{id}/similar?k=6` | 🔓 | You may also like: the AI's similar items, topped up with same-type products if the AI is off |
| GET | `/api/store/categories` | 🔓 | The 5 departments and their sub-categories |
| GET | `/api/store/products/{id}/reviews` | 🔓 | Reviews, newest first (`mine: true` on the signed-in shopper's own review; never a user id) |
| POST | `/api/store/products/{id}/reviews` | 🔑 | `{ rating 1-5, title?, comment? }`; one per product; "verified purchase" checked in MySQL |

### Customer
| Method | Path | | What it does |
|---|---|---|---|
| GET | `/api/user/me` | 🔑 | Profile: demographics, age, skin/hair type, concerns, preferred categories, tenure, devices, orders and spend |
| PATCH | `/api/user/me` | 🔑 | Update any of those fields (only the ones sent) |
| GET | `/api/wishlist` | 🔑 | Saved products |
| POST | `/api/wishlist` | 🔑 | Save `{ productId }` |
| DELETE | `/api/wishlist/{productId}` | 🔑 | Unsave |
| GET | `/api/cart` | 🔑 | The bag, priced live, with delivery fee and "amount to free delivery" |
| POST | `/api/cart/items` | 🔑 | Add `{ productId, sku, quantity? }` (max 20 per line, never more than in stock) |
| PATCH | `/api/cart/items/{itemId}` | 🔑 | Change quantity `{ quantity }` |
| DELETE | `/api/cart/items/{itemId}` | 🔑 | Remove a line |
| DELETE | `/api/cart` | 🔑 | Empty the bag |
| POST | `/api/orders/checkout` | 🔑 | `{ shippingName, shippingPhone, shippingAddress, shippingCity, shippingCountry?, paymentMethod: MPESA\|CARD\|CASH_ON_DELIVERY, mpesaPhone?, cardLast4?, discountCode? }` → the order |
| GET | `/api/orders` | 🔑 | My orders, newest first |
| GET | `/api/orders/{id}` | 🔑 | One of my orders (someone else's id → 404) |
| POST | `/api/events` | 🔓 | Log a click `{ type, sessionId, productId?, category?, query?, page?, source?, personal?, position? }` |
| GET | `/api/recommendations?k=8` | 🔑 | Recommended For You: `{ personal, coldStart, modelVersion, items: [{ product, becauseName }] }` (best sellers with `personal: false` when the AI is off) |
| GET | `/api/user/offers` | 🔑 | My retention codes that can still be used |
| POST | `/api/user/offers/{id}/seen` | 🔑 | Hide the offer banner (the code still works) |

### Admin
| Method | Path | | What it does |
|---|---|---|---|
| GET | `/api/admin/dashboard/stats` | 👑 | Total sales, orders, average order, customers, active users (30 days), new customers, low-stock sizes, 30-day trends, top categories, sales by month |
| GET | `/api/admin/products` | 👑 | All products, any status (`q` name/SKU, `category`, `status`, pages) |
| GET | `/api/admin/products/{id}` | 👑 | One product |
| POST | `/api/admin/products` | 👑 | Create (DRAFT unless a status is given). Sizes without a SKU get one |
| PUT | `/api/admin/products/{id}` | 👑 | Replace details and sizes (removed sizes leave every bag) |
| DELETE | `/api/admin/products/{id}` | 👑 | Delete + its reviews, bag and wishlist rows |
| PUT | `/api/admin/products/{id}/variants/{sku}/stock` | 👑 | Set stock `{ stock }` |
| GET | `/api/admin/inventory` | 👑 | Every size's stock, lowest first (`atOrBelow`, `category`); level OUT / LOW (≤10) / OK |
| GET | `/api/admin/customers` | 👑 | Customers with orders, spend, last order, devices, churn risk (`q`, pages) |
| GET | `/api/admin/customers/{id}` | 👑 | Full profile + orders + latest churn score with reasons + retention codes |
| GET | `/api/admin/orders` | 👑 | All orders (`status`, `q`, pages) |
| GET | `/api/admin/orders/{id}` | 👑 | One order |
| PATCH | `/api/admin/orders/{id}/status` | 👑 | PAID → PROCESSING → SHIPPED → DELIVERED; CANCELLED / REFUNDED return the stock |

### Admin · AI (Phase 7)
| Method | Path | | What it does |
|---|---|---|---|
| GET | `/api/admin/churn` | 👑 | Customers by churn risk, riskiest first, with reasons, orders, spend and any waiting code (`risk` = HIGH/MEDIUM/LOW/ALL, `q`, pages) |
| GET | `/api/admin/churn/summary` | 👑 | The latest scoring run: when, model, counts per level |
| POST | `/api/admin/churn/run` | 👑 | Rescore everyone now (503 with a reason if the AI server is off) |
| POST | `/api/admin/offers` | 👑 | Send codes `{ userIds, percentOff 5-50, validDays 1-60, message? }` → who got which code, who was skipped and why |
| GET | `/api/admin/offers` | 👑 | Retention codes, newest first (`status`, pages) |
| POST | `/api/admin/offers/{id}/cancel` | 👑 | Cancel a waiting code |
| GET | `/api/admin/models` | 👑 | Model Health: AI server status, the full scorecards, the scores saved in `model_metrics`, the latest run, offer results |

## Tests

`ApiFlowTests` (MockMvc, real local databases, everything it changes is put back):
login works and never returns the hash · wrong password → 401 · guest 401 / customer 403 / admin 200 on admin routes ·
browse by skin type + concern · M-Pesa checkout lowers stock, numbers the order `DW-…`, masks the phone, empties the bag,
then an admin cancel returns the stock and a cancelled order can't be shipped · can't add more than the stock ·
sign-up rules (weak password, duplicate email) and the beauty profile.

`AiFlowTests` runs with the AI server **switched off** (`TestSettings` points it at a closed port, scheduled scoring off):
Recommended For You falls back to buyable best sellers · similar items still come back and never include the product ·
Rescore now answers 503 with a reason while Model Health still loads · retention codes: one per customer, the admin is
skipped, the customer sees it, 80 % is refused, customers can't send codes, a cancelled code disappears.
`AutoWinbackTests` checks auto win-back sends one code when a customer becomes high risk and none while they stay high, or while it's off.
`MlSignatureTest` checks the Java signature is exactly the one Python expects.
`ChurnReasonTest` checks the reasons read naturally (whole days, %, KES); `ReviewResponseTest` checks a review is `mine` only for its author. 19 tests in total.
