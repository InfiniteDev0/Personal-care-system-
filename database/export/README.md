# Database export (SQL dump + MongoDB schemas)

A full copy of both Dewlane databases **with the practice data**, so the project can be checked without
generating anything: 503 users (1 admin, 2 demo customers, 500 practice customers), about 3,600 orders,
65,000 clicks, 690 reviews, the latest churn scores and the model metrics.
Exported time: [`EXPORTED_AT.txt`](EXPORTED_AT.txt).

| File | What it is |
|---|---|
| `mysql/dewlane-schema.sql` | all 12 MySQL tables with their keys, foreign keys and checks (`mysqldump --no-data`) |
| `mysql/dewlane-data.sql` | every row: users (BCrypt hashes only), devices, wishlists, bags, orders, order lines, payments, churn predictions, model metrics |
| `mongodb/schemas.json` | each MongoDB collection's `$jsonSchema` validator and its indexes, read from the live database |
| `mongodb/*.jsonl` | every document as MongoDB Extended JSON, one per line (`clickstream_events` is gzipped) |

The same validators are also kept one file per collection in [`../mongodb/schemas/`](../mongodb/schemas/), and the
readable table definitions (with comments) are in [`../mysql/schema.sql`](../mysql/schema.sql).
Every person in the data is invented (`@dewlane.local` and `@example.*` addresses).

## Restore (Windows, PowerShell, from the project root)

1. Install MySQL 8+, MongoDB 7+ and mongosh, and create `.env` from `.env.example`
   (see the [Developer's Guide](../../docs/developer-guide.md)).
2. Create the MySQL database and the app user, once (asks for the MySQL **root** password):
   ```powershell
   pnpm db:setup
   ```
3. Load the export (⚠ replaces whatever is in the `dewlane` databases; refuses any other name):
   ```powershell
   pnpm db:restore
   ```
   This runs `dewlane-schema.sql` and `dewlane-data.sql` as the app user, then
   `database/mongodb/init.js` (collections, validators, indexes) and `restore-mongo.js` (the documents).
4. Train the models and start: `pnpm ml:setup` (once), `pnpm ml:train`, `pnpm dev`.

Demo logins are in [`../README.md`](../README.md). The practice customers in this export use the password that
was in the project owner's `.env` when the data was generated; to choose your own, run `pnpm data:generate` instead.

## Refresh the export

```powershell
pnpm db:export
```

`export.py` uses `mysqldump` (as the app user; the password goes through `MYSQL_PWD`, never on the command line)
and Python (pymongo) for MongoDB, so no extra MongoDB tools are needed. Re-export after `pnpm data:generate`.
