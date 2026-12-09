# Dewlane: System architecture

Three tiers, as the SRS asks: the **client tier** (a web browser), the **application tier** (the Next.js web
server, the Spring Boot API and the Python AI service) and the **data tier** (MySQL and MongoDB).
The diagrams render on GitHub and in VS Code (Mermaid).

```mermaid
flowchart LR
    subgraph C["Client tier"]
        B["Web browser<br/>customer or admin"]
    end
    subgraph A["Application tier"]
        W["Next.js 16 web server :3001<br/>shop pages /  ·  admin pages /admin<br/>Server Actions, http-only JWT cookie"]
        J["Spring Boot 4.1 REST API :8082<br/>/api/** · JWT + RBAC · MVC"]
        P["Python FastAPI AI service :8002<br/>/predict-churn · /get-recommendations<br/>/similar-items · /model-metrics · /refresh"]
    end
    subgraph D["Data tier"]
        M[("MySQL 'dewlane'<br/>users, devices, bag, wishlist,<br/>orders, payments, churn scores,<br/>retention offers, model metrics")]
        G[("MongoDB 'dewlane'<br/>categories, products,<br/>reviews, clickstream")]
        K[["Model files<br/>churn_model.pkl<br/>recommender.pkl"]]
    end
    B -- "HTTPS pages + form posts<br/>(cookies only, never the token)" --> W
    W -- "REST + JSON<br/>Authorization: Bearer JWT" --> J
    J -- "REST + JSON<br/>signed (HMAC)" --> P
    J -- "JPA / Hibernate" --> M
    J -- "Spring Data MongoDB" --> G
    P -- "read-only<br/>(pandas)" --> M
    P -- "read-only<br/>(pymongo)" --> G
    P -- "joblib load" --> K
```

## Who may talk to whom

| From → To | How | Protection |
|---|---|---|
| Browser → Next.js | pages, form posts (Server Actions) | http-only cookies `dw_token` (shop) and `dw_admin` (admin); `proxy.ts` redirects guests away from private pages |
| Next.js → Java | `lib/api.ts`, **server side only** | `Authorization: Bearer <JWT>`; the browser never sees the API or the token |
| Java → Python | `ml/MlClient`, the only class that calls it | `X-Dewlane-Auth` HMAC signature (the key never travels); 1 s / 2 s time limits for shop pages, then a fallback |
| Java → databases | Spring Data | app user `dewlane_app`, which can only reach the `dewlane` database |
| Python → databases | pandas / pymongo | reads only; never writes shop data |

## Offline jobs

```mermaid
flowchart LR
    G1["pnpm data:generate<br/>(Phase 5)"] -->|500 customers, a year of orders + clicks| DB[("MySQL + MongoDB")]
    DB -->|pnpm ml:train| T["train_churn.py<br/>train_recommender.py"]
    T -->|.pkl files + metrics.json| K[["ml/models"]]
    T -->|scores| MM[("MySQL model_metrics")]
    K -->|loaded at start-up| P["FastAPI :8002"]
    S["Java scheduler<br/>every 6 h"] -->|/refresh + /predict-churn| P
    S -->|snapshot| CP[("MySQL churn_predictions")]
```
