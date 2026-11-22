"""
Makes the practice customers: names, ages, towns, phones, devices, sign-up dates,
their personal care profile (skin, hair, concerns) and their secret persona.

Dewlane sells in Kenya (KES, M-Pesa), so everyone lives in a Kenyan town. Most have
Kenyan names; some come from Kenya's Asian community (our own list) and a few
are British (Faker makes those).
"""
import unicodedata
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

from faker import Faker

from . import config
from .personas import HAIR_TYPES, SEGMENTS, SKIN_TYPES, Persona, pick_concerns, pick_focus, pick_segment

FIRST_NAMES = {
    "FEMALE": ["Wanjiru", "Achieng", "Njeri", "Chebet", "Wambui", "Atieno", "Nyambura", "Akinyi", "Jepkosgei", "Mwende",
               "Wairimu", "Kanini", "Nafula", "Amina", "Fatuma", "Zawadi", "Imani", "Neema", "Wangari", "Makena",
               "Kerubo", "Moraa", "Awino", "Chepkoech", "Mumbua", "Halima", "Saida", "Esther", "Faith", "Mercy",
               "Nekesa", "Wanjiku", "Muthoni", "Adhiambo", "Kendi", "Nduta", "Lilian", "Sharon", "Joy", "Tracy"],
    "MALE": ["Kamau", "Otieno", "Mwangi", "Kiprotich", "Odhiambo", "Wafula", "Mutua", "Kibet", "Omondi", "Njoroge",
             "Ochieng", "Kiplagat", "Barasa", "Muriuki", "Hassan", "Juma", "Baraka", "Brian", "Kevin", "Dennis",
             "Collins", "Victor", "Ian", "Kimani", "Onyango", "Wekesa", "Gitonga", "Rotich", "Salim", "Abdi"],
}
LAST_NAMES = ["Kamau", "Otieno", "Mwangi", "Wanjiku", "Odhiambo", "Kiprono", "Chebet", "Njoroge", "Mutua", "Wafula",
              "Omondi", "Kariuki", "Ochieng", "Kimani", "Owino", "Kirui", "Barasa", "Nyamweya", "Gitau", "Mbugua",
              "Achieng", "Wekesa", "Korir", "Muthoni", "Maina", "Langat", "Onyango", "Ndungu", "Mohamed", "Abdalla",
              "Njenga", "Kiptoo", "Muriithi", "Ouma", "Waweru", "Cheruiyot", "Nyaga", "Mwaura", "Ali", "Hussein"]

# Kenya's Asian community (hand-picked: Faker's Indian names include some odd ones)
ASIAN = {
    "FEMALE": ["Priya", "Anjali", "Neha", "Pooja", "Riya", "Kavita", "Meera", "Sana", "Nisha", "Asha", "Zara", "Shreya"],
    "MALE": ["Raj", "Amit", "Rahul", "Vikram", "Arjun", "Sanjay", "Imran", "Karan", "Nikhil", "Rohan", "Faisal", "Dev"],
    "LAST": ["Patel", "Shah", "Mehta", "Shah", "Patel", "Desai", "Sharma", "Kapoor", "Chandaria", "Khan", "Varsani",
             "Pandya", "Bhatt", "Hirani"],
}

# (town, weight, estates for the delivery address)
TOWNS = [
    ("Nairobi", 0.55, ["Kilimani", "Westlands", "Kileleshwa", "Lavington", "South B", "Kasarani", "Embakasi",
                       "Rongai", "Karen", "Ruaka", "Langata", "Parklands", "Donholm", "Kitisuru", "Umoja"]),
    ("Mombasa", 0.12, ["Nyali", "Bamburi", "Tudor", "Kizingo", "Mtwapa", "Likoni"]),
    ("Kisumu", 0.08, ["Milimani", "Nyalenda", "Mamboleo", "Tom Mboya"]),
    ("Nakuru", 0.07, ["Milimani", "Section 58", "Lanet", "Free Area"]),
    ("Eldoret", 0.05, ["Elgon View", "Kapsoya", "Pioneer"]),
    ("Thika", 0.05, ["Makongeni", "Section 9", "Landless"]),
    ("Nyeri", 0.03, ["Ruring'u", "Skuta", "Kamakwa"]),
    ("Machakos", 0.03, ["Mjini", "Kenya Israel", "Katoloni"]),
    ("Malindi", 0.02, ["Casuarina", "Shella", "Mtangani"]),
]
ROADS = ["Road", "Avenue", "Close", "Lane", "Drive", "Crescent"]

DEVICES = [  # (type, os, browser, weight) - names match the Java UserAgentParser
    ("MOBILE", "Android", "Chrome", 0.46), ("MOBILE", "iOS", "Safari", 0.16),
    ("DESKTOP", "Windows", "Chrome", 0.14), ("DESKTOP", "Windows", "Edge", 0.05), ("DESKTOP", "macOS", "Safari", 0.06),
    ("TABLET", "Android", "Chrome", 0.07), ("TABLET", "iOS", "Safari", 0.06),
]


@dataclass
class Device:
    device_id: str
    type: str
    os: str
    browser: str


@dataclass
class Customer:
    id: int
    name: str
    email: str
    gender: str
    dob: date
    city: str
    address: str
    phone: str                       # +2547XXXXXXXX
    signup: datetime                 # UTC
    persona: Persona
    skin: str                        # the truth (always known to the simulation)
    hair: str
    concerns: list
    profile_filled: bool             # did they fill in skin / hair / concerns on their profile?
    preferred: list | None           # "I mostly shop for" (preferred_categories), or None
    devices: list = field(default_factory=list)
    params: dict = field(default_factory=dict)

    @property
    def local_phone(self) -> str:
        return "0" + self.phone[4:]  # +254712345678 -> 0712345678


def _ascii(s: str) -> str:
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().replace(" ", "").replace("'", "")


def _name(rng, fakers, gender: str) -> tuple[str, str]:
    roll = rng.random()
    if roll < 0.86:
        first = str(rng.choice(FIRST_NAMES[gender]))
        return first, str(rng.choice([n for n in LAST_NAMES if n != first]))
    if roll < 0.95:
        return str(rng.choice(ASIAN[gender])), str(rng.choice(ASIAN["LAST"]))
    fk = fakers["en_GB"]
    return (fk.first_name_female() if gender == "FEMALE" else fk.first_name_male()), fk.last_name()


def make_customers(rng, today: date, cutoff: date, start: date) -> list[Customer]:
    fakers = {"en_GB": Faker("en_GB")}
    fakers["en_GB"].seed_instance(config.SEED)
    used_emails, customers = set(), []
    town_weights = [t[1] for t in TOWNS]
    dev_weights = [d[3] for d in DEVICES]

    for n in range(config.N_CUSTOMERS):
        cid = config.FIRST_USER_ID + n
        gender = str(rng.choice(["FEMALE", "MALE", "OTHER", "PREFER_NOT_TO_SAY"], p=[0.64, 0.33, 0.015, 0.015]))
        name_gender = gender if gender in ("FEMALE", "MALE") else str(rng.choice(["FEMALE", "MALE"]))
        first, last = _name(rng, fakers, name_gender)

        # unique, obviously-fake email on a reserved example domain
        base = f"{_ascii(first)}.{_ascii(last)}"
        domain = config.EMAIL_DOMAINS[n % len(config.EMAIL_DOMAINS)]
        email, k = f"{base}@{domain}", 2
        while email in used_emails:
            email, k = f"{base}{k}@{domain}", k + 1
        used_emails.add(email)

        age = int(min(60, max(18, rng.normal(29, 7))))
        dob = date(today.year - age, int(rng.integers(1, 13)), int(rng.integers(1, 29)))
        phone = "+2547" + "".join(str(d) for d in rng.integers(0, 10, size=8))
        town, _, estates = TOWNS[int(rng.choice(len(TOWNS), p=town_weights))]
        address = f"{rng.choice(estates)}, {rng.choice(LAST_NAMES)} {rng.choice(ROADS)}, House {int(rng.integers(1, 120))}"

        # persona: segment, fader, focus
        segment = pick_segment(rng)
        fader = bool(rng.random() < config.FADER_SHARE)
        if fader:
            # faders need a past to fade from: they joined at least ~4 months before the cut-off
            signup_day = start + timedelta(days=int(rng.integers(0, max(1, (cutoff - start).days - 120))))
            fade_start = int(rng.integers(30, 121))   # starts drifting 1-4 months before the cut-off
        else:
            # sign-ups spread over the year, a little busier in recent months
            span = (today - start).days - 3
            signup_day = start + timedelta(days=int(span * (1 - rng.random() ** 1.3)))
            fade_start = None
        persona = Persona(segment, fader, fade_start, pick_focus(rng, gender if gender in ("FEMALE", "MALE") else "OTHER"),
                          comes_back=fader and bool(rng.random() < config.COMEBACK_SHARE))
        signup = datetime(signup_day.year, signup_day.month, signup_day.day) + timedelta(
            hours=float(rng.uniform(6, 23)) - config.LOCAL_UTC_OFFSET_HOURS)

        # the personal care profile
        skin = str(rng.choice(SKIN_TYPES[0], p=SKIN_TYPES[1]))
        hair = str(rng.choice(HAIR_TYPES[0], p=HAIR_TYPES[1]))
        concerns = pick_concerns(rng, skin, hair, gender)

        # 1-3 devices
        n_dev = int(rng.choice([1, 2, 3], p=[0.45, 0.40, 0.15]))
        picks = rng.choice(len(DEVICES), size=n_dev, replace=False, p=dev_weights)
        devices = [Device(f"{config.DEVICE_PREFIX}{cid}-{j}", *DEVICES[i][:3]) for j, i in enumerate(picks)]

        c = Customer(cid, f"{first} {last}", email, gender, dob, town, address, phone, signup, persona,
                     skin, hair, concerns, profile_filled=bool(rng.random() < 0.8),
                     preferred=sorted(persona.focus) if rng.random() < 0.7 else None, devices=devices)
        c.params = dict(SEGMENTS[segment])
        customers.append(c)
    return customers
