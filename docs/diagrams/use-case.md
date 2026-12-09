# Dewlane: Use case diagram

Who uses Dewlane and what each of them can do. A **Customer** can do everything a **Guest** can, plus the
actions that need a login. The **AI service** and the **Scheduler** are system actors: no person drives them.

```mermaid
flowchart LR
    Guest(["👤 Guest"])
    Customer(["👤 Customer"])
    Admin(["👤 Administrator"])
    AI(["⚙ Python AI service"])
    Clock(["⏱ Scheduler"])

    subgraph Shop["Dewlane shop (End-User Portal)"]
        UC1(["Browse by department,<br/>price, skin/hair type, concern, tags"])
        UC2(["Search products"])
        UC3(["View product detail:<br/>sizes, stock, ingredients, ratings"])
        UC4(["Register with a<br/>personal care profile"])
        UC5(["Log in / log out"])
        UC6(["See 'Recommended for you'"])
        UC7(["See 'You may also like'"])
        UC8(["Manage bag"])
        UC9(["Save to wishlist"])
        UC10(["Check out (simulated<br/>M-Pesa, card, cash)"])
        UC11(["Use a retention code"])
        UC12(["View order history"])
        UC13(["Edit profile"])
        UC14(["Write a review"])
    end

    subgraph Office["Dewlane admin (Administrator Portal)"]
        A1(["View dashboard: sales, active users,<br/>churn rate, top departments"])
        A2(["Manage products and sizes"])
        A3(["Manage stock (inventory)"])
        A4(["Manage orders:<br/>status, cancel, refund"])
        A5(["View customers"])
        A6(["View churn risk<br/>High / Medium / Low + reasons"])
        A7(["Filter at-risk customers<br/>and send retention codes"])
        A8(["Rescore churn now"])
        A9(["View model health:<br/>Accuracy, Precision, Recall,<br/>ROC-AUC, Precision@K"])
        A10(["Retrain the models"])
        A11(["Switch auto win-back on / off"])
    end

    Guest --- UC1 & UC2 & UC3 & UC4 & UC5
    Customer --- UC6 & UC8 & UC9 & UC10 & UC12 & UC13 & UC14
    Customer -. "is a" .-> Guest
    UC3 -. "includes" .-> UC7
    UC10 -. "extends" .-> UC11
    Admin --- A1 & A2 & A3 & A4 & A5 & A6 & A7 & A8 & A9 & A10 & A11
    A7 -. "includes" .-> A6
    UC6 --- AI
    UC7 --- AI
    A8 --- AI
    A10 --- AI
    Clock --- A8
    A8 -. "extends" .-> A11
```

## Use case list

| ID | Use case | Actor | Needs login | Main screens |
|---|---|---|---|---|
| UC1 | Browse the catalogue with filters | Guest, Customer | no | `/shop`, `/shop/[department]` |
| UC2 | Search | Guest, Customer | no | `/search?q=` |
| UC3 | View a product | Guest, Customer | no | `/products/[slug]` |
| UC4 | Register (name, email, password, gender, birth date, skin/hair type, concerns, favourite departments) | Guest | no | `/register` |
| UC5 | Log in / log out | Guest, Customer | no | `/login` |
| UC6 | Recommended for you (8 products, with "Because you liked …") | Customer + AI | yes | `/` |
| UC7 | You may also like (similar items) | Guest, Customer + AI | no | `/products/[slug]` |
| UC8 | Manage bag (add size, change quantity, remove) | Customer | yes | `/bag` |
| UC9 | Wishlist (heart) | Customer | yes | `/wishlist` |
| UC10 | Checkout with simulated payment | Customer | yes | `/checkout` |
| UC11 | Use a retention code (prefilled at checkout) | Customer | yes | `/`, `/checkout` |
| UC12 | Order history and order detail | Customer | yes | `/account?tab=orders`, `/orders/[id]` |
| UC13 | Edit profile, see tenure and devices | Customer | yes | `/account` |
| UC14 | Review a product (verified purchase badge) | Customer | yes | `/products/[slug]` |
| A1 | Dashboard | Admin | admin | `/admin` |
| A2 | Add / edit / delete products and their sizes | Admin | admin | `/admin/products` |
| A3 | Inventory: set stock, see low stock | Admin | admin | `/admin/inventory` |
| A4 | Orders: move status, cancel, refund | Admin | admin | `/admin/orders` |
| A5 | Customers: profile, orders, risk | Admin | admin | `/admin/customers` |
| A6 | Churn risk list with reasons | Admin | admin | `/admin/churn` |
| A7 | Send retention discount codes | Admin | admin | `/admin/churn`, customer page |
| A8 | Rescore churn (button, or every 6 hours by the scheduler) | Admin, Scheduler + AI | admin | `/admin/churn` |
| A9 | Model health (with the training history) | Admin | admin | `/admin/models` |
| A10 | Retrain the models (runs in the background, ~15 s) | Admin + AI | admin | `/admin/models` |
| A11 | Auto win-back: after each scoring run, a code for customers who just became high risk | Admin, Scheduler | admin | `/admin/churn` |
