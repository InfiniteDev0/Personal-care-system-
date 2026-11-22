"""
Reads the real catalogue from MongoDB, so every practice order uses products,
sizes (SKUs) and prices that really exist in the shop.
"""
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

import numpy as np


@dataclass
class Variant:
    sku: str
    label: str        # "30 ml"
    price: Decimal    # after the product's discount, like Java's Pricing.unitPrice
    stock: int
    rank: int         # 0 = smallest size, 1 = next size up...


@dataclass
class Product:
    id: str
    name: str
    slug: str
    category: str     # skincare | haircare | body-bath | fragrance | mens-grooming
    sub: str          # serums, shampoo...
    skin_types: list  # lower case, e.g. ["oily", "combination"]; empty = any skin
    hair_types: list  # lower case, e.g. ["curly", "coily"]; empty = any hair
    concerns: list    # e.g. ["acne", "dark-spots"]
    ingredients: list
    variants: list = field(default_factory=list)

    @property
    def price(self) -> Decimal:
        """The smallest size's price (what the shop card shows)."""
        return self.variants[0].price


def _money(x) -> Decimal:
    return Decimal(x).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def load(db) -> list[Product]:
    products = []
    for p in db.products.find({"status": "LIVE"}).sort("_id", 1):
        discount = int(p.get("discountPercent") or 0)
        sized = sorted(p["variants"], key=lambda v: Decimal(str(v["price"].to_decimal())))
        variants = [
            Variant(v["sku"], v.get("label", ""), _money(Decimal(str(v["price"].to_decimal())) * (100 - discount) / 100),
                    int(v.get("stock", 0)), rank)
            for rank, v in enumerate(sized)
        ]
        products.append(Product(
            str(p["_id"]), p["name"], p["slug"], p["category"], p["subCategory"],
            [s.lower() for s in p.get("skinTypes", [])], [h.lower() for h in p.get("hairTypes", [])],
            list(p.get("concerns", [])), list(p.get("keyIngredients", [])), variants))
    if not products:
        raise SystemExit("No LIVE products in MongoDB. Run pnpm db:mongo first.")
    return products


def log_price_z(products: list[Product]) -> np.ndarray:
    """How pricey each product is compared with the rest (0 = average, +1 = pricier)."""
    logp = np.log([float(p.price) for p in products])
    return (logp - logp.mean()) / logp.std()
