# Dewlane API (Spring Boot)

The **kitchen** of Dewlane: a **Java 17 / Spring Boot 4.1** REST API. The Next.js site (`apps/web`) calls it
for everything; it stores accounts, bags and orders in **MySQL** and the catalogue, reviews and clickstream in
**MongoDB**. In Phase 7 it also calls the Python AI service.

```
Browser ─► Next.js :3001 ──(JWT)──► Spring Boot :8082 /api/** ─┬─► MySQL   users, devices, wishlist, bag, orders, payments
                                                                ├─► MongoDB products, categories, reviews, clickstream
                                                                └─► FastAPI :8002 (Phase 7: churn + recommendations)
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
| `config` | Swagger, JWT settings | the house settings |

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
| GET | `/api/store/products/{id}/similar?k=6` | 🔓 | Similar products (same type first; the AI takes over in Phase 7) |
| GET | `/api/store/categories` | 🔓 | The 5 departments and their sub-categories |
| GET | `/api/store/products/{id}/reviews` | 🔓 | Reviews, newest first |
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
| GET | `/api/admin/customers` | 👑 | Customers with orders, spend, last order, devices (`q`, pages) |
| GET | `/api/admin/customers/{id}` | 👑 | Full profile + orders |
| GET | `/api/admin/orders` | 👑 | All orders (`status`, `q`, pages) |
| GET | `/api/admin/orders/{id}` | 👑 | One order |
| PATCH | `/api/admin/orders/{id}/status` | 👑 | PAID → PROCESSING → SHIPPED → DELIVERED; CANCELLED / REFUNDED return the stock |

Phase 7 adds churn scores, retention offers and model metrics under `/api/admin`.

## Tests

`ApiFlowTests` (MockMvc, real local databases, everything it changes is put back):
login works and never returns the hash · wrong password → 401 · guest 401 / customer 403 / admin 200 on admin routes ·
browse by skin type + concern · M-Pesa checkout lowers stock, numbers the order `DW-…`, masks the phone, empties the bag,
then an admin cancel returns the stock and a cancelled order can't be shipped · can't add more than the stock ·
sign-up rules (weak password, duplicate email) and the beauty profile.
