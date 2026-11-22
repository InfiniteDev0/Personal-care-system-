"""
The secret character cards. Every practice customer gets:

  * a SEGMENT:  how often they visit and buy, what they like to spend, and how
                faithfully they come back when a bottle runs out ("restock")
  * a FADER flag: slowly stops coming before the churn cut-off (a future churner);
                  a few of them surprise us and COME BACK afterwards
  * a FOCUS:    the one or two departments they care about most

Their skin type, hair type and concerns are part of their PROFILE (some of it is
saved in the database, like a real sign-up form). The segment, fader flag and focus
are written to ml/data/generated/personas.csv for checking ONLY: they never go into
the database. The AI must discover them from behaviour.
"""
from dataclasses import dataclass

import numpy as np

# How each kind of customer behaves.
#   visits:    shop visits per week
#   cart:      chance to put a viewed product in the bag
#   buy:       chance a visit with a full bag ends in an order
#   price:     + likes pricier products, - hunts cheaper ones
#   max_items: most products in one order
#   restock:   chance to come back for a product once it has run out
SEGMENTS = {
    "devoted":     dict(share=0.22, visits=1.10, cart=0.16, buy=0.62, price=0.0, max_items=3, restock=0.80),
    "enthusiast":  dict(share=0.12, visits=0.60, cart=0.22, buy=0.60, price=1.4, max_items=4, restock=0.45),
    "deal_seeker": dict(share=0.24, visits=0.70, cart=0.12, buy=0.42, price=-1.4, max_items=2, restock=0.50),
    "casual":      dict(share=0.42, visits=0.45, cart=0.13, buy=0.42, price=0.0, max_items=2, restock=0.35),
}

DEPARTMENTS = ["skincare", "haircare", "body-bath", "fragrance", "mens-grooming"]

# Which departments each gender mostly shops (the first focus is picked with these weights)
FOCUS_WEIGHTS = {
    "FEMALE": [0.40, 0.27, 0.17, 0.13, 0.03],
    "MALE":   [0.22, 0.12, 0.10, 0.20, 0.36],
    "OTHER":  [0.30, 0.22, 0.18, 0.18, 0.12],
}

SKIN_TYPES = (["COMBINATION", "OILY", "DRY", "NORMAL", "SENSITIVE"], [0.30, 0.24, 0.18, 0.16, 0.12])
HAIR_TYPES = (["COILY", "CURLY", "WAVY", "STRAIGHT"], [0.42, 0.26, 0.14, 0.18])

# The concerns each skin / hair type usually has (words match the products' "concerns")
SKIN_CONCERNS = {
    "OILY": ["acne", "oiliness", "large-pores", "blemishes"],
    "DRY": ["dryness", "hydration", "rough-texture", "fine-lines"],
    "COMBINATION": ["oiliness", "hydration", "large-pores", "uneven-tone", "blemishes"],
    "SENSITIVE": ["sensitivity", "dryness", "hydration"],
    "NORMAL": ["dullness", "dark-spots", "fine-lines", "sun-protection", "uneven-tone"],
}
HAIR_CONCERNS = {
    "COILY": ["dryness", "breakage", "definition", "tangles"],
    "CURLY": ["frizz", "definition", "dryness"],
    "WAVY": ["frizz", "definition", "damage"],
    "STRAIGHT": ["oily-scalp", "dandruff", "thinning"],
}
GROOMING_CONCERNS = ["razor-burn", "beard-itch"]

# How many days one bottle lasts, by kind of product (the smallest size; bigger sizes last longer)
LASTS_DAYS = {
    "serums": (40, 60), "cleansers": (45, 75), "moisturisers": (45, 70), "sun-care": (40, 60), "masks": (60, 90),
    "shampoo": (35, 60), "conditioner": (40, 65), "treatments": (50, 80), "styling": (40, 70),
    "body-wash": (30, 50), "lotions": (40, 60), "scrubs": (60, 90), "hand-care": (40, 70),
    "eau-de-parfum": (120, 200), "body-mists": (60, 90), "home-scents": (50, 80),
    "shaving": (40, 60), "face-care": (45, 70), "beard-care": (50, 80),
}


@dataclass
class Persona:
    segment: str
    fader: bool
    fade_start_days_before_cutoff: int | None   # when the drifting starts (faders only)
    focus: list                                 # 1-2 department slugs, favourite first
    comes_back: bool = False                    # a fader who returns after the cut-off


def pick_segment(rng) -> str:
    names = list(SEGMENTS)
    return str(rng.choice(names, p=[SEGMENTS[n]["share"] for n in names]))


def pick_focus(rng, gender: str) -> list:
    w = np.array(FOCUS_WEIGHTS.get(gender, FOCUS_WEIGHTS["OTHER"]))
    first = int(rng.choice(len(DEPARTMENTS), p=w))
    focus = [DEPARTMENTS[first]]
    if rng.random() < 0.55:                       # about half love a second department too
        w2 = w.copy()
        w2[first] = 0
        focus.append(DEPARTMENTS[int(rng.choice(len(DEPARTMENTS), p=w2 / w2.sum()))])
    return focus


def pick_concerns(rng, skin: str, hair: str, gender: str) -> list:
    concerns = list(rng.choice(SKIN_CONCERNS[skin], size=int(rng.integers(1, 3)), replace=False))
    if rng.random() < 0.6:
        concerns.append(str(rng.choice(HAIR_CONCERNS[hair])))
    if gender == "MALE" and rng.random() < 0.5:
        concerns.append(str(rng.choice(GROOMING_CONCERNS)))
    return sorted({str(c) for c in concerns})


def fit(c, p) -> float:
    """How well one product suits one customer (0 = not their thing, 3+ = made for them)."""
    score = 0.0
    if p.category == c.persona.focus[0]:
        score += 1.5
    elif p.category in c.persona.focus[1:]:
        score += 1.0
    if p.skin_types and p.category in ("skincare", "mens-grooming", "body-bath"):
        score += 1.0 if c.skin.lower() in p.skin_types else -0.7
    if p.hair_types:
        score += 1.0 if c.hair.lower() in p.hair_types else -0.7
    score += 0.8 * min(2, len(set(c.concerns) & set(p.concerns)))
    return score


def likes(c, p) -> bool:
    return fit(c, p) >= 1.5
