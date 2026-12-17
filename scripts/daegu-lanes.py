"""Rebuild metadata for the exact OSM road order used by daegu-geography.js.

Use the same Geofabrik PBF (or --cache JSON) and Python environment as
daegu-geo.py. This command never rewrites the geographic base layer.
  python scripts/daegu-lanes.py south-korea-latest.osm.pbf [--cache daegu.json]
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import runpy

BASE = Path(__file__).resolve().parents[1]
GEO = runpy.run_path(str(BASE / "scripts" / "daegu-geo.py"))


def metadata(tags):
    raw = {
        "count": tags.get("lanes"),
        "forward": tags.get("lanes:forward"),
        "layer": tags.get("layer"),
    }
    result = {"highway": tags["highway"]}
    for key, text in raw.items():
        if text and re.fullmatch(r"[+-]?\d+", text):
            n = int(text)
            if key == "layer" or n >= (1 if key == "count" else 0):
                result[key] = n
    flag = tags.get("oneway", "").strip().lower()
    values = {"yes": 1, "true": 1, "1": 1, "-1": -1, "no": 0, "false": 0, "0": 0}
    if flag in values:
        result["oneway"] = values[flag]
    turn = tags.get("turn:lanes:forward") or tags.get("turn:lanes")
    if turn:
        result["turn"] = turn
    if tags.get("turn:lanes:backward"):
        result["backTurn"] = tags["turn:lanes:backward"]
    return result


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def road_source():
    source = (BASE / "public" / "daegu-geography.js").read_text(encoding="utf8")
    raw = source.split("const names=", 1)[1].split(";\nexport const roadLines=", 1)[0]
    names, kinds = map(json.loads, raw.split(",kinds=", 1))
    rows = json.loads(source.split("export const roadLines=", 1)[1].split(".map(", 1)[0])
    return names, kinds, rows


def write(ways):
    names, kinds, rows = road_source()
    records, unique, ids = [], {}, []
    stats = Counter()
    # A way can yield several independently clipped road records. Walk the
    # identical extraction path for each way and verify all projected points.
    for way in ways:
        if "highway" not in way[1]:
            continue
        for name, kind, width, bridge, points in GEO["layers"]([way])[0]:
            i = len(ids)
            if i >= len(rows):
                raise ValueError("Extra road in source. Use the original extract.")
            n, k, w, b, xy = rows[i]
            # daegu-geo marks a few footpaths over the river as crossings.
            if (names[n] != name or kinds[k] != kind or w != round(width * 10)
                    or (b != bridge and kind not in ("walk", "trail"))
                    or xy != GEO["ints"](points)):
                raise ValueError(f"Geometry mismatch at road {i}, way {way[0]}")
            info = metadata(way[1])
            key = compact(info)
            if key not in unique:
                unique[key] = len(records)
                records.append(key)
            ids.append(unique[key])
            stats.update(info.keys())
    if len(ids) != len(rows):
        raise ValueError("Incomplete source. Use the original extract.")
    digest = sha256(compact([names, kinds, rows]).encode()).hexdigest()
    js = [
        "// Daegu lane attributes © OpenStreetMap contributors, ODbL 1.0.",
        "// https://www.openstreetmap.org/copyright",
        "// https://opendatacommons.org/licenses/odbl/1-0/",
        "// Source: https://download.geofabrik.de/asia/south-korea.html",
        "// Rebuild with scripts/daegu-lanes.py and the same extract as daegu-geo.py.",
        "// Unmapped attributes are omitted. Forward is the source way direction.",
        'export const laneRoadDigest="' + digest + '";',
        "const records=[", ",\n".join(records), "];",
        "const codes=new Uint16Array([",
        ",\n".join(",".join(map(str, ids[i:i + 96])) for i in range(0, len(ids), 96)),
        "]);",
        "export function laneData(index){return records[codes[index]];}",
    ]
    text = "\n".join(js) + "\n"
    (BASE / "public" / "daegu-lane-data.js").write_text(text, encoding="utf8", newline="\n")
    print(len(ids), "roads,", len(records), "unique profiles,", len(text.encode()), "bytes", stats)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf")
    parser.add_argument("--cache", type=Path)
    args = parser.parse_args()
    if args.cache:
        data, _ = json.loads(args.cache.read_text(encoding="utf8"))
    else:
        data, _ = GEO["extract"](args.pbf)
    write(data)
