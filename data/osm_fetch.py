import json, sys, urllib.request, urllib.parse

out_path = sys.argv[1]
areas = {
    "sitabuldi": (21.1445, 79.0860),
    "dharampeth": (21.1395, 79.0640),
    "sadar": (21.1620, 79.0790),
}
parts = []
for name, (lat, lon) in areas.items():
    parts.append(f'way(around:700,{lat},{lon})["highway"~"^(primary|secondary|tertiary|trunk|residential|service|unclassified|living_street)$"];')
    parts.append(f'nwr(around:900,{lat},{lon})["amenity"="parking"];')
q = "[out:json][timeout:60];(" + "".join(parts) + ");out tags geom;"
data = urllib.parse.urlencode({"data": q}).encode()
res = None
for url in ["https://overpass.kumi.systems/api/interpreter",
            "https://overpass.private.coffee/api/interpreter",
            "https://overpass-api.de/api/interpreter"]:
    try:
        req = urllib.request.Request(url, data=data, headers={"User-Agent": "hackathon-prototype/0.1"})
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read()
        try:
            res = json.loads(raw)
        except Exception:
            print("non-json from", url, raw[:300])
            continue
        print("ok from", url)
        break
    except Exception as e:
        print("failed", url, e)
if res is None:
    sys.exit(1)
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(res, f)
els = res["elements"]
from collections import Counter
print("elements:", len(els))
print(Counter(e.get("tags", {}).get("highway", "amenity:" + e.get("tags", {}).get("amenity", "shop" if "shop" in e.get("tags", {}) else "?")) for e in els).most_common())
named = Counter(e["tags"].get("name") for e in els if e.get("tags", {}).get("highway") in ("primary", "secondary", "tertiary", "trunk"))
print("main roads:", [n for n in named if n][:40])
