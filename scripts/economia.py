#!/usr/bin/env python3
"""Simula la economía de NIDO con los mismos números que usa el motor (cozy.json y home.json).

  python3 scripts/economia.py            tabla de hitos por tipo de jugador
  python3 scripts/economia.py --dias N   alarga la simulación (365 de serie)
"""
import json, pathlib, random, statistics as st, sys

R = pathlib.Path(__file__).resolve().parent.parent / "Packages/GameCore/Sources/GameCore/Resources"
C, H = json.loads((R / "cozy.json").read_text()), json.loads((R / "home.json").read_text())
WORKS = [p["price"] for p in C.get("works", [])] or [600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2400, 2800, 3200, 3600, 4000]
PIECES = {i["id"]: i for i in H["items"]}
SEASON = ["winter"] * 2 + ["spring"] * 3 + ["summer"] * 3 + ["autumn"] * 3 + ["winter"]
# Horas del día en que abre el juego cada perfil.
VISITS = {"1 al día": [21], "3 al día": [8.5, 14.5, 21.5], "6 al día": [8, 11, 14, 17, 20, 23], "un día entero": [8 + i / 4 for i in range(64)]}


def play(hours, days, seed, start_month=3):
    rng, seeds, spent = random.Random(seed), C["economy"]["start"], 0
    F, S = C["farm"], C["shops"]
    plots, crop, basket, last = sum(p == 0 for p in F["plots"]), 0, 0, 0.0
    gaps = [(b - a) for a, b in zip(hours, hours[1:])] + [24 - hours[-1] + hours[0]]
    level, works, owned, shown, stock, wild, wild_at = 0, 0, {}, {}, {}, 0, 0.0
    marks, income, album, goal = {}, [], set(), None
    errand_at, finds, shift = 24.0, 0, None

    def mark(name, day): marks.setdefault(name, day)

    def renew(period, day):
        season = SEASON[(start_month + day // 30) % 12]
        for n, shop in enumerate(S["list"]):
            if day < [0, 1, 3, 6, 2][n] : continue                      # las tiendas se van descubriendo
            pool = [i for i in H["items"] if i["shop"] == shop["id"] and i.get("season") in (None, season)]
            def draw(some):
                w = [S["weights"][i["rarity"]] * (1 + S["unseen"] * min(40, period - shown.get(i["id"], period - 40))) * (S["unowned"] if i["id"] not in owned else 1) for i in some]
                return rng.choices(some, w)[0]
            # Una estrella, y cuatro más baratas que ella.
            keep = [draw([i for i in pool if i["price"] >= S["starFrom"]])]
            while len(keep) <= S["daily"]:
                some = [i for i in pool if i not in keep and i["price"] < keep[0]["price"] and (i["price"] < S["starFrom"] or i["rarity"] == "uncommon")]
                if not some: break
                keep.append(draw(some))
            for i in keep: shown[i["id"]] = period; album.add(i["id"])
            keep = [(i["id"], period + 1) for i in keep]
            stock[shop["id"]] = keep

    for day in range(days):
        today = 0
        for hour in hours:
            now = day * 24 + hour
            turn = int((now + 24 - 5) // S["hours"])
            if turn != shift: renew(turn, day); shift = turn
            cap = F["baskets"][basket]["harvests"]
            # Planta lo que más le da con su manera de entrar.
            best = max(F["crops"][:crop + 1], key=lambda c: sum(min(cap, g * 60 / c["minutes"]) for g in gaps) * c["seeds"])
            n = min(cap, int((now - last) * 60 / best["minutes"])) if day or hour != hours[0] else cap
            got = n * plots * best["seeds"]
            last = now if n == cap else last + n * best["minutes"] / 60
            fresh = min(C["wild"]["max"] - 0, int((now - wild_at) / C["wild"]["hours"])); wild_at += fresh * C["wild"]["hours"] if fresh < C["wild"]["max"] else now - wild_at
            for _ in range(fresh):
                k = rng.choices(range(4), [.62, .27, .09, .02])[0]; finds += 1
                got += C["wild"]["seeds" if finds < 40 else "again"][k]
            if now >= errand_at and rng.random() < .6: got += C["errand"]["seeds"] + C["errand"]["perHeart"] * min(5, day // 25); errand_at = now + C["errand"]["gapHours"]
            seeds += got; today += got
            # Decide: a ratos invierte en la plantación, y si no ahorra para una pieza o para ampliar.
            for _ in range(6):
                offers = [(PIECES[i]["price"], i) for s in stock.values() for i, _ in s if i not in owned]
                invest = [x for x in ((F["baskets"][basket + 1]["price"], "basket") if basket + 1 < len(F["baskets"]) else None, (F["crops"][crop + 1]["price"], "crop") if crop + 1 < len(F["crops"]) else None, (F["plots"][plots], "plot") if plots < len(F["plots"]) else None) if x]
                grow = [(C["home"]["levels"][level + 1]["price"], "home")] if level + 1 < len(C["home"]["levels"]) and len(owned) > 12 * (level + 1) else []
                build = [(WORKS[works], "work")] if works < len(WORKS) and len(owned) > 8 else []
                if goal is None:
                    goal = "home" if grow and rng.random() < .30 else "farm" if invest and owned and rng.random() < .45 else "work" if build and rng.random() < .2 else "piece"
                if goal == "piece":
                    can = [o for o in offers if o[0] <= seeds]
                    if not can: goal = goal if offers else None; break
                    p, i = max(can) if rng.random() < .5 else rng.choice(can)
                    owned[i] = 1; stock.update({k: [o for o in v if o[0] != i] for k, v in stock.items()})
                    mark("primera pieza", day + hour / 24 - hours[0] / 24); len(owned) >= 8 and mark("8 piezas", day); len(owned) >= 25 and mark("25 piezas", day); len(owned) >= 60 and mark("60 piezas", day); len(owned) >= 120 and mark("120 piezas", day)
                    PIECES[i]["rarity"] == "rare" and mark("primera rara", day)
                else:
                    pick = {"home": grow, "farm": sorted(invest)[:1], "work": build}[goal]
                    if not pick or pick[0][0] > seeds: goal = goal if pick else None; break
                    p, what = pick[0]
                    if what == "basket": basket += 1
                    elif what == "crop": crop += 1
                    elif what == "plot": plots += 1
                    elif what == "work": works += 1; works == len(WORKS) and mark("jardín completo", day)
                    else: level += 1; mark(f"ampliación {level}", day)
                    if not [1 for b in (basket + 1 < len(F["baskets"]), crop + 1 < len(F["crops"]), plots < len(F["plots"])) if b]: mark("plantación completa", day)
                seeds -= p; spent += p; goal = None
        income.append(today)
    marks["ingreso día 1"], marks["ingreso día 7"], marks["ingreso día 30"], marks["ingreso día 90"], marks["ingreso final"] = income[0], income[min(7, days - 1)], income[min(30, days - 1)], income[min(90, days - 1)], income[-1]
    marks["piezas al año"], marks["álbum visto"] = len(owned), len(album)
    return marks


def main():
    days = int(sys.argv[sys.argv.index("--dias") + 1]) if "--dias" in sys.argv else 365
    runs = {k: [play(v, days if k != "un día entero" else 1, s) for s in range(24)] for k, v in VISITS.items()}
    names = ["ingreso día 1", "ingreso día 7", "ingreso día 30", "ingreso día 90", "ingreso final", "primera pieza", "8 piezas", "25 piezas", "60 piezas", "120 piezas", "primera rara", "ampliación 1", "ampliación 2", "ampliación 3", "ampliación 4", "ampliación 5", "plantación completa", "jardín completo", "piezas al año", "álbum visto"]
    print(f"{'(mediana de 24 partidas; hitos en días)':42}" + "".join(f"{k:>15}" for k in VISITS if k != "un día entero"))
    for n in names:
        row = []
        for k in VISITS:
            if k == "un día entero": continue
            got = [m[n] for m in runs[k] if n in m]
            row.append(f"{st.median(got):.0f}" if len(got) >= 12 else "—")
        print(f"{n:42}" + "".join(f"{x:>15}" for x in row))
    m = [r for r in (play(VISITS["un día entero"], 2, s) for s in range(24))]
    print(f"\nJugar 16 horas seguidas el primer día da {st.median(x['ingreso día 1'] for x in m):.0f} semillas y deja {st.median(x['piezas al año'] for x in m):.0f} piezas tras dos días.")


if __name__ == "__main__":
    main()
