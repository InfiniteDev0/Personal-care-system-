# Dewlane User Guide

**Dewlane, "Care, made personal."** An online personal care store (Skincare, Haircare, Body & Bath,
Fragrance, Men's Grooming) that learns what suits each customer and helps the shop keep its customers.

This guide explains how to **use** Dewlane: first as a shopper, then as the store administrator.
How to install and change the code is in the [Developer's Guide](developer-guide.md).

---

## 1. Getting started

### 1.1 Opening Dewlane
Dewlane runs on the computer it is installed on. Once it is started (`pnpm dev`, see the Developer's Guide
section 3), open a web browser (Edge, Chrome or Firefox) and go to:

| Portal | Address |
|---|---|
| Shop (customers) | http://localhost:3001 |
| Admin (store manager) | http://localhost:3001/admin |

The shop works on a phone, tablet or computer: the layout adapts to the screen.

### 1.2 Demo accounts

| Role | Email | Password | About |
|---|---|---|---|
| Administrator | `admin@dewlane.local` | `DewAdmin#2026` | runs the store |
| Customer | `wanjiru@dewlane.local` | `Wanjiru#Dew26` | combination skin, curly hair |
| Customer | `aisha@dewlane.local` | `Aisha#Dew26` | dry skin, coily hair |

There are also 500 practice customers (emails ending in `@example.com`, `.org` or `.net`) with a year of
shopping history. Their shared password is set by whoever installed Dewlane (`GEN_CUSTOMER_PASSWORD`).

### 1.3 Money, delivery and payment
- Prices are in **Kenyan shillings (KES)**. Each product comes in one or more **sizes** (e.g. 30 ml, 50 ml),
  each with its own price and stock.
- **Delivery** is KES 250, **free from KES 3,000**.
- Payment is **simulated** (no real money moves): M-Pesa, card or cash on delivery.

---

## 2. Shopping (customer portal)

### 2.1 The page layout
- **Top row:** search box · the **DEWLANE** name (back to the home page) · account · wishlist (heart) · bag.
- **Second row:** *Shop all* and the five departments.
- **Footer:** departments and help links.

![The Dewlane home page](screenshots/shop-01-home.png)

### 2.2 Creating an account
1. Click the **account icon** → **Create an account**.
2. Enter your name, email and a password of **at least 8 characters with a letter and a number**.
3. Optional but recommended: phone, city, gender, date of birth and your **care profile**:
   skin type (dry, oily, combination, sensitive, normal), hair type (straight, wavy, curly, coily),
   concerns (e.g. acne, hydration, frizz) and favourite departments.
   *The care profile lets Dewlane recommend suitable products from your very first visit.*
4. Click **Create my account**. You are logged in straight away.

If the email is already used you will see *"An account with this email already exists"*: log in instead.

### 2.3 Logging in and out
- Click the account icon → enter email and password → **Sign in**.
- Pages that need an account (bag, checkout, wishlist, account) send you to the login page first and bring
  you back afterwards.
- To sign out: account icon → **Sign out**. Your login lasts 24 hours.

### 2.4 Finding products
- **Departments:** click one in the second row (e.g. *Skincare*).
- **Search:** type in the search box (e.g. "niacinamide", "curls") and press Enter.
- **Filters** (left side on a computer, the *Filters* button on a phone):

  | Filter | Choices |
  |---|---|
  | Department | All, or one of the five |
  | Skin type / Hair type | Any, or one type |
  | Concern | Any concern, or one (acne, dark spots, frizz…) |
  | Good to know (tags) | vegan, cruelty-free, fragrance-free, sulfate-free, paraben-free, dermatologist-tested |
  | Price (KES) | minimum and maximum |
  | Sort by | Most popular, Newest, Top rated, Price: low to high / high to low, Best match (when searching) |

  The address bar keeps your filters, so you can bookmark or share a filtered list.
- Badges on product cards: **New**, **Best seller**, a discount, or **Sold out**.

![Filters on the shop page](screenshots/shop-03-filters.png)

### 2.5 A product page
Shows the pictures, the tagline, a **size picker** (each size's price and how many are left), the star
rating, key ingredients, who it suits (skin/hair types, concerns), how to use it, specifications, and
reviews with a star breakdown (*Show all N reviews* opens the rest).
Lower down, **You may also like** suggests similar products, chosen by Dewlane's AI.

![A product page with sizes, stock and ratings](screenshots/shop-04-product.png)

### 2.6 Recommended for you
After you log in, the home page shows **"Recommended for you, <your name>"**: eight products picked for you
by Dewlane AI from what you viewed, saved and bought, what similar customers bought, and your care profile.
- *"Because you liked …"* under a product names the past product that led to it.
- New customers see *"Matched to your skin & hair profile"*.
- Products you already own, sold-out and hidden products are never suggested.
- If the AI is resting, the row shows **Popular right now** (best sellers) so the page is never empty.

![Recommended for you, with "Because you liked …"](screenshots/shop-08-recommended-for-you.png)

### 2.7 Wishlist
Tap the **heart** on any product to save it; tap again to remove it. All saved products are on the
**Wishlist** page (heart icon in the header).

### 2.8 The bag
1. On a product page, choose a **size** and click **Add to bag**. A message confirms it and the bag count goes up.
2. Open the **bag** (bag icon). Change quantities with **−/+** or remove a line.
   - You can't add more than is in stock (*"Only N left of …"*) or more than 20 of one item.
3. The bag shows the subtotal, the delivery fee and how much more you need for **free delivery**.

### 2.9 Checkout
1. In the bag, click **Checkout**.
2. Enter the delivery name, phone, address and city (country is Kenya).
3. Choose how to pay:
   - **M-Pesa:** enter a Kenyan mobile number (07… or 01…, or +254…). A payment prompt is *simulated*;
     the order is **Paid** immediately and only a masked number (`2547****5678`) is kept.
   - **Card:** enter the card's last 4 digits only. The order is **Paid**.
   - **Cash on delivery:** the payment stays **Pending** until the order is delivered.
4. **Discount code (optional):** type a `CARE-…` code. If the store sent you one it is already filled in.
5. Click **Place order**. You see the confirmation with an order number like `DW-2026-003590`.

![Checkout with the M-Pesa option](screenshots/shop-12-checkout.png)

### 2.10 A gift from Dewlane (retention codes)
Sometimes the store sends a thank-you discount. It appears as a banner on the home page:
*"15% off your next order"* with the code and an end date.
- **Copy** the code or click **Use it**: checkout fills it in for you.
- Closing the banner (×) only hides it; the code still works until it ends. One code per order.

![A retention code banner on the home page](screenshots/shop-17-offer-banner.png)

### 2.11 My account
Account icon → **My account**, with three tabs:
- **Overview:** your tenure ("Member for …"), orders, total spent, skin and hair type, recent orders, and
  **Devices you shop from** (each phone or computer you signed in on, with when it was last used).
- **Orders:** every order, newest first. Click one to see its lines, sizes, prices, delivery, discount,
  payment and status (Paid → Processing → Shipped → Delivered; or Cancelled / Refunded).
- **Skin & profile:** change your details and care profile, then **Save**.

### 2.12 Reviews
On the page of a product you bought, write a review (1–5 stars, title, comment). Reviews from buyers show
**Verified purchase**. One review per product: after you post it, the form is replaced by a thank-you.

---

## 3. Running the store (administrator portal)

Go to http://localhost:3001/admin and log in with the **admin** account. Customer accounts are refused here,
and the admin login is separate from the shop login. The menu on the left has seven pages.

### 3.1 Dashboard
The store at a glance:
- **Total sales**, orders, average order and **active users** (customers who visited in the last 30 days),
  each with its 30-day trend.
- **Churn rate:** of the customers who had bought before 60 days ago, the share who have **not ordered since**.
  Next to it, the AI's forecast: how many customers are at **High** and **Medium** risk now.
- **Sales by month** chart (hover a bar for the exact value) and **Top departments** by revenue.
  Every chart has **Show as table**.
- Latest orders and **low-stock** sizes.

![The admin dashboard](screenshots/admin-02-dashboard.png)

### 3.2 Products
- Search by name or SKU, filter by department and status.
- **New product:** name, department, type, description, tagline, ingredients, who it suits, flags and one or
  more **sizes** (label, price, stock; the SKU is made for you, e.g. `DW-SKN-103-30ML`).
  New products start as **Draft** (hidden from the shop). Set the status to **Live** to sell it.
- **Edit** changes prices, details or sizes. **Delete** removes the product with its reviews and photos.
- **Photos** (on a product's page): **Add photos** uploads several at once (JPG, PNG or WebP, up to 8 per
  product); the star makes a photo the **cover**, the one shown on product cards; the bin removes it. Without a
  photo the shop shows the product's illustration. To add many at once, see `database/photos/README.md`
  (`pnpm photos:load`).
- Statuses: **Draft** (hidden) · **Live** (on sale) · **Sold out** (visible, can't be bought) · **Discontinued** (hidden).

### 3.3 Inventory
Every size's stock, lowest first, marked **Out**, **Low** (10 or fewer) or **OK**. Type a new number and
save to change the stock. Filter by department or "at or below N".

### 3.4 Orders
All orders, newest first, filtered by status or searched by order number or customer. On an order:
- Move it forward: **Processing → Shipped → Delivered** (cash on delivery becomes Paid on delivery).
- **Cancel** or **Refund**: the stock goes back on the shelf; a paid payment becomes Refunded.

### 3.5 Customers
Every customer with orders, spend, last order, devices and **churn risk**. Open one to see their full
profile, orders, the AI's risk with its three reasons, any discount codes, and a box to **send a code**.

### 3.6 Churn risk (keep customers from leaving)
The AI estimates, for every customer, the chance they will **not order in the next 60 days**:
**High** (65% or more) · **Medium** (35–65%) · **Low** (under 35%).
1. Click a tab (**High risk**, Medium, Low, Everyone); each shows its count. Search by name, email or city.
2. Each row shows the probability and **"Why the AI thinks so"**, e.g. *"Days since last visit: 120 (typical 12)"*.
3. **Send a retention discount:** tick the customers (or the box at the top for the whole page), choose the
   **discount** (10–30%), how long it is **valid** (7, 14 or 30 days) and an optional message, then click
   **Send code to N customers**. Each customer gets their own `CARE-` code, shown in the **Offer** column.
   Customers who already have a code waiting can't be ticked.
4. **Latest retention codes** (bottom) lists the codes: Waiting, Used, Expired or Cancelled. **Cancel** stops
   a waiting code.
5. **Rescore now** asks the AI to score everyone again (a few seconds). Dewlane also does this by itself
   every 6 hours. If the AI server is off, you get a clear message and the last scores stay on screen.
6. **Auto win-back** (above the latest codes): tick *Send automatically*, choose the discount and how long it
   lasts, and click **Save**. From then on, each scoring run sends a code to every customer who has *just*
   moved into high risk. Customers who stay high risk aren't sent another one; that choice stays yours.
   Those codes say *by auto win-back* in the list.

![Churn risk: reasons per customer, ticks and the send bar](screenshots/admin-10-churn-risk.png)

### 3.7 Model health
How good the two AI models are, with the numbers the project brief asks for:
- **Churn model:** Accuracy, Precision, Recall, F1 and ROC-AUC on customers it never saw; the contest
  against a simple rule and a Random Forest; the confusion matrix; whether "High risk" really churns more;
  the signals it relies on most.
- **Churn model** also shows **PR-AUC** (is the top of the list really leavers?) and the **Brier score** (do the
  risk percentages match what happened? lower is better).
- **Recommender:** Precision@5, Precision@10, Recall@10, hit rate, **NDCG@10** (real buys near the top count more)
  and **shelf coverage**, compared with simpler methods, the blend of methods, and results for brand-new customers.
- **Training history:** one row per training run, so you can see whether a retrain made things better or worse.
- **Retrain models** (top right) retrains both models on everything the shop knows today. It takes about
  15 seconds; the shop keeps using the current models until it's done, then the page shows the new scores.
- **Retention codes:** how many were sent, used and expired, and sales that used a code.
- The AI server's status. If it is off, the page shows the scores saved at the last training.

![Model health](screenshots/admin-13-model-health.png)

---

## 4. Problems and answers

| What you see | What to do |
|---|---|
| "The shop is waking up" or "The shop is taking a breather" | The Java API is not running yet. Start it (`pnpm dev`) and wait a few seconds |
| "Popular right now" instead of "Recommended for you" | The AI server is resting or off; the shop still works. Start `pnpm dev:ml` |
| Churn page: "The AI hasn't scored anyone yet" | Start the AI server, wait 40 seconds or press **Rescore now** |
| "Only N left of …" | Lower the quantity: that is all the stock there is |
| "That discount code can't be used" | It is used, expired, cancelled or belongs to another customer |
| Sent back to the login page | Your login expired after 24 hours; sign in again |
