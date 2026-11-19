# Dewlane: Entity-Relationship Diagram

Dewlane stores relational data (accounts, money) in **MySQL** and catalogue/behaviour data in **MongoDB**.
The diagrams render on GitHub and in VS Code (Mermaid).

## 1. MySQL (`dewlane`)

```mermaid
erDiagram
    users ||--o{ user_devices      : "uses"
    users ||--o{ wishlist_items    : "saves"
    users ||--o{ cart_items        : "has in bag"
    users ||--o{ orders            : "places"
    users ||--o{ churn_predictions : "is scored by"
    users ||--o{ retention_offers  : "receives"
    users |o--o{ retention_offers  : "sends (admin)"
    churn_predictions |o--o{ retention_offers : "triggers"
    retention_offers  |o--o{ orders           : "redeemed in"
    orders ||--|{ order_items : "contains"
    orders ||--o{ payments    : "paid by"
    users |o--o{ contact_messages       : "writes"
    users |o--o{ newsletter_subscribers : "joins"

    users {
        BIGINT id PK
        VARCHAR name
        VARCHAR email UK
        CHAR password_hash "BCrypt"
        ENUM role "CUSTOMER | ADMIN"
        VARCHAR phone
        VARCHAR country
        VARCHAR city
        ENUM gender
        DATE date_of_birth
        ENUM skin_type "DRY | OILY | COMBINATION | SENSITIVE | NORMAL"
        ENUM hair_type "STRAIGHT | WAVY | CURLY | COILY"
        JSON concerns
        JSON preferred_categories
        BOOLEAN is_active
        DATETIME created_at "tenure starts here"
        DATETIME last_login_at
    }
    user_devices {
        BIGINT id PK
        BIGINT user_id FK
        VARCHAR device_id
        ENUM device_type "DESKTOP | MOBILE | TABLET"
        VARCHAR os
        VARCHAR browser
        DATETIME first_seen
        DATETIME last_seen
    }
    wishlist_items {
        BIGINT id PK
        BIGINT user_id FK
        CHAR product_id "Mongo products._id"
        DATETIME created_at
    }
    cart_items {
        BIGINT id PK
        BIGINT user_id FK
        CHAR product_id "Mongo products._id"
        VARCHAR sku "size variant"
        INT quantity "1-20"
    }
    orders {
        BIGINT id PK
        VARCHAR order_number UK "DW-2026-000001"
        BIGINT user_id FK
        ENUM status
        DECIMAL subtotal
        DECIMAL discount_amount
        DECIMAL shipping_fee
        DECIMAL total
        CHAR currency "KES"
        BIGINT retention_offer_id FK
        VARCHAR shipping_city
        VARCHAR shipping_country
        ENUM device_type
        DATETIME created_at
    }
    order_items {
        BIGINT id PK
        BIGINT order_id FK
        CHAR product_id
        VARCHAR sku
        VARCHAR product_name "snapshot"
        VARCHAR category
        VARCHAR variant_label "e.g. 50 ml"
        DECIMAL unit_price "snapshot"
        INT quantity
        DECIMAL line_total "generated"
    }
    payments {
        BIGINT id PK
        BIGINT order_id FK
        DECIMAL amount
        ENUM method "MPESA | CARD | CASH_ON_DELIVERY"
        ENUM status
        VARCHAR reference UK
        DATETIME paid_at
    }
    churn_predictions {
        BIGINT id PK
        BIGINT user_id FK
        DECIMAL probability "0-1"
        ENUM risk_level "HIGH | MEDIUM | LOW"
        JSON top_factors
        VARCHAR model_version
        DATETIME predicted_at
    }
    retention_offers {
        BIGINT id PK
        BIGINT user_id FK
        BIGINT churn_prediction_id FK
        BIGINT sent_by FK "admin"
        VARCHAR code UK
        TINYINT percent_off
        ENUM status "SENT | REDEEMED | EXPIRED | CANCELLED"
        DATETIME expires_at
    }
    model_metrics {
        BIGINT id PK
        VARCHAR model_name
        VARCHAR model_version
        VARCHAR metric
        DECIMAL value
        DATETIME recorded_at
    }
    contact_messages {
        BIGINT id PK
        BIGINT user_id FK
        VARCHAR email
        ENUM topic
        VARCHAR message
        ENUM status "NEW | READ"
    }
    newsletter_subscribers {
        BIGINT id PK
        VARCHAR email UK
        BIGINT user_id FK
    }
```

## 2. MongoDB (`dewlane`)

```mermaid
erDiagram
    categories ||--o{ products : "groups"
    products ||--|{ variants : "embeds (sizes)"
    products ||--o{ reviews : "receives"
    products |o--o{ clickstream_events : "is viewed in"

    categories {
        string slug UK "skincare | haircare | body-bath | fragrance | mens-grooming"
        string name
        array subCategories
        int displayOrder
    }
    products {
        ObjectId _id PK
        string slug UK
        string name
        string category
        string subCategory
        decimal basePrice "KES, lowest size"
        string status
        bool isNew
        bool isBestSeller
        array skinTypes
        array hairTypes
        array concerns
        array keyIngredients
        array flags
        object attributes
        object ratings "average, count"
    }
    variants {
        string sku UK "DW-SKN-103-30ML"
        string label "30 ml"
        decimal price
        int stock
        bool isDefault
    }
    reviews {
        ObjectId productId FK
        long userId "MySQL users.id"
        int rating "1-5"
        string skinType
        string comment
    }
    clickstream_events {
        long userId "MySQL users.id or null"
        string sessionId
        string type "VIEW | SEARCH | ADD_TO_CART | ... | PURCHASE"
        ObjectId productId
        string device
        date timestamp
    }
```

## 3. Links across the two databases

| MySQL column | Points at (MongoDB) |
|---|---|
| `wishlist_items.product_id`, `cart_items.product_id`, `order_items.product_id` | `products._id` |
| `cart_items.sku`, `order_items.sku` | `products.variants.sku` |

| MongoDB field | Points at (MySQL) |
|---|---|
| `reviews.userId`, `clickstream_events.userId` | `users.id` |
| `clickstream_events.orderId` | `orders.id` |

These links can't be foreign keys, so the Java service layer checks them before every write.
