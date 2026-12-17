#!/usr/bin/env python3
"""Cookbook: cost and macros.
  python3 calc.py recipes/x.md   -> cost and macros table (total and per serving)
  python3 calc.py --es recipes/es/x.md -> same table in Spanish: EUR (rate in data/fx.csv), salt g instead of sodium
  python3 calc.py                -> check every receipt adds up to its lines
"""
import csv, re, sys
from pathlib import Path

D = Path(__file__).parent / "data"
MACROS = ["kcal", "protein", "carbs", "sugars", "fat", "sat_fat", "fibre", "sodium_mg"]
# same date: a real receipt beats a Coles online price, which beats an estimate
RANK = {"estimated": 0, "coles-online": 1}
ES_HEAD = ["ingrediente", "g", "coste €", "kcal", "proteínas", "hidratos", "azúcares", "grasas", "saturadas", "fibra", "sal g"]


def rows(name):
    with open(D / name, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def check_receipts():
    purchases, ok = rows("purchases.csv"), True
    for r in rows("receipts.csv"):
        s = round(sum(float(p["price"]) for p in purchases if p["receipt"] == r["receipt"]), 2)
        good = abs(s - float(r["total"])) < 0.005
        ok &= good
        print(f"{'OK ' if good else 'BAD'} {r['receipt']}: lines ${s:.2f} vs total ${float(r['total']):.2f}")
    return ok


def fmt(k, v):
    return "?" if v is None else f"{v:.0f}" if k in ("kcal", "sodium_mg") else f"{v:.1f}"


def recipe(path, es=False):
    text = Path(path).read_text(encoding="utf-8")
    servings = int(re.search(r"^(?:servings|raciones):\s*(\d+)", text, re.M).group(1))
    section = re.search(r"^## Ingredient(?:s|es)\n(.*?)(?=^## )", text, re.M | re.S).group(1)
    fx = float(max(rows("fx.csv"), key=lambda r: r["date"])["rate"]) if es else 1.0
    # Spanish table: EUR, salt in g (EU labels) instead of sodium mg, comma decimals
    def show(k, v):
        if es and k == "sodium_mg":
            k, v = "salt", None if v is None else v * 2.5 / 1000
        s = fmt(k, v)
        return s.replace(".", ",") if es else s
    money = lambda v: (f"{v * fx:.2f}".replace(".", ",") if es else f"{v:.2f}")
    # ingredient table rows: | id | grams | note |; the table is the standard recipe, so rows of its alternative are left out
    items = [(i, g) for i, g, note in re.findall(r"^\|\s*([a-z0-9_]+)\s*\|\s*([\d.]+)\s*\|([^|\n]*)", section, re.M)
             if not re.match(r"\s*(?:optional|opcional)?[\s,]*(?:alternative|alternativa)\b", note, re.I)]
    nut = {r["id"]: r for r in rows("ingredients.csv")}
    price = {}  # $/g from the most recent purchase
    for p in sorted(rows("purchases.csv"), key=lambda p: (p["date"], RANK.get(p["receipt"], 2))):
        if p["unit"] == "g":
            price[p["product_id"]] = float(p["price"]) / float(p["quantity"])

    tot = dict.fromkeys(["cost"] + MACROS, 0.0)
    missing = set()  # nutrients unknown for at least one ingredient
    warnings = []
    print("| " + " | ".join(ES_HEAD) + " |" if es else "| ingredient | g | cost $ | " + " | ".join(MACROS) + " |")
    print("|---|---|---|" + "---|" * len(MACROS))
    for iid, g in items:
        g = float(g)
        cost = price[iid] * g if iid in price else None
        if cost is None:
            warnings.append(f"{iid}: no price (no purchase recorded)")
        else:
            tot["cost"] += cost
        if iid not in nut:
            warnings.append(f"{iid}: no nutrition data in ingredients.csv")
        m = {k: float(nut[iid][k]) * g / 100 if iid in nut and nut[iid].get(k) else None for k in MACROS}
        for k in MACROS:
            if m[k] is None:
                missing.add(k)
            else:
                tot[k] += m[k]
        cs = money(cost) if cost is not None else "?"
        print(f"| {iid} | {g:.0f} | {cs} | {' | '.join(show(k, m[k]) for k in MACROS)} |")

    per = "por ración" if es else "per serving"
    for label, div in (("**TOTAL**", 1), (f"**{per} (÷{servings})**", servings)):
        ms = " | ".join(show(k, None if k in missing else tot[k] / div) for k in MACROS)
        print(f"| {label} | | {money(tot['cost'] / div)} | {ms} |")
    if missing:
        print(f"\n? = unknown for some ingredient: {', '.join(k for k in MACROS if k in missing)}")
    for w in warnings:
        print(f"\nWARNING: {w}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--es"]
    if args:
        recipe(args[0], es="--es" in sys.argv)
    else:
        sys.exit(0 if check_receipts() else 1)
