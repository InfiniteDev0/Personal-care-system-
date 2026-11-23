# Dewlane: Test cases

Dewlane is tested at three levels, like a restaurant inspection: the **recipes** (unit tests), the
**kitchen line** (API tests that send real requests through security, services and both databases) and a
**guest's full visit** (manual test cases in a real browser, which are also the live demo).

| Level | Tool | Where | How many | Run |
|---|---|---|---|---|
| Java unit + API flow | JUnit 5, Spring MockMvc | `apps/api/src/test` | 14 | `pnpm test:api` |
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

## 2. Python tests (`pnpm ml:test`)

| File | Tests | What they prove |
|---|---|---|
| `test_generator.py` | 10 | same seed → same customers; fake, unique emails; ~25% faders who really go quiet after the cut-off; skin/concern fit; delivery and payment rules identical to Java; masked M-Pesa phones; purchase clicks match order lines |
| `test_features.py` | 7 | **no data leakage**: data after the cut-off never changes a customer's features; customers who joined later get no card; the guard can fail; labels use only the 60 days after the cut-off; an empty shop doesn't crash |
| `test_churn.py` | 9 | risk thresholds (0.65 / 0.35); the saved model beats the recency rule; HIGH really churns more than LOW; batch reasons = single reasons |
| `test_recommender.py` | 7 | never suggests owned, hidden or sold-out products; collaborative finds what similar customers bought; the profile pushes products that suit the skin/hair; cold start still gets suggestions; "because" names a past product; the future is ignored; similar items are alike |
| `test_api.py` | 17 | `/health` works without models; every AI endpoint needs `X-API-Key`; churn levels match the probability; filters and unknown customers; recommendations follow the shop rules; bad input gets clear errors; `/model-metrics` has Accuracy, Precision, Recall, ROC-AUC and Precision@K |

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
| TC-14 | Stock limit | Raise the quantity above the stock | "Only N left of … (size)" |
| TC-15 | Free delivery | Bag total ≥ KES 3,000 | Delivery KES 0 |
| TC-16 | Wishlist | Tap the heart on a card | Heart fills; product appears on `/wishlist` |
| TC-17 | Checkout M-Pesa | Checkout → M-Pesa `0712345678` → Place order | Order `DW-2026-…` PAID, phone shown masked, bag empty, stock lower |
| TC-18 | Checkout card / cash | Repeat with card (last 4 digits) and cash on delivery | Card: PAID; cash: payment PENDING |
| TC-19 | Bad M-Pesa number | Enter `12345` | "must be a Kenyan mobile number" |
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
| TC-36 | Model health | Open Model health | Accuracy, Precision, Recall, ROC-AUC; Precision@5/10, Recall@10, hit rate; model contest; confusion matrix |
| TC-37 | Customer page | Customers → open one | Profile, orders, risk badge + reasons, send code, code history |

### 3.3 Non-functional

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| TC-38 | AI off, shop still works | Stop the AI server; open the home page as a customer | "Popular right now": best sellers within ~3 s; no error page |
| TC-39 | Passwords and tokens are safe | Look at MySQL `users`; open the browser's cookies | Only `$2a$10$` BCrypt hashes; `dw_token` is http-only (not readable from JavaScript) |
| TC-40 | AI key required | `curl http://127.0.0.1:8002/predict-churn` without `X-API-Key` | 401 `{error, message, status}` |

## 4. Results

| Suite | Date | Result |
|---|---|---|
| Java (`pnpm test:api`) | 23 Nov 2026 | ✅ 14 / 14 passed (BUILD SUCCESS) |
| Python (`pnpm ml:test`) | 23 Nov 2026 | ✅ 50 / 50 passed |
| Manual TC-01 … TC-40 | rehearsal | to be recorded in the demo rehearsal |
