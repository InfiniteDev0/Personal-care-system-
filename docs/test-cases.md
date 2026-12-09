# Dewlane: Test cases

Dewlane is tested at three levels, like a restaurant inspection: the **recipes** (unit tests), the
**kitchen line** (API tests that send real requests through security, services and both databases) and a
**guest's full visit** (manual test cases in a real browser, which are also the live demo).

| Level | Tool | Where | How many | Run |
|---|---|---|---|---|
| Java unit + API flow | JUnit 5, Spring MockMvc | `apps/api/src/test` | 15 | `pnpm test:api` |
| Python unit + API | pytest, FastAPI TestClient | `ml/tests` | 50 (some run once per input, e.g. every endpoint × no key / wrong key) | `pnpm ml:test` |
| End to end (manual / browser) | Microsoft Edge | this document, section 3 | 40 | by hand, or driven over CDP |

Latest run: see [section 4](#4-results).

---

## 1. Java tests (`pnpm test:api`)

They use the real local `dewlane` databases and put back everything they change (orders deleted, stock
restored, test devices and clicks removed). The AI address points at a closed port, so they also prove the
shop keeps working when the Python server is off.

| ID | Test | What it proves | Requirement |
|---|---|---|---|
| JT-01 | `HealthControllerTest.healthSaysUp` | the app starts; `/api/health` reports MySQL and MongoDB UP | NFR performance |
| JT-02 | `ApiFlowTests.loginWorks` | the seeded admin gets a JWT and the ADMIN role; no password hash in the answer | Auth, security |
| JT-03 | `ApiFlowTests.wrongPasswordFails` | a wrong password → 401 in the shape `{error, message, status}` | Auth |
| JT-04 | `ApiFlowTests.customerBlockedFromAdmin` | guest → 401, customer → 403 on `/api/admin/**`, admin → 200 | RBAC |
| JT-05 | `ApiFlowTests.browseBySkinTypeAndConcern` | every product returned matches both filters | Catalogue |
| JT-06 | `ApiFlowTests.checkoutThenCancel` | M-Pesa checkout lowers stock, saves a `DW-` order with a masked phone, charges KES 250 delivery under KES 3,000, empties the bag; the admin cancels and the stock comes back; a cancelled order can't be shipped | Cart & orders, inventory |
| JT-07 | `ApiFlowTests.cannotExceedStock` | adding more than the stock → 409; more than 20 per line → 400 | Cart |
| JT-08 | `ApiFlowTests.registerRules` | a weak password is refused; a valid sign-up creates a CUSTOMER with skin/hair profile | Registration, profile |
| JT-09 | `AiFlowTests.recommendationsFallBack` | AI off → "Recommended For You" = buyable best sellers, `personal: false`; guests get 401 | Recommendations, NFR |
| JT-10 | `AiFlowTests.similarFallsBack` | AI off → similar items from the same department, never the product itself | Similar items |
| JT-11 | `AiFlowTests.rescoreExplainsWhenAiIsOff` | "Rescore now" → 503 with a reason; Model Health still loads | Churn, model health |
| JT-12 | `AiFlowTests.retentionOfferLoop` | admin sends a code; duplicates and the admin are skipped; the customer sees it; a second code is refused; bad percent is 400; customers can't send; a cancelled code disappears | Retention workflow |
| JT-13 | `ChurnReasonTest.reasonsReadNaturally` | the AI's reasons become sentences: whole days, %, KES | Churn monitoring |
| JT-14 | `ChurnReasonTest.riskFilter` | the HIGH/MEDIUM/LOW/ALL filter works in any letter case | Churn filter |
| JT-15 | `ReviewResponseTest.mineOnlyForTheAuthor` | a review is marked `mine` only for its author, never for guests or other shoppers | Reviews, privacy |
| JT-16 | `AutoWinbackTests.onlyWhenSheBecomesHighRisk` | auto win-back on: a customer who goes LOW → HIGH gets one code; staying HIGH sends no second one | Retention automation |
| JT-17 | `AutoWinbackTests.offSendsNothing` | auto win-back off: no codes, whatever the scores | Retention automation |
| JT-18 | `MlSignatureTest.matchesPython` | the Java signature is exactly the one Python's `sign()` gives for the same request | Security |
| JT-19 | `MlSignatureTest.coversTheWholeRequest` | changing the method, query or body changes the signature; the key is never in the header | Security |
| JT-20 | `ProductPhotoTests.photoLoop` | upload two photos, make the second the cover, remove it; the file is served to anyone and deleted with it | Product photos |
| JT-21 | `ProductPhotoTests.onlyRealPhotosFromAdmins` | a renamed non-image is refused; a guest can't upload | Product photos, security |

## 2. Python tests (`pnpm ml:test`)

| File | Tests | What they prove |
|---|---|---|
| `test_generator.py` | 10 | same seed → same customers; fake, unique emails; ~25% faders who really go quiet after the cut-off; skin/concern fit; delivery and payment rules identical to Java; masked M-Pesa phones; purchase clicks match order lines |
| `test_features.py` | 7 | **no data leakage**: data after the cut-off never changes a customer's features; customers who joined later get no card; the guard can fail; labels use only the 60 days after the cut-off; an empty shop doesn't crash |
| `test_churn.py` | 9 | risk thresholds (0.65 / 0.35); the saved model beats the recency rule; HIGH really churns more than LOW; batch reasons = single reasons |
| `test_recommender.py` | 7 | never suggests owned, hidden or sold-out products; collaborative finds what similar customers bought; the profile pushes products that suit the skin/hair; cold start still gets suggestions; "because" names a past product; the future is ignored; similar items are alike |
| `test_api.py` | 23 | `/health` works without models; every AI endpoint needs a fresh, matching `X-Dewlane-Auth` signature (none, a wrong key, an old one, an edited body or query → 401); training status; churn levels match the probability; filters and unknown customers; recommendations follow the shop rules; bad input gets clear errors; `/model-metrics` has Accuracy, Precision, Recall, ROC-AUC, PR-AUC, Brier, Precision@K, NDCG and coverage |

## 3. Manual test cases (end to end, in the browser)

Start everything with `pnpm dev`, wait ~40 s for the first churn scoring, open http://localhost:3001.
Logins are in the [User Guide](user-guide.md#12-demo-accounts).

### 3.1 Customer portal

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| TC-01 | Register with a profile | Sign up → fill name, email, password `abc12345`, skin type, hair type, concerns → Create my account | Account created, logged in, name in the header |
| TC-02 | Weak password refused | Sign up with password `abcdefgh` | "must contain a letter and a number"; no account |
| TC-03 | Duplicate email refused | Sign up with `wanjiru@dewlane.local` | "An account with this email already exists" |
| TC-04 | Log in | Log in as Wanjiru | Home page with "Recommended for you, Wanjiru" |
| TC-05 | Wrong password | Log in with a wrong password | "Invalid email or password"; still logged out |
| TC-06 | Private pages need a login | As a guest open `/bag` | Redirected to `/login` |
| TC-07 | Browse a department | Click **Skincare** | Only skincare products, with a count |
| TC-08 | Filter by price, skin type, concern, tag | On `/shop` choose max price 2,000, skin type Dry, concern Hydration, Vegan | Every card matches all filters; the URL holds the filters |
| TC-09 | Search | Search "serum" | Matching products; an empty search shows a friendly message |
| TC-10 | Product detail | Open a product | Sizes with price and stock, ingredients, how to use, specs, star rating and reviews |
| TC-11 | Recommended For You | Logged in, open the home page | "Recommended for you, Wanjiru" · "Picked for you by Dewlane AI": 8 products not already bought, most with "Because you liked …" |
| TC-12 | Similar items | On a product page scroll down | "You may also like": other products, never the same one |
| TC-13 | Add to bag | Pick a size → Add to bag | Toast; bag count +1; bag shows size, price, delivery fee |
| TC-14 | Stock limit | On a size with ≤ 10 left, press **+** until it stops, add to bag, then add 1 more | **+** stops at the stock; the extra add is refused: "Only N left of … (size)" |
| TC-15 | Free delivery | Bag total ≥ KES 3,000 | Delivery KES 0 |
| TC-16 | Wishlist | Tap the heart on a card | Heart fills; product appears on `/wishlist` |
| TC-17 | Checkout M-Pesa | Checkout → M-Pesa `0712345678` → Place order | Order `DW-2026-…` PAID, phone shown masked, bag empty, stock lower |
| TC-18 | Checkout card / cash | Repeat with card (last 4 digits) and cash on delivery | Card: PAID; cash: payment PENDING |
| TC-19 | Bad M-Pesa number | Enter `12345` | The browser stops the form at the field (pattern check); if sent anyway, the API answers "must be a Kenyan mobile number" |
| TC-20 | Order history | Account → Orders → open the order | Lines, sizes, prices, totals, payment, status |
| TC-21 | Edit profile | Account → change city and concerns → Save | Saved; tenure and devices shown |
| TC-22 | Review a bought product | Product page → write a 5-star review | Review shows with "Verified purchase"; a second review is refused |
| TC-23 | Retention code | After the admin sends a code (TC-33), open the home page as that customer | Banner with the code; checkout has it prefilled; total drops by the percent |

### 3.2 Administrator portal

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| TC-24 | Admin login only for admins | Log in at `/admin/login` as Wanjiru | Refused; as admin → dashboard |
| TC-25 | Customer can't open admin | Logged in as a customer, open `/admin` | Redirected to the admin login |
| TC-26 | Dashboard | Open `/admin` | Total sales, orders, active users, churn rate (≈ 40%), AI risk counts, sales chart, top departments |
| TC-27 | Chart table view | Dashboard → "Show as table" | The same numbers as a table |
| TC-28 | Add a product | Products → New → name, department, sizes with price + stock → Save | Created as DRAFT; not visible in the shop until LIVE |
| TC-29 | Update price / stock | Inventory → change a size's stock | Saved; LOW / OUT badges update; shop shows the new stock |
| TC-30 | Order status | Orders → open an order → Processing → Shipped → Delivered | Status moves forward; cash payment becomes PAID on Delivered |
| TC-31 | Cancel returns stock | Cancel a PAID order | Status CANCELLED, payment REFUNDED, stock back |
| TC-32 | Churn list | Churn risk → High tab | Customers riskiest first, probability, 3 reasons each |
| TC-33 | Send retention codes | Tick 2 HIGH customers → 15%, 14 days → Send | Toast; each gets a `CARE-` code; ticks clear; a customer with a waiting code can't be ticked |
| TC-34 | Rescore now | Press **Rescore now** | "Scored N customers: … high, … medium, … low" in a few seconds |
| TC-35 | Rescore with AI off | Stop the AI server, press **Rescore now** | Clear message that the AI server is not running; the page still works |
| TC-36 | Model health | Open Model health | Accuracy, Precision, Recall, ROC-AUC, PR-AUC, Brier; Precision@5/10, Recall@10, hit rate, NDCG@10, coverage; model contest; confusion matrix; training history |
| TC-36a | Retrain | Model health → **Retrain models** | "Retraining…", then a toast with the seconds it took; a new training history row |
| TC-36c | Product photos | Products → open one → Add photos (two) → star the second → remove the first | The shop shows the new cover on cards and both photos on the product page |
| TC-36b | Auto win-back | Churn risk → tick *Send automatically* → Save → Rescore now | Toast confirms; customers who just became high risk get a code marked *by auto win-back* |
| TC-37 | Customer page | Customers → open one | Profile, orders, risk badge + reasons, send code, code history |

### 3.3 Non-functional

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| TC-38 | AI off, shop still works | Stop the AI server; open the home page as a customer | "Popular right now": best sellers within ~3 s; no error page |
| TC-39 | Passwords and tokens are safe | Look at MySQL `users`; open the browser's cookies | Only `$2a$10$` BCrypt hashes; `dw_token` is http-only (not readable from JavaScript) |
| TC-40 | AI calls must be signed | `curl http://127.0.0.1:8002/predict-churn` with no `X-Dewlane-Auth` header, or with an old one | 401 `{error, message, status}` |
| TC-41 | Security headers | Open any page, look at the response headers | `Content-Security-Policy` (`default-src 'self'`), `X-Frame-Options: DENY`, `nosniff` |

## 4. Results

| Suite | Date | Result |
|---|---|---|
| Java (`pnpm test:api`) | 30 Nov 2026 | ✅ 21 / 21 passed (BUILD SUCCESS) |
| Python (`pnpm ml:test`) | 29 Nov 2026 | ✅ 56 / 56 passed |
| Smoke check (`pnpm smoke`) | 29 Nov 2026 | ✅ 27 / 27 passed |
| End to end TC-01 … TC-40 | 24 Nov 2026 | ✅ 40 / 40 passed |

### 4.1 End-to-end rehearsal (24 Nov 2026)

Run on the **compiled** build (`api-0.0.1-SNAPSHOT.jar`, `next start`) with the exported data, in Microsoft Edge
(headless, driven over the DevTools protocol so every step is repeatable), TC-38 and TC-35 with the AI server
stopped. Screenshots: [`docs/screenshots/`](screenshots/). Afterwards `pnpm db:restore` put the data back.

| ID | Test case | Result | What was observed |
|---|---|---|---|
| TC-01 | Register with a profile | ✅ Pass | logged in |
| TC-02 | Weak password refused | ✅ Pass | "must contain a letter and a number" |
| TC-03 | Duplicate email refused | ✅ Pass | "An account with this email already exists" |
| TC-04 | Log in | ✅ Pass | home greets Wanjiru |
| TC-05 | Wrong password | ✅ Pass | "Invalid email or password" |
| TC-06 | Private pages need a login | ✅ Pass | guest /bag → /login |
| TC-07 | Browse a department | ✅ Pass | 8 skincare products |
| TC-08 | Filter by price, skin type, concern, tag | ✅ Pass | 1 products, all match |
| TC-09 | Search | ✅ Pass | results + friendly empty state |
| TC-10 | Product detail | ✅ Pass | sizes, ingredients, how to use, reviews |
| TC-11 | Recommended For You | ✅ Pass | PICKED FOR YOU BY DEWLANE AI, 16 links |
| TC-12 | Similar items | ✅ Pass | 8 similar, never itself |
| TC-13 | Add to bag | ✅ Pass | toast, bag line, KES 250 delivery |
| TC-14 | Stock limit | ✅ Pass | + stops at 10; extra add: "Only 10 left of Sandalwood Dusk Eau de Parfum (100 ml)" |
| TC-15 | Free delivery | ✅ Pass | bag ≥ KES 3,000 → delivery Free |
| TC-16 | Wishlist | ✅ Pass | heart → on /wishlist |
| TC-17 | Checkout M-Pesa | ✅ Pass | DW-2026-003585 paid, phone masked, stock 42→41, bag empty |
| TC-18 | Checkout card / cash | ✅ Pass | card PAID (…4242), cash PENDING |
| TC-19 | Bad M-Pesa number | ✅ Pass | browser blocks the field |
| TC-20 | Order history | ✅ Pass | 3 new orders listed with detail |
| TC-21 | Edit profile | ✅ Pass | city saved; tenure + devices shown |
| TC-22 | Review a bought product | ✅ Pass | Verified purchase; the form is replaced by a thank-you (one review per product) |
| TC-23 | Retention code | ✅ Pass | CARE-DSVGP8VB prefilled and applied |
| TC-24 | Admin login only for admins | ✅ Pass | customer refused ("ADMIN PORTAL"); admin in |
| TC-25 | Customer can't open admin | ✅ Pass | shop login ≠ admin login |
| TC-26 | Dashboard | ✅ Pass | 40% |
| TC-27 | Chart table view | ✅ Pass | Show as table opens the numbers |
| TC-28 | Add a product | ✅ Pass | DRAFT, hidden from the shop |
| TC-29 | Update price / stock | ✅ Pass | DW-FRG-401-100ML → 77, shop shows 77 |
| TC-30 | Order status | ✅ Pass | Processing → Shipped → Delivered; cash now PAID |
| TC-31 | Cancel returns stock | ✅ Pass | CANCELLED + REFUNDED, stock 39 → 40 |
| TC-32 | Churn list | ✅ Pass | 20 rows, 97% → 93% |
| TC-33 | Send retention codes | ✅ Pass | 2 codes sent; those rows can't be ticked |
| TC-34 | Rescore now | ✅ Pass | Scored 454 customers: 142 high, 93 medium, 219 low risk. |
| TC-35 | Rescore with AI off | ✅ Pass | "Couldn't score customers: the AI server didn't answer at http://127.0.0.1:8002 (is pnpm de"; last scores kept |
| TC-36 | Model health | ✅ Pass | all spec metrics shown |
| TC-37 | Customer page | ✅ Pass | profile, orders, risk, code sent |
| TC-38 | AI off, shop still works | ✅ Pass | "Popular right now" in 2647 ms |
| TC-39 | Passwords and tokens are safe | ✅ Pass | 504/504 users have 60-char `$2a$10$` BCrypt hashes; `dw_token` and `dw_admin` are http-only |
| TC-40 | AI calls must be signed | ✅ Pass | no signature, wrong key or an old one → 401 (re-checked 29 Nov after the switch to signed calls) |

### 4.2 Problems the rehearsal found (and fixed)

| Found by | Problem | Fix |
|---|---|---|
| TC-21 | The account page showed tenure but **not the devices** the SRS asks for ("total devices registered") | a "Devices you shop from (N)" list on the account overview |
| TC-22 | After reviewing, the review form was still offered (a second post was refused by the API) | reviews carry `mine: true` for the signed-in shopper; the form becomes a thank-you. New Java test `ReviewResponseTest` (15 Java tests now) |
| restore | `pnpm db:restore` printed the seed hint "Next: mongosh --file database/mongodb/seed.js" in the middle | the hint is hidden during a restore |
