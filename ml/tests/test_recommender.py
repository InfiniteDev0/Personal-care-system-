"""
The recommender's shop rules, checked on a tiny made-up shop (no database needed):

  * it never suggests something the customer already bought
  * it never suggests hidden or sold-out products
  * collaborative filtering finds the product "the same customers" liked
  * the profile pushes products that suit the customer's skin and hair
  * a customer with no history still gets suggestions (cold start)
  * interactions(before=...) ignores everything after the date (no peeking at the exam)
"""
import pandas as pd
import pytest

from src.recommender import Recommender, bought, interactions

P = [f"6760d10000000000000001{i:02d}" for i in range(7)]     # seven products
T0 = pd.Timestamp("2026-10-01")


@pytest.fixture
def shop() -> dict:
    products = pd.DataFrame({
        "product_id": P,
        "name": ["Oily Gel", "Clay Mask", "Dry Cream", "Curl Cream", "Coily Butter", "Sold-out Toner", "Hidden Mist"],
        "category": ["skincare", "skincare", "skincare", "haircare", "haircare", "skincare", "fragrance"],
        "sub_category": ["cleansers", "masks", "moisturisers", "styling", "treatments", "cleansers", "body-mists"],
        "skin_types": [["oily"], ["oily", "combination"], ["dry"], [], [], ["oily"], []],
        "hair_types": [[], [], [], ["curly"], ["coily"], [], []],
        "concerns": [["acne"], ["large-pores"], ["dryness"], ["frizz"], ["breakage"], ["acne"], []],
        "ingredients": [["Salicylic acid"], ["Kaolin"], ["Ceramides"], ["Shea"], ["Shea"], ["Salicylic acid"], []],
        "flags": [["vegan"]] * 7, "tags": [["daily"]] * 7,
        "price": [1200.0, 1500.0, 2400.0, 1800.0, 1900.0, 1100.0, 1600.0],
        "status": ["LIVE"] * 6 + ["DRAFT"],                    # the mist is hidden
        "stock": [10, 10, 10, 10, 10, 0, 10],                  # the toner is sold out
    })
    # Customers 1-3 buy gel + mask; customer 4 likes hair products; customer 5 has viewed the gel once.
    views = [(u, p) for u in (1, 2, 3) for p in (P[0], P[1], P[5])] + [(4, P[3]), (4, P[4]), (5, P[0])]
    events = pd.DataFrame({
        "user_id": [u for u, _ in views], "product_id": [p for _, p in views], "type": "VIEW",
        "timestamp": T0, "session_id": "s",
    })
    order_items = pd.DataFrame({
        "user_id": [1, 1, 2, 2, 3, 4], "product_id": [P[0], P[1], P[0], P[1], P[0], P[3]],
        "status": "DELIVERED", "created_at": T0,
    })
    return {"products": products, "events": events, "order_items": order_items}


@pytest.fixture
def model(shop) -> Recommender:
    return Recommender().fit(shop["products"], interactions(shop), bought(shop))


def test_never_suggests_owned_hidden_or_sold_out(model):
    for user in (1, 2, 3, 4, 5, 99):
        recs = model.for_user(user, k=7)
        assert P[5] not in recs and P[6] not in recs                  # sold out / hidden
        assert not set(recs) & model.owned.get(user, set())           # already bought


def test_collaborative_finds_what_similar_customers_bought(model):
    # customer 3 bought the gel; customers 1 and 2 (who also bought the gel) bought the mask
    assert model.recommend(model.histories[3], model.owned[3], k=1, method="collaborative") == [P[1]]


def test_profile_pushes_products_that_suit_skin_and_hair(model):
    coily = {"skin": "dry", "hair": "coily", "concerns": ["breakage"], "preferred": ["haircare"]}
    oily = {"skin": "oily", "hair": None, "concerns": ["acne"], "preferred": ["skincare"]}
    assert model.recommend({}, set(), k=1, method="profile", profile=coily) == [P[4]]
    assert model.recommend({}, set(), k=1, method="profile", profile=oily) == [P[0]]


def test_cold_start_still_gets_suggestions(model):
    assert len(model.for_user(12345, k=3)) == 3                       # unknown customer: popularity
    picks = model.recommend({}, set(), k=2, profile={"skin": "dry", "hair": "coily", "concerns": [], "preferred": []})
    assert P[2] in picks or P[4] in picks                             # their profile matters


def test_explain_names_a_past_product(model):
    out = model.recommend(model.histories[3], model.owned[3], k=2, explain=True)
    assert out[0]["because"] in model.histories[3]


def test_interactions_ignore_the_future(shop):
    later = {k: v.copy() for k, v in shop.items()}
    later["events"] = pd.concat([later["events"], pd.DataFrame({
        "user_id": [5], "product_id": [P[2]], "type": ["ADD_TO_CART"],
        "timestamp": [T0 + pd.Timedelta(days=3)], "session_id": ["x"]})], ignore_index=True)
    cut = T0 + pd.Timedelta(days=1)
    pd.testing.assert_frame_equal(interactions(shop, cut), interactions(later, cut))


def test_similar_items_are_alike(model):
    sims = [s["product_id"] for s in model.similar(P[0], k=2)]
    assert P[1] in sims and P[0] not in sims
