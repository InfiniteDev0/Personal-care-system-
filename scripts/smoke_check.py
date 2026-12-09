"""
A quick walk through a running Dewlane: the shop and the admin (Next.js), the Java API and the AI server.

Start everything first (pnpm dev), then from the repo root:
    ml\\.venv\\Scripts\\python scripts\\smoke_check.py

Change the addresses with WEB_URL, API_URL and ML_URL if you run on other ports. It only reads:
it signs in through the API and hands the tokens to the website as its login cookies.
"""
from __future__ import annotations

import os
import sys
import time

import httpx

WEB = os.environ.get("WEB_URL", "http://127.0.0.1:3001")
API = os.environ.get("API_URL", "http://127.0.0.1:8082")
ML = os.environ.get("ML_URL", "http://127.0.0.1:8002")
ADMIN = ("admin@dewlane.local", "DewAdmin#2026")
CUSTOMER = ("wanjiru@dewlane.local", "Wanjiru#Dew26")

results: list[tuple[bool, str, str]] = []


def expect(what: str, ok: bool, why: object = "") -> None:
    results.append((ok, what, "" if ok else str(why)[:150]))
    print(f"  {'ok  ' if ok else 'FAIL'}  {what}{'' if ok else '  -> ' + str(why)[:150]}")


def text(r: httpx.Response) -> str:
    return r.text.replace("<!-- -->", "")


def login(email: str, password: str) -> str:
    r = httpx.post(f"{API}/api/auth/login", json={"email": email, "password": password}, timeout=15)
    r.raise_for_status()
    return r.json()["token"]


def site(cookies: dict | None = None) -> httpx.Client:
    return httpx.Client(base_url=WEB, cookies=cookies or {}, timeout=90, follow_redirects=False)


# (path, a few words the page must contain). Each list is walked with the matching login.
GUEST = [("/", "Dewlane"), ("/shop", "Skincare"), ("/shop/skincare", "Skincare"), ("/search?q=serum", "serum"),
         ("/login", "Sign in"), ("/register", "account")]
CUSTOMER_PAGES = [("/account", "Wanjiru"), ("/bag", "bag"), ("/wishlist", "ish")]
ADMIN_PAGES = [("/admin", "Dashboard"), ("/admin/orders", "Orders"), ("/admin/customers", "Customers"),
               ("/admin/products", "Products"), ("/admin/inventory", "Inventory"), ("/admin/churn", "Auto win-back"),
               ("/admin/models", "Retrain models")]


def walk(web: httpx.Client, pages: list[tuple[str, str]]) -> None:
    for path, words in pages:
        r = web.get(path)
        expect(f"{path} opens", r.status_code == 200 and words.lower() in text(r).lower(), r.status_code)


def main() -> int:
    print("\nShop (guest)")
    with site() as web:
        walk(web, GUEST)
        headers = web.get("/").headers
        expect("pages carry the security headers",
               "default-src 'self'" in headers.get("content-security-policy", "") and headers.get("x-frame-options") == "DENY")
        expect("private pages send guests to sign in", web.get("/bag").status_code in (302, 303, 307))
        expect("the admin sends guests to its own sign-in", "/admin/login" in web.get("/admin").headers.get("location", ""))

    print("\nShop (signed in)")
    with site({"dw_token": login(*CUSTOMER)}) as web:
        walk(web, CUSTOMER_PAGES)

    print("\nAdmin")
    admin_token = login(*ADMIN)
    with site({"dw_admin": admin_token}) as web:
        walk(web, ADMIN_PAGES)
        models = text(web.get("/admin/models"))
        expect("Model Health shows the new scores and the training history",
               all(w in models for w in ("PR-AUC", "NDCG@10", "Training history")))

    print("\nAPI and AI server")
    with httpx.Client(timeout=15) as http:
        expect("API is up", http.get(f"{API}/api/health").status_code == 200)
        expect("AI server is up", http.get(f"{ML}/health").status_code == 200)
        expect("AI server refuses unsigned calls", http.get(f"{ML}/model-metrics").status_code == 401)
        expect("AI server refuses the old key header", http.get(f"{ML}/model-metrics", headers={"X-API-Key": "x"}).status_code == 401)
        admin = {"Authorization": f"Bearer {admin_token}"}
        status = http.get(f"{API}/api/admin/models/train", headers=admin)
        expect("the API reaches the AI server with signed calls", status.status_code == 200, status.text)
        auto = http.get(f"{API}/api/admin/offers/auto", headers=admin)
        expect("auto win-back settings load", auto.status_code == 200 and "enabled" in auto.json(), auto.text)
        times = []
        for _ in range(15):
            t0 = time.perf_counter()
            http.get(f"{API}/api/store/products", params={"size": 12})
            times.append((time.perf_counter() - t0) * 1000)
        times.sort()
        print(f"        product list: median {times[7]:.0f} ms, slowest {times[-1]:.0f} ms")
        expect("product list answers in under 800 ms", times[-1] < 800)

    failed = [what for ok, what, _ in results if not ok]
    print(f"\n{len(results) - len(failed)} of {len(results)} checks passed.")
    for what in failed:
        print(f"  FAILED: {what}")
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except httpx.HTTPError as e:
        print(f"\nCouldn't reach a server: {e}. Is everything running (pnpm dev)?")
        sys.exit(2)
