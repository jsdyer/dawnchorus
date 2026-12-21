"""Build a small Canadian extract of ECCC's version 2024 BBS trend CSV."""
import argparse
import csv
import datetime
import hashlib
import io
import json
import math
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "https://data-donnees.az.ec.gc.ca/api/file?path=" + quote(
    "/species/assess/north-american-breeding-bird-survey-bbs-in-canada/"
    "north-american-breeding-bird-survey-population-trends-annual-indices-data-version-2024/"
    "All_Toutes_Tendance_BBS_Trends_2024.csv", safe="")
REGIONS = ["British Columbia", "Nova Scotia", "Canada", "Alberta", "Manitoba", "New Brunswick",
           "Newfoundland-and-Labrador", "Northwest Territories", "Ontario", "Prince Edward Island",
           "Quebec", "Saskatchewan", "Yukon Territory"]
ALL_FORMS = {"Dark-eyed Junco", "Northern Flicker", "Yellow-rumped Warbler"}


def extract(rows, names):
    keys = {(common.replace("’", "'") + (" (all forms)" if common in ALL_FORMS else "")): sci
            for sci, common in names.items()}
    if len(keys) != len(names):
        raise ValueError("Ambiguous common names in roster")
    results = {}
    for r in rows:
        bird, place = keys.get(r["species"]), r["region_en"]
        if not bird or place not in REGIONS:
            continue
        if r["region_type_en"] != ("country" if place == "Canada" else "prov_state"):
            continue
        period = r["trend_period_en"]
        if period not in {"Long-term", "Short-term", "Three-generation"}:
            raise ValueError("Unknown survey period")
        series = results.setdefault(bird, {"label": r["species"], "code": r["Species_ID_en"], "regions": {}})
        dest = series["regions"].setdefault(place, {})
        if series["code"] != r["Species_ID_en"] or period in dest:
            raise ValueError("Ambiguous survey match")
        rates = [float(r[key]) for key in ("trend_tendence_q_0.025", "trend_tendence", "trend_tendence_q_0.975")]
        start, end, routes = int(r["from_de"]), int(r["to_a"]), int(r["n_site"])
        if (not all(map(math.isfinite, rates)) or rates != sorted(rates) or
                not 1900 < start < end == 2024 or routes < 1):
            raise ValueError("Invalid survey interval")
        dest[period] = {"from": start, "to": end, "routes": routes, "rates": rates, "reliability": r["reliability_en"]}
    for sci in names:
        if "Canada" not in results.get(sci, {}).get("regions", {}):
            raise ValueError("Review unmatched name " + sci)
    return results


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--csv", type=Path, help="Use the unmodified ECCC CSV on disk")
    cli.add_argument("--retrieved", type=datetime.date.fromisoformat, help="Original retrieval date for --csv")
    args = cli.parse_args()
    if args.csv and not args.retrieved:
        cli.error("Specify --retrieved YYYY-MM-DD for the local file")
    if args.csv:
        raw = args.csv.read_bytes()
        day = args.retrieved
    else:
        with urlopen(SOURCE, timeout=180) as response:
            raw = response.read()
        day = datetime.datetime.now(datetime.timezone.utc).date()
    names = json.loads((ROOT/"web/species.mjs").read_text().strip().removeprefix("export const names = ").removesuffix(";"))
    birds = extract(csv.DictReader(io.TextIOWrapper(io.BytesIO(raw), encoding="utf-8-sig")), names)
    data = {"edition": 2024, "retrieved": day.isoformat(), "source": SOURCE,
            "sha256": hashlib.sha256(raw).hexdigest(), "regions": REGIONS, "species": birds}
    target = ROOT / "data" / "survey-2024.json"
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    tmp.replace(target)
    print("Built", len(birds), "birds with", sum(len(r) for b in birds.values() for r in b["regions"].values()), "trends")


if __name__ == "__main__":
    main()
