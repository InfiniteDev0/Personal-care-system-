"""
The smart waiter's taste memory: "Recommended For You" and "You may also like".

Four ways to score a product for a customer, then one blend:

  popularity      what sells most (the baseline every model must beat)
  collaborative   item-to-item: two products are "neighbours" when the SAME customers touch both
                  (cosine similarity on the customer x product table)
  content         two products are neighbours when they are ALIKE: department, type, skin and hair
                  types, concerns, key ingredients, flags, and a similar price. Works for brand-new
                  products nobody has clicked yet.
  profile         how well a product suits the customer's own profile: skin type, hair type,
                  concerns and the departments they ticked (personal care's special ingredient)
  hybrid          a weighted blend of all four, plus the shop rules: never suggest something the
                  customer already bought, nothing hidden or sold out.

A customer's history is a dict {product_id: strength}. Strength adds up every signal with a weight
(view 1, wishlist 3, bag 4, purchase 5) and is squashed with log(1 + x), so ten views of one
product don't drown out everything else.
"""
from dataclasses import dataclass, field

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .data_loader import PAID_STATUSES

WEIGHTS = {"VIEW": 1.0, "WISHLIST": 3.0, "ADD_TO_CART": 4.0, "PURCHASE": 5.0}
# The starting blend; training picks the best one on a practice test and saves it INSIDE the model
BLEND = {"collaborative": 0.45, "content": 0.2, "profile": 0.25, "popularity": 0.1}
MIN_HISTORY = 3          # fewer signals than this = "cold start": lean on the profile + popularity
METHODS = ("popularity", "collaborative", "content", "profile", "hybrid")


# ---- 1. from raw records to (customer, product, strength) ----------------------------------

def interactions(data: dict, before: pd.Timestamp | None = None) -> pd.DataFrame:
    """Every signal before `before`, weighted and summed per customer and product."""
    ev = data["events"]
    ev = ev[ev["type"].isin(["VIEW", "WISHLIST", "ADD_TO_CART"]) & ev["product_id"].notna() & ev["user_id"].notna()]
    oi = data["order_items"]
    oi = oi[oi["status"].isin(PAID_STATUSES)]
    if before is not None:
        ev, oi = ev[ev["timestamp"] < before], oi[oi["created_at"] < before]
    signals = pd.concat([
        pd.DataFrame({"user_id": ev["user_id"], "product_id": ev["product_id"], "weight": ev["type"].map(WEIGHTS)}),
        pd.DataFrame({"user_id": oi["user_id"], "product_id": oi["product_id"], "weight": WEIGHTS["PURCHASE"]}),
    ])
    if signals.empty:
        return pd.DataFrame(columns=["user_id", "product_id", "weight", "strength"])
    out = signals.groupby(["user_id", "product_id"], as_index=False)["weight"].sum()
    out["user_id"] = out["user_id"].astype(int)
    out["strength"] = np.log1p(out["weight"])
    return out


def bought(data: dict, before: pd.Timestamp | None = None) -> dict[int, set]:
    """Who already owns what (paid orders only)."""
    oi = data["order_items"]
    oi = oi[oi["status"].isin(PAID_STATUSES)]
    if before is not None:
        oi = oi[oi["created_at"] < before]
    return {int(u): s for u, s in oi.groupby("user_id")["product_id"].agg(set).items()}


def profiles(customers: pd.DataFrame) -> dict[int, dict]:
    """Every customer's skin, hair, concerns and favourite departments (from their account)."""
    out = {}
    for r in customers.itertuples():
        out[int(r.user_id)] = {"skin": r.skin_type, "hair": r.hair_type, "concerns": list(r.concerns or []),
                               "preferred": list(r.preferred_categories or [])}
    return out


def _scale(v: np.ndarray) -> np.ndarray:
    """Squash scores to 0-1 so the sources can be blended fairly."""
    top = v.max() if len(v) else 0
    return v / top if top > 0 else v


def _words(p) -> str:
    """One product as a bag of words for TF-IDF (multi-word values joined with _)."""
    tok = lambda xs, pre="": " ".join(pre + str(x).lower().replace(" ", "_").replace("-", "_") for x in xs)
    return " ".join([
        "dept_" + p["category"].replace("-", "_"), ("type_" + p["sub_category"].replace("-", "_") + " ") * 2,
        tok(p["skin_types"], "skin_"), tok(p["hair_types"], "hair_"), tok(p["concerns"], "concern_"),
        tok(p["ingredients"]), tok(p["flags"], "flag_"), tok(p["tags"]),
    ])


# ---- 2. the model ----------------------------------------------------------------------------

@dataclass
class Recommender:
    product_ids: list = field(default_factory=list)
    meta: pd.DataFrame | None = None            # name, category, skin/hair types, concerns, price, stock, status
    cf_sim: np.ndarray | None = None            # product x product, "touched by the same people"
    content_sim: np.ndarray | None = None       # product x product, "alike"
    popularity: np.ndarray | None = None        # 0-1 per product
    histories: dict = field(default_factory=dict)   # user_id -> {product_id: strength} at training time
    owned: dict = field(default_factory=dict)        # user_id -> set of bought product_ids
    profiles: dict = field(default_factory=dict)     # user_id -> profile at training time
    blend: dict = field(default_factory=lambda: dict(BLEND))   # how much each source counts

    # ---- learning -----------------------------------------------------------------------------
    def fit(self, products: pd.DataFrame, inter: pd.DataFrame, owned: dict | None = None,
            profiles: dict | None = None):
        products = products.reset_index(drop=True)
        self.product_ids = products["product_id"].tolist()
        self.meta = products.set_index("product_id")[
            ["name", "category", "sub_category", "skin_types", "hair_types", "concerns", "price", "stock", "status"]]
        idx = {p: i for i, p in enumerate(self.product_ids)}
        inter = inter[inter["product_id"].isin(idx)]

        # the customer x product table (rows = customers, columns = products)
        users = sorted(inter["user_id"].unique())
        uidx = {u: i for i, u in enumerate(users)}
        R = np.zeros((len(users), len(self.product_ids)))
        if len(inter):
            R[inter["user_id"].map(uidx).to_numpy(), inter["product_id"].map(idx).to_numpy()] = inter["strength"]

        # collaborative: compare product COLUMNS. Same customers => similar products.
        self.cf_sim = cosine_similarity(R.T) if len(users) else np.zeros((len(idx), len(idx)))
        np.fill_diagonal(self.cf_sim, 0.0)

        # content: words describing each product (TF-IDF) x how close the prices are
        words = TfidfVectorizer(token_pattern=r"[a-z0-9_]{3,}").fit_transform(products.apply(_words, axis=1))
        logp = np.log(products["price"].to_numpy())
        price_close = np.exp(-np.abs(logp[:, None] - logp[None, :]))   # 1 = same price, falls as they drift apart
        self.content_sim = cosine_similarity(words) * price_close
        np.fill_diagonal(self.content_sim, 0.0)

        self.popularity = _scale(R.sum(axis=0))
        self.histories = {int(u): dict(zip(g["product_id"], g["strength"])) for u, g in inter.groupby("user_id")}
        self.owned = owned or {}
        self.profiles = profiles or {}
        return self

    # ---- helpers ------------------------------------------------------------------------------
    def _vector(self, history: dict) -> np.ndarray:
        v = np.zeros(len(self.product_ids))
        pos = {p: i for i, p in enumerate(self.product_ids)}
        for p, s in history.items():
            if p in pos:
                v[pos[p]] = s
        return v

    def _allowed(self, exclude: set) -> np.ndarray:
        """Only LIVE products with stock, and nothing the customer already owns."""
        ok = (self.meta["status"].to_numpy() == "LIVE") & (self.meta["stock"].to_numpy() > 0)
        return ok & ~np.isin(self.product_ids, list(exclude))

    def profile_scores(self, profile: dict | None) -> np.ndarray:
        """How well each product suits this person's skin, hair, concerns and favourite departments (0-1)."""
        if not profile:
            return np.zeros(len(self.product_ids))
        skin, hair = profile.get("skin"), profile.get("hair")
        concerns, preferred = set(profile.get("concerns") or []), set(profile.get("preferred") or [])
        s = []
        for m in self.meta.itertuples():
            score = 1.0 if m.category in preferred else 0.0
            if skin and m.skin_types:
                score += 1.0 if skin in m.skin_types else -0.5
            if hair and m.hair_types:
                score += 1.0 if hair in m.hair_types else -0.5
            score += 0.7 * len(concerns & set(m.concerns))
            s.append(max(score, 0.0))
        return _scale(np.array(s))

    def scores(self, history: dict, method: str = "hybrid", profile: dict | None = None) -> np.ndarray:
        """A 0-1 score per product for one customer, by one method."""
        v = self._vector(history)
        if method == "popularity":
            return self.popularity.copy()
        if method == "profile":
            return self.profile_scores(profile)
        cf, content = _scale(v @ self.cf_sim), _scale(v @ self.content_sim)
        if method == "collaborative":
            return cf
        if method == "content":
            return content
        prof = self.profile_scores(profile)
        if (v > 0).sum() < MIN_HISTORY:                 # cold start: their profile + what's popular
            return _scale(0.6 * prof + 0.3 * self.popularity + 0.1 * content)
        b = self.blend
        return b["collaborative"] * cf + b["content"] * content + b["profile"] * prof + b["popularity"] * self.popularity

    # ---- what the shop asks for ---------------------------------------------------------------
    def recommend(self, history: dict, exclude: set | None = None, k: int = 10, method: str = "hybrid",
                  profile: dict | None = None, explain: bool = False) -> list:
        """Top-k product ids for one customer (with a 'because you looked at...' if explain=True)."""
        s = self.scores(history, method, profile)
        s = np.where(self._allowed(exclude or set()), s, -1.0)
        top = [i for i in np.argsort(-s, kind="stable")[:k] if s[i] >= 0]
        if not explain:
            return [self.product_ids[i] for i in top]
        v = self._vector(history)
        out = []
        for i in top:
            pull = v * (self.cf_sim[:, i] + self.content_sim[:, i])          # which past product pulled this one up most
            because = self.product_ids[int(pull.argmax())] if pull.max() > 0 else None
            out.append({"product_id": self.product_ids[i], "score": round(float(s[i]), 4), "because": because})
        return out

    def for_user(self, user_id: int, k: int = 10, explain: bool = False) -> list:
        """Recommend from the history and profile saved at training time."""
        return self.recommend(self.histories.get(user_id, {}), self.owned.get(user_id, set()), k,
                              profile=self.profiles.get(user_id), explain=explain)

    def similar(self, product_id: str, k: int = 8, exclude: set | None = None) -> list[dict]:
        """'You may also like' on a product page: half bought-together, half alike."""
        if product_id not in self.meta.index:
            return []
        i = self.product_ids.index(product_id)
        s = 0.5 * _scale(self.cf_sim[i]) + 0.5 * _scale(self.content_sim[i])
        s = np.where(self._allowed({product_id} | (exclude or set())), s, -1.0)
        return [{"product_id": self.product_ids[j], "score": round(float(s[j]), 4)}
                for j in np.argsort(-s, kind="stable")[:k] if s[j] >= 0]
