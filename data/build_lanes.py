"""Pick candidate side-lane parking zones from raw OpenStreetMap data.

A candidate is a residential/service/living-street way that touches a main road
(primary/secondary/tertiary/trunk) near one of the pilot areas.
Usage: python -I data/build_lanes.py data/osm_nagpur_raw.json data/candidate_lanes.json
"""
import json, math, sys

AREAS = {
    "sitabuldi": (21.1445, 79.0860),
    "dharampeth": (21.1395, 79.0640),
    "sadar": (21.1620, 79.0790),
}
MAIN = {"primary", "secondary", "tertiary", "trunk"}
SIDE = {"residential", "living_street", "unclassified", "service"}
BAD_SERVICE = {"driveway", "parking_aisle", "drive-through", "emergency_access"}


def dist(a, b):
    lat1, lon1 = map(math.radians, a)
    lat2, lon2 = map(math.radians, b)
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def length(pts):
    return sum(dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


raw = json.load(open(sys.argv[1], encoding="utf-8"))
ways = [e for e in raw["elements"] if e["type"] == "way" and "geometry" in e]
uniq = {w["id"]: w for w in ways}.values()

main_pts = []  # (lat, lon, road name)
for w in uniq:
    t = w.get("tags", {})
    if t.get("highway") in MAIN:
        for g in w["geometry"]:
            main_pts.append((g["lat"], g["lon"], t.get("name") or t.get("ref") or "Main road"))

out = []
for w in uniq:
    t = w.get("tags", {})
    hw = t.get("highway")
    if hw not in SIDE or t.get("service") in BAD_SERVICE or t.get("access") in ("private", "no"):
        continue
    pts = [(g["lat"], g["lon"]) for g in w["geometry"]]
    L = length(pts)
    if not 40 <= L <= 450:
        continue
    # which end touches a main road?
    best = None
    for end in (pts[0], pts[-1]):
        for mp in main_pts:
            d = dist(end, mp[:2])
            if d < 20 and (best is None or d < best[0]):
                best = (d, end, mp[2])
    if not best:
        continue
    mid = pts[len(pts) // 2]
    area, ad = min(((a, dist(mid, c)) for a, c in AREAS.items()), key=lambda x: x[1])
    if ad > 900:
        continue
    out.append({
        "osm_id": w["id"],
        "area": area,
        "name": t.get("name"),
        "highway": hw,
        "oneway": t.get("oneway") == "yes",
        "surface": t.get("surface"),
        "lit": t.get("lit"),
        "length_m": round(L),
        "joins_main_road": best[2],
        "entry": [round(best[1][0], 6), round(best[1][1], 6)],
        "dist_to_area_centre_m": round(ad),
        "geometry": [[round(p[1], 6), round(p[0], 6)] for p in pts],  # GeoJSON lon,lat
    })

out.sort(key=lambda x: (x["area"], x["dist_to_area_centre_m"]))
json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), indent=1)

from collections import Counter
print("candidates:", len(out), dict(Counter(o["area"] for o in out)))
print("named:", sum(1 for o in out if o["name"]))
for a in AREAS:
    print(f"\n{a}:")
    for o in [o for o in out if o["area"] == a][:8]:
        print(f"  {o['name'] or '(unnamed ' + o['highway'] + ')'} | {o['length_m']} m | joins {o['joins_main_road']} | {o['dist_to_area_centre_m']} m from centre")
