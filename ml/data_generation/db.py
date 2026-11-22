"""
The two doors: MySQL (the receipt book) and MongoDB (the product album).
Both read the same root .env the Java app uses, and both refuse any database
that is not called "dewlane", so LuxuryShop's data can never be touched.
"""
import os

import pymysql
from dotenv import load_dotenv
from pymongo import MongoClient

from .config import DATABASE_NAME, ROOT

load_dotenv(ROOT / ".env")


def _check(name: str, where: str) -> str:
    if name != DATABASE_NAME:
        raise SystemExit(f"Refusing to touch {where} database '{name}': only '{DATABASE_NAME}' is allowed.")
    return name


def mysql():
    return pymysql.connect(
        host=os.getenv("MYSQL_HOST", "localhost"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.environ["MYSQL_USER"],
        password=os.environ["MYSQL_PASSWORD"],
        database=_check(os.getenv("MYSQL_DATABASE", DATABASE_NAME), "MySQL"),
        charset="utf8mb4",
        autocommit=False,
    )


def mongo():
    client = MongoClient(os.getenv("MONGODB_URI", "mongodb://localhost:27017"), tz_aware=False)
    return client[_check(os.getenv("MONGODB_DATABASE", DATABASE_NAME), "MongoDB")]


def customer_password() -> str:
    pw = os.getenv("GEN_CUSTOMER_PASSWORD")
    if not pw or pw == "change-me":
        raise SystemExit("Set GEN_CUSTOMER_PASSWORD in the root .env (the shared password of the practice customers).")
    return pw
