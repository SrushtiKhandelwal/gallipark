"""Fetch named landmarks (shops, junctions, temples, schools...) near the pilot areas from OSM.

Usage: python -I data/fetch_landmarks.py data/landmarks_raw.json
"""
import json, sys, urllib.parse, urllib.request

AREAS = {"sitabuldi": (21.1445, 79.0860), "dharampeth": (21.1395, 79.0640), "sadar": (21.1620, 79.0790)}
parts = []
for lat, lon in AREAS.values():
    for key in ("amenity", "shop", "tourism", "leisure", "historic", "junction", "railway=station"):
        if "=" in key:
            k, v = key.split("=")
            parts.append(f'nwr(around:800,{lat},{lon})["{k}"="{v}"]["name"];')
        else:
            parts.append(f'nwr(around:800,{lat},{lon})["{key}"]["name"];')
q = "[out:json][timeout:60];(" + "".join(parts) + ");out tags center;"
data = urllib.parse.urlencode({"data": q}).encode()
for url in ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"]:
    try:
        req = urllib.request.Request(url, data=data, headers={"User-Agent": "hackathon-prototype/0.1"})
        raw = urllib.request.urlopen(req, timeout=150).read()
        res = json.loads(raw)
        break
    except Exception as e:
        print("failed", url, str(e)[:120])
else:
    sys.exit(1)

out = []
for e in res["elements"]:
    t = e.get("tags", {})
    c = e.get("center") or {"lat": e.get("lat"), "lon": e.get("lon")}
    if not c.get("lat"):
        continue
    kind = next((f"{k}={t[k]}" for k in ("amenity", "shop", "tourism", "leisure", "historic", "office", "junction", "railway", "highway", "building") if k in t), "?")
    out.append({"name": t["name"], "name_hi": t.get("name:hi"), "name_mr": t.get("name:mr"), "kind": kind, "lat": c["lat"], "lon": c["lon"]})
json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
from collections import Counter
print("landmarks:", len(out))
print(Counter(o["kind"].split("=")[0] for o in out).most_common())
print([o["name"] for o in out if o["kind"].startswith(("junction", "highway", "railway", "historic", "tourism"))][:40])
