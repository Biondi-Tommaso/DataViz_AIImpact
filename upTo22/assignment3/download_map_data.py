"""Mathematics (OpenAlex field 26) works for EVERY country, 2000-2026."""
import json, os, time
from datetime import datetime, timezone
from pathlib import Path
import requests

URL = "https://api.openalex.org/works"
FILTER = "topics.field.id:26"
YEARS = range(2000, 2027)
OUT = Path(__file__).parent / "data" / "map_data.json"


def get(params):
    params["api_key"] = os.environ["OPENALEX_API_KEY"].strip()
    for attempt in range(5):
        r = requests.get(URL, params=params, timeout=60)
        if r.status_code in (429, 500, 502, 503, 504) and attempt < 4:
            time.sleep(2 ** attempt)
            continue
        if not r.ok:  # never print the URL: it contains the key
            raise SystemExit(f"OpenAlex error {r.status_code}: {r.text[:300]}\nRun again to resume.")
        time.sleep(0.2)
        return r.json()


def main():
    if not os.environ.get("OPENALEX_API_KEY"):
        raise SystemExit("Set OPENALEX_API_KEY first (free key: https://openalex.org/settings/api)")

    # Resume from a previous, interrupted run
    saved = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    countries = {c["code"]: c for c in saved.get("countries", [])}
    done = set(saved.get("metadata", {}).get("years", []))
    for year in YEARS:
        if year in done:
            continue
        cursor = "*"
        while cursor:  # follow every page of groups
            data = get({"filter": f"{FILTER},publication_year:{year}",
                        "group_by": "authorships.countries",
                        "per_page": 200, "cursor": cursor})
            for g in data["group_by"]:
                code = g["key"].rsplit("/", 1)[-1].upper()
                if len(code) != 2:
                    continue
                c = countries.setdefault(code, {"code": code, "country": g["key_display_name"], "values": {}})
                c["values"][str(year)] = g["count"]
            cursor = data["meta"].get("next_cursor") if data["group_by"] else None
        done.add(year)
        OUT.parent.mkdir(exist_ok=True)
        OUT.write_text(json.dumps({
            "metadata": {"filter": FILTER, "years": sorted(done),
                         "generatedAt": datetime.now(timezone.utc).isoformat()},
            "countries": list(countries.values()),
        }, ensure_ascii=False), encoding="utf-8")
        print(year, "done,", len(countries), "countries so far")
    print("Complete:", OUT)


if __name__ == "__main__":
    main()