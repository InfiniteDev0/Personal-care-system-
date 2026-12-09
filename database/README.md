# Dewlane databases

Dewlane keeps its data in two databases, each chosen for what it does best:

| Database | Name | Holds | Why |
|---|---|---|---|
| **MySQL** 8+ | `dewlane` | users, devices, wishlist, bag, orders, order items, payments, churn predictions, retention offers, model metrics, contact messages, newsletter | Money and accounts need strict rules: fixed columns, foreign keys and transactions. |
| **MongoDB** 7+ | `dewlane` | categories, products (with size variants), reviews, clickstream events | A perfume and a shampoo have different details (scent notes vs hair types), and clicks are a fast-growing log. A flexible document store fits both. |

Diagram: [`docs/diagrams/er-diagram.md`](../docs/diagrams/er-diagram.md).

## First-time setup (Windows, PowerShell, from the project root)

```powershell
pnpm db:setup    # once: creates the dewlane database + dewlane_app user (asks for the MySQL ROOT password)
pnpm db:reset    # builds the 11 MySQL tables and loads the 3 demo accounts
pnpm db:mongo    # MongoDB: collections + validators + indexes, then 5 departments, 26 products, reviews, clicks
```

`db:setup` reads `MYSQL_DATABASE`, `MYSQL_USER` and `MYSQL_PASSWORD` from `.env`. The app always connects as
`dewlane_app`, which can only touch the `dewlane` database (never as root).

⚠ `db:reset` and `db:mongo` **wipe and refill** the Dewlane databases. They refuse to run on any other MongoDB database name.

## Demo logins

| Role | Email | Password |
|---|---|---|
| Admin | admin@dewlane.local | `DewAdmin#2026` |
| Customer | wanjiru@dewlane.local | `Wanjiru#Dew26` (combination skin, curly hair) |
| Customer | aisha@dewlane.local | `Aisha#Dew26` (dry skin, coily hair) |

Only BCrypt hashes are stored in the database.

## Files

```
mysql/schema.sql        11 tables (drops and recreates them)
mysql/seed.sql          3 users, devices, wishlist and bag rows (orders come from pnpm data:generate)
mysql/setup.ps1         creates the database and the app user (root, once)
mysql/reset.ps1         runs schema.sql + seed.sql as the app user
mysql/migrate.ps1       applies one file from mysql/migrations/ without losing data
mongodb/schemas/*.json  $jsonSchema validators (the MongoDB collection schemas)
mongodb/init.js         creates the collections, validators and indexes
mongodb/seed.js         departments, products, reviews, clickstream
export/                 SQL dump + MongoDB documents/schemas WITH the practice data (pnpm db:export / db:restore)
```

**Quickest way to a full shop:** `pnpm db:setup` once, then `pnpm db:restore` loads the export in
[`export/`](export/README.md) instead of `db:reset` + `db:mongo` + `data:generate`.

## How the two databases link

- MySQL columns called `product_id` hold a MongoDB `products._id` as 24 hex characters, and `sku` is one of
  that product's size variants. No foreign key can cross two databases, so the **Java API checks** that the
  product, SKU and stock exist before writing a bag or order row.
- MongoDB `userId` fields hold the MySQL `users.id`.
- Product `_id`s are fixed: `6760d1000000000000000` + a 3-digit code
  (1xx Skincare, 2xx Haircare, 3xx Body & Bath, 4xx Fragrance, 5xx Men's Grooming).
  SKUs look like `DW-SKN-103-30ML`.
- `order_items` copies the name, category, size and price at checkout, so receipts never change.
- Money: MySQL `DECIMAL(10,2)`, MongoDB `Decimal128`, all in **KES**.

## Catalogue

| Department | Products | Price range (KES) |
|---|---|---|
| Skincare | 8 | 1,350 – 3,600 |
| Haircare | 5 | 1,100 – 2,200 |
| Body & Bath | 5 | 750 – 1,600 |
| Fragrance | 4 | 1,800 – 9,800 |
| Men's Grooming | 4 | 1,050 – 1,700 |

6 are marked **New**, 8 are **Best Sellers**. Every product lists skin/hair types, concerns, key
ingredients and flags (vegan, fragrance-free…), which the search, filters and recommender use.

## Practice data (Phase 5)

`pnpm data:generate` adds a year of believable shop history on top of the seed; `pnpm data:wipe` removes it.
It never touches the demo users, the products or real sign-ups. Details: [`ml/README.md`](../ml/README.md).

| Where | What it adds (about) |
|---|---|
| MySQL `users`, `user_devices` | 500 customers (ids 1001+, `@example.com/.org/.net`), 800 devices |
| MySQL `orders`, `order_items`, `payments` | 3,500 orders, 5,500 lines, one payment each |
| MySQL `wishlist_items`, `cart_items` | 1,600 saved products, ~100 open bags |
| MongoDB `clickstream_events` | 65,000 clicks (`sessionId` starts with `gen-`) |
| MongoDB `reviews` | 700 verified-purchase reviews (product `ratings` are recalculated) |

Every practice customer can log in with the shared password `GEN_CUSTOMER_PASSWORD` from `.env`.
Order numbers continue after the practice orders, so a new demo order is e.g. `DW-2026-003589`.
