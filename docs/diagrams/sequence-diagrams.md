# Dewlane: Sequence diagrams

The five flows the live demo shows, step by step. Names match the code: `lib/actions/*.ts` (Next.js Server
Actions), `*Controller` / `*Service` (Spring Boot), `api/main.py` (FastAPI).

## SD1. Customer logs in

```mermaid
sequenceDiagram
    autonumber
    actor U as Customer
    participant B as Browser
    participant N as Next.js server<br/>(lib/actions/auth.ts)
    participant J as Spring Boot<br/>AuthController / AuthService
    participant DS as DeviceService
    participant M as MySQL

    U->>B: types email + password, presses "Sign in"
    B->>N: Server Action login(form) + cookie dw_device
    N->>J: POST /api/auth/login {email, password}<br/>User-Agent, X-Device-Id
    J->>M: SELECT user BY email
    M-->>J: user row (BCrypt hash, role, active)
    J->>J: BCrypt.matches(password, hash)
    alt wrong password or switched-off account
        J-->>N: 401 {error, message: "Invalid email or password", status}
        N-->>B: the form shows the message
    else correct
        J->>DS: remember this device (type from User-Agent)
        DS->>M: INSERT / UPDATE user_devices
        J->>J: JwtService.issue(id, email, role)<br/>(HMAC-signed with JWT_SECRET, valid 24 h)
        J-->>N: 200 {token, user}
        N->>N: set http-only cookie dw_token (the browser cannot read it)
        N-->>B: redirect to the page the customer came from
    end
```

## SD2. "Recommended for you" on the home page

```mermaid
sequenceDiagram
    autonumber
    actor U as Customer
    participant N as Next.js server<br/>app/(shop)/page.tsx
    participant J as Spring Boot<br/>RecommendationService
    participant C as MlClient
    participant P as FastAPI<br/>/get-recommendations
    participant DB as MySQL + MongoDB

    U->>N: opens http://localhost:3001/
    N->>J: GET /api/recommendations?k=8 (Bearer JWT)
    J->>C: recommendations(userId, 12)
    alt AI resting after a recent failure (30 s)
        C-->>J: Optional.empty (no call made)
    else
        C->>P: POST /get-recommendations {user_id, k} + X-Dewlane-Auth<br/>(1 s to connect, 2 s to answer)
        P->>DB: this customer's latest clicks, orders, profile
        P->>P: hybrid score = 0.35 collaborative + 0.15 content<br/>+ 0.40 profile + 0.10 popularity<br/>remove owned, hidden, sold out
        P-->>C: items [{product_id, score, because_product_id}]
        C-->>J: Optional.of(items)
    end
    alt AI answered
        J->>DB: load the products (MongoDB), keep LIVE ones
        J-->>N: {personal: true, items: [{product, becauseName}]}
    else no answer
        J->>DB: best sellers (MongoDB)
        J-->>N: {personal: false, items}
    end
    N-->>U: carousel "Recommended for you" (each link has ?ref=rec&pos=N)
    N->>J: POST /api/events RECOMMENDATION_VIEW (source home)
    U->>N: clicks a recommended product
    N->>J: POST /api/events RECOMMENDATION_CLICK (position N)
```

## SD3. Checkout (two databases, all or nothing)

```mermaid
sequenceDiagram
    autonumber
    actor U as Customer
    participant N as Next.js server<br/>lib/actions/shop.ts
    participant J as Spring Boot<br/>CheckoutService
    participant G as MongoDB<br/>(StockService)
    participant W as OrderWriter<br/>@Transactional
    participant M as MySQL

    U->>N: fills address, picks M-Pesa / card / cash, code (optional), "Place order"
    N->>J: POST /api/orders/checkout (Bearer JWT, X-Session-Id)
    J->>M: read the bag (cart_items)
    J->>G: read the products, price every size (Pricing)
    J->>M: check the retention code (SENT, not expired, this customer)
    J->>J: subtotal − code discount + delivery (free from KES 3,000)
    J->>G: for each size: $inc stock −qty ONLY IF stock ≥ qty
    alt a size ran out
        G-->>J: not matched
        J->>G: give back the sizes already taken
        J-->>N: 409 "Sorry, … just sold out (or not enough left)"
    else all taken
        J->>W: place(order)
        W->>M: BEGIN · INSERT orders, order_items (snapshots), payments<br/>· mark code REDEEMED · DELETE cart_items · COMMIT
        alt MySQL fails
            W-->>J: exception (rolled back)
            J->>G: give the stock back
            J-->>N: 500 {error, message, status}
        else saved
            J->>G: log PURCHASE clicks
            J-->>N: 201 {orderNumber DW-2026-00xxxx, status, payment}
            N-->>U: order confirmation page
        end
    end
```

## SD4. The admin rescores churn and sends retention codes

```mermaid
sequenceDiagram
    autonumber
    actor A as Administrator
    participant N as Next.js server<br/>/admin/churn
    participant J as Spring Boot<br/>ChurnService / RetentionService
    participant P as FastAPI
    participant M as MySQL

    Note over J: also runs by itself when the latest scores are older than 6 h (checked hourly)
    A->>N: presses "Rescore now"
    N->>J: POST /api/admin/churn/run (admin JWT)
    J->>P: POST /refresh (re-read the shop, rescore)
    J->>P: POST /predict-churn {} (everyone with an order)
    P-->>J: [{user_id, probability, risk_level, reasons[3]}]
    J->>M: INSERT churn_predictions (one shared predicted_at,<br/>readable reasons in top_factors), delete runs older than 30 days
    opt auto win-back is on
        J->>M: customers HIGH now but not in the run before: one CARE- code each (no sender)
    end
    J-->>N: "Scored 453 customers: 141 high, 91 medium, 221 low risk"
    A->>N: opens the HIGH tab, ticks customers, 15% off, 14 days, "Send"
    N->>J: POST /api/admin/offers {userIds, percentOff, validDays, message}
    loop each customer
        J->>M: skip if not a customer, switched off, or a code is already waiting
        J->>M: INSERT retention_offers (CARE-XXXXXXXX, SENT, expires, churn_prediction_id)
    end
    J-->>N: {sent: [{name, code}], skipped: [{why}]}
    N-->>A: toast "Sent 5 codes"
    Note over N,M: Next time that customer opens the shop, GET /api/user/offers shows the banner<br/>and checkout fills in the code (SD3). An hourly job marks unused codes EXPIRED.
```

## SD5. Model Health page

```mermaid
sequenceDiagram
    autonumber
    actor A as Administrator
    participant N as Next.js server<br/>/admin/models
    participant J as Spring Boot<br/>ModelHealthService
    participant P as FastAPI
    participant M as MySQL

    A->>N: opens Model health
    N->>J: GET /api/admin/models (admin JWT)
    J->>P: GET /health (models loaded? data date?)
    opt models loaded
        J->>P: GET /model-metrics (full scorecards)
    end
    J->>M: SELECT model_metrics (saved by pnpm ml:train)
    J->>M: latest churn run, retention code results
    alt AI server off
        J-->>N: server DOWN + the saved scores from MySQL
    else
        J-->>N: server UP + Accuracy, Precision, Recall, ROC-AUC,<br/>Precision@5/10, Recall@10, Hit rate, blend, cold start
    end
    N-->>A: scorecards, model contest, confusion matrix, charts with "Show as table"
```
