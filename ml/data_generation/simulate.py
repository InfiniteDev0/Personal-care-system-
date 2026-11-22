"""
A year in the life of every practice customer.

Each day we roll a dice: does this customer visit today? (busy customers roll more
often; faders roll less and less as they drift away, and stop at the cut-off).
A visit is a "session":
  1. a bottle they bought earlier may have RUN OUT -> they come back for it (restock)
  2. maybe a search
  3. a few product views, picked by their skin, hair, concerns and favourite departments
  4. maybe a heart (wishlist), maybe something in the bag, second thoughts
  5. sometimes an order, paid by M-Pesa, card or cash on delivery

Clicks look exactly like the real app's: VIEW and SEARCH come from the website pages,
ADD_TO_CART / REMOVE_FROM_CART / WISHLIST / PURCHASE come from the Java API (page "/api").
"""
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal

import numpy as np
from bson import ObjectId

from . import config
from .personas import LASTS_DAYS, fit

# The local hour people shop at (evenings and lunchtime are busiest)
SHOP_HOURS = np.array([0.5, 0.3, 0.2, 0.2, 0.3, 0.6, 1.4, 2.2, 2.4, 2.3, 2.4, 2.8, 3.6, 3.4, 2.7, 2.5, 2.7, 3.2,
                       4.2, 5.4, 5.8, 5.2, 3.8, 1.6])
SHOP_HOURS = SHOP_HOURS / SHOP_HOURS.sum()

REVIEW_TEXT = {
    "skin": {
        5: [("Holy grail", "My skin has never looked this good. Calm, bright and even."),
            ("Repurchasing forever", "Already on my second bottle. A little goes a long way."),
            ("Love the texture", "Sinks in fast, no stickiness, sits well under sunscreen."),
            ("Worth every shilling", "Saw a real difference in about two weeks.")],
        4: [("Really nice", "Works well. I just wish the bottle was bigger."),
            ("Good buy", "Gentle and effective, and delivery was quick."),
            ("Happy with it", "Does what it says. The scent is a bit strong for me.")],
        3: [("It's okay", "Pleasant to use but I didn't see a big change."),
            ("Decent", "Good, though a bit pricey for the size.")],
        2: [("Not for my skin", "Broke me out a little. Might suit someone else."),
            ("Meh", "Expected more after all the good reviews.")],
        1: [("Didn't work for me", "Stung and left my skin red. Had to stop using it.")],
    },
    "hair": {
        5: [("My curls are thriving", "Soft, defined and no frizz even on humid days."),
            ("Best wash day ever", "Detangling takes half the time now."),
            ("Hair feels amazing", "Moisturised for days. Smells lovely too.")],
        4: [("Really good", "Works well, I use a little less than they suggest."),
            ("Nice product", "Good slip and a light hold. Will buy again.")],
        3: [("It's fine", "Does the job but nothing special for my hair type."),
            ("Average", "A bit heavy for my hair, okay on wash day.")],
        2: [("Not for me", "Left my hair feeling coated."),
            ("Disappointed", "Didn't help with the dryness at all.")],
        1: [("Sent it back", "Made my scalp itchy.")],
    },
    "scent": {
        5: [("Get compliments daily", "Lasts all day and people keep asking what I'm wearing."),
            ("Beautiful scent", "Fresh, warm and not overpowering. Perfect for the office.")],
        4: [("Lovely", "Smells great, fades a little by the evening."),
            ("Nice gift", "Bought it as a gift and they loved it.")],
        3: [("Okay", "Nice, but it smells different on my skin."),
            ("Fine", "Pleasant but doesn't last very long.")],
        2: [("Too strong", "Gave me a headache.")],
        1: [("Not as described", "Smells nothing like the description.")],
    },
}


@dataclass
class Order:
    user: object
    created: datetime
    device: str
    session_id: str
    lines: list                     # (product, variant, qty)
    id: int | None = None
    status: str = "PAID"
    method: str = "MPESA"
    pay_status: str = "SUCCEEDED"
    paid_at: datetime | None = None
    updated: datetime | None = None   # last status change
    last4: str | None = None
    reference: str = ""
    events: list = field(default_factory=list)   # PURCHASE events waiting for the real order id


@dataclass
class World:
    events: list = field(default_factory=list)
    orders: list = field(default_factory=list)
    wishlists: dict = field(default_factory=dict)     # (user_id, product_id) -> datetime
    carts: dict = field(default_factory=dict)         # user_id -> [(product, variant, qty, when)]
    reviews: list = field(default_factory=list)
    last_login: dict = field(default_factory=dict)    # user_id -> datetime
    device_seen: dict = field(default_factory=dict)   # device_id -> [first, last]
    restocks: int = 0                                 # orders that re-bought something that ran out


def product_weights(c, products, price_z) -> np.ndarray:
    """How likely this customer is to look at each product (fit + price appetite)."""
    w = np.array([np.exp(0.9 * fit(c, p)) for p in products])
    for i, p in enumerate(products):
        if p.category == "mens-grooming" and c.gender == "FEMALE":
            w[i] *= 0.15                               # the odd gift for someone else
    w *= np.exp(0.6 * c.params["price"] * price_z)
    return w / w.sum()


def activity(c, day: date, cutoff: date) -> float:
    """How lively this customer is on a given day (1 = normal)."""
    m = 1.0
    if (day - c.signup.date()).days < 14:
        m *= 1.6                                       # excited new customer
    if day.month in (11, 12):
        m *= 1.25                                      # gifts and holiday shopping
    elif day.month == 1:
        m *= 0.8                                       # "January is long"
    if day.weekday() == 4 or (day.day >= 25 or day.day <= 2):
        m *= 1.15                                      # Fridays and payday week
    if c.persona.fader:
        if day >= cutoff:
            return 0.5 * m if c.persona.comes_back else 0.0   # gone (or a surprise comeback)
        start = cutoff - timedelta(days=c.persona.fade_start_days_before_cutoff)
        if day >= start:
            left = (cutoff - day).days / max(1, (cutoff - start).days)
            m *= 0.06 + 0.94 * left                    # slowly fading out
    return m


def pick_variant(p, c, rng):
    """Most people buy the smallest size; enthusiasts and loyal fans size up more often."""
    if len(p.variants) == 1:
        return p.variants[0]
    bigger = 0.45 if c.persona.segment in ("devoted", "enthusiast") else 0.18
    return p.variants[1] if rng.random() < bigger else p.variants[0]


def event(c, sid, typ, device, when, page, product=None, query=None):
    return {"userId": c.id, "sessionId": sid, "type": typ, "device": device, "timestamp": when,
            "productId": ObjectId(product.id) if product else None,
            "category": product.category if product else None, "query": query, "orderId": None, "page": page}


def search_text(rng, p) -> str:
    """What someone types when looking for a product like p."""
    roll = rng.random()
    if roll < 0.4 and p.ingredients:
        return str(rng.choice(p.ingredients)).lower()
    if roll < 0.75 and p.concerns:
        return str(rng.choice(p.concerns)).replace("-", " ")
    return p.sub.replace("-", " ")


def simulate(customers, products, price_z, rng, today: date, cutoff: date, end: datetime) -> World:
    world = World()
    for c in customers:
        weights = product_weights(c, products, price_z)
        owned = {}                                     # product id -> (product, variant, runs out on, comes back?)
        rate_per_day = c.params["visits"] / 7.0
        n = 1
        _session(c, f"{config.SESSION_PREFIX}{c.id}-{n}", c.signup, products, weights, owned, rng, world, end)
        day = c.signup.date() + timedelta(days=1)
        while day <= end.date():
            if rng.random() < min(0.95, rate_per_day * activity(c, day, cutoff)):
                hour = float(rng.choice(24, p=SHOP_HOURS)) + float(rng.random())
                start = datetime(day.year, day.month, day.day) + timedelta(hours=hour - config.LOCAL_UTC_OFFSET_HOURS)
                if c.signup < start < end:
                    n += 1
                    _session(c, f"{config.SESSION_PREFIX}{c.id}-{n}", start, products, weights, owned, rng, world, end)
            day += timedelta(days=1)
    _finish_orders(world, rng, end)
    _make_reviews(world, rng, end)
    return world


def _session(c, sid, t, products, weights, owned, rng, world: World, end: datetime):
    device = c.devices[0] if len(c.devices) == 1 or rng.random() < 0.6 else c.devices[int(rng.integers(len(c.devices)))]
    seen = world.device_seen.setdefault(device.device_id, [t, t])
    seen[1] = t
    world.last_login[c.id] = t
    bag, restocked = [], False

    def view(p):
        nonlocal t
        world.events.append(event(c, sid, "VIEW", device.type, t, f"/products/{p.slug}", p))
        t += timedelta(seconds=float(rng.uniform(15, 140)))

    def add(p, v, qty=1):
        nonlocal t
        bag.append((p, v, qty))
        world.events.append(event(c, sid, "ADD_TO_CART", device.type, t, "/api", p))
        t += timedelta(seconds=float(rng.uniform(5, 40)))

    # 1. Restock: something they use every day has run out
    for pid, (p, v, runs_out, comes_back) in list(owned.items()):
        if t < runs_out:
            continue
        if not comes_back:
            del owned[pid]                             # used it up and moved on to something else
        elif len(bag) < c.params["max_items"]:
            view(p)
            add(p, v)
            restocked = True

    # 2. Maybe a search for something they like
    if rng.random() < 0.3:
        q = search_text(rng, products[int(rng.choice(len(products), p=weights))])
        world.events.append(event(c, sid, "SEARCH", device.type, t, f"/search?q={q.replace(' ', '+')}", query=q))
        t += timedelta(seconds=float(rng.uniform(5, 30)))

    # 3-4. Browse
    n_views = 1 + int(rng.poisson(3.4 if c.persona.segment != "enthusiast" else 4.8))
    for idx in rng.choice(len(products), size=n_views, p=weights):
        p = products[int(idx)]
        view(p)
        if rng.random() < 0.05 and (c.id, p.id) not in world.wishlists:
            world.wishlists[(c.id, p.id)] = t
            world.events.append(event(c, sid, "WISHLIST", device.type, t, "/api", p))
        if any(line[0].id == p.id for line in bag):
            continue
        cart_p = c.params["cart"] * (1.8 if fit(c, p) >= 1.5 else 0.6)
        if len(bag) < c.params["max_items"] and rng.random() < cart_p:
            add(p, pick_variant(p, c, rng), 2 if c.persona.segment == "enthusiast" and rng.random() < 0.12 else 1)

    for line in list(bag):                                    # second thoughts
        if rng.random() < 0.15:
            bag.remove(line)
            world.events.append(event(c, sid, "REMOVE_FROM_CART", device.type, t, "/api", line[0]))
            t += timedelta(seconds=float(rng.uniform(5, 30)))

    # 5. Checkout (a restock visit nearly always ends in an order)
    if not bag or t >= end:
        return
    if rng.random() < (0.85 if restocked else c.params["buy"]):
        t += timedelta(seconds=float(rng.uniform(60, 300)))   # checkout takes a few minutes
        if t >= end:
            return
        order = Order(c, t, device.type, sid, list(bag))
        for p, v, qty in bag:
            purchase = event(c, sid, "PURCHASE", device.type, t, "/api", p)
            order.events.append(purchase)
            world.events.append(purchase)
            lo, hi = LASTS_DAYS.get(p.sub, (45, 75))
            days = float(rng.uniform(lo, hi)) * (1 + 0.6 * v.rank) * qty
            # decided now, once: when this runs out, will they come back for the same one?
            owned[p.id] = (p, v, t + timedelta(days=days), bool(rng.random() < c.params["restock"]))
        world.orders.append(order)
        world.restocks += restocked
        world.carts.pop(c.id, None)
    else:
        world.carts[c.id] = [(p, v, q, t) for p, v, q in bag]  # left in the bag


def _finish_orders(world: World, rng, end: datetime):
    """Order status follows the order's age; a few are cancelled or refunded. Payments follow the shop's rules."""
    world.carts = {u: lines for u, lines in world.carts.items() if lines[-1][3] >= end - timedelta(days=10)}
    used_refs = set()
    for o in world.orders:
        age = (end - o.created).total_seconds() / 86400
        roll = rng.random()
        if age > 3 and roll < 0.035:
            o.status = "CANCELLED"
        elif age > 12 and roll < 0.055:
            o.status = "REFUNDED"
        elif age < 1:
            o.status = "PAID"
        elif age < 3:
            o.status = "PROCESSING" if rng.random() < 0.7 else "SHIPPED"
        elif age < 6:
            o.status = "SHIPPED" if rng.random() < 0.6 else "DELIVERED"
        else:
            o.status = "DELIVERED"

        o.method = str(rng.choice(["MPESA", "CARD", "CASH_ON_DELIVERY"], p=[0.62, 0.24, 0.14]))
        o.last4 = str(rng.choice(["4242", "1881", "0005", "4444", "5100", "8431", "2290"])) if o.method == "CARD" else None
        prefix = {"MPESA": "SIM", "CARD": "SIM-CARD-", "CASH_ON_DELIVERY": "SIM-COD-"}[o.method]
        while not o.reference or o.reference in used_refs:
            o.reference = prefix + "".join(f"{b:02X}" for b in rng.integers(0, 256, size=5))
        used_refs.add(o.reference)

        delivered_on = o.created + timedelta(days=float(rng.uniform(2, 5)))
        o.updated = o.created if o.status == "PAID" else min(o.created + timedelta(days=min(age, float(rng.uniform(1, 5)))), end)
        if o.method == "CASH_ON_DELIVERY":
            # cash is collected by the courier on delivery; cancelled before that = never paid
            if o.status in ("DELIVERED", "REFUNDED"):
                o.pay_status, o.paid_at = ("REFUNDED" if o.status == "REFUNDED" else "SUCCEEDED"), min(delivered_on, end)
            else:
                o.pay_status = "FAILED" if o.status == "CANCELLED" else "PENDING"
        else:
            o.pay_status = "REFUNDED" if o.status in ("CANCELLED", "REFUNDED") else "SUCCEEDED"
            o.paid_at = o.created


def _review_group(p) -> str:
    if p.category == "fragrance":
        return "scent"
    if p.category == "haircare" or p.sub == "beard-care":
        return "hair"
    return "skin"


def _make_reviews(world: World, rng, end: datetime):
    """About 1 in 6 delivered products gets a review; products that suit the customer get more stars."""
    done = set()
    for o in world.orders:
        if o.status != "DELIVERED":
            continue
        c = o.user
        for p, _v, _q in o.lines:
            if (c.id, p.id) in done or rng.random() > 0.17:
                continue
            when = o.created + timedelta(days=float(rng.uniform(7, 25)))
            if when >= end:
                continue
            done.add((c.id, p.id))
            pool = [5, 5, 5, 4, 4, 3] if fit(c, p) >= 1.5 else [5, 4, 4, 3, 3, 2, 1]
            rating = int(rng.choice(pool))
            options = REVIEW_TEXT[_review_group(p)][rating]
            title, comment = options[int(rng.integers(len(options)))]
            first, *rest = c.name.split(" ")
            world.reviews.append({
                "productId": ObjectId(p.id), "userId": c.id, "userName": f"{first} {rest[-1][0]}." if rest else first,
                "skinType": c.skin.lower() if c.profile_filled else None, "rating": rating, "title": title,
                "comment": comment, "verifiedPurchase": True, "createdAt": when})


def money(x) -> Decimal:
    return Decimal(x).quantize(Decimal("0.01"))


def order_totals(o: Order):
    """subtotal, delivery, total: the same rules as the Java Pricing class."""
    subtotal = money(sum(v.price * q for _p, v, q in o.lines))
    shipping = Decimal("0.00") if subtotal >= config.FREE_DELIVERY_FROM else config.DELIVERY_FEE
    return subtotal, shipping, money(subtotal + shipping)
