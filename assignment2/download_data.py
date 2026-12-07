#!/usr/bin/env python3
"""Download the mathematics publication data used by the data story."""

import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


BASE_URL = "https://api.openalex.org/works"
CONTACT_EMAIL = os.environ.get("OPENALEX_EMAIL", "research@example.org")
API_KEY = os.environ.get("OPENALEX_API_KEY", "").strip()
MATH_FILTER = "topics.field.id:26"
FIRST_YEAR = 2000
LAST_COMPLETE_YEAR = datetime.now(timezone.utc).year
UNIVERSITY_FIRST_YEAR = 2019
UNIVERSITIES = {
    "Princeton": "I20089843",
    "Harvard": "I136199984",
    "University of Genoa": "I83816512",
}
OUTPUT = Path(__file__).resolve().parent / "data" / "math_story.json"
MILLENNIUM_OUTPUT = Path(__file__).resolve().parent / "data" / "millennium.json"

# Millennium Prize Problems (Clay Mathematics Institute). Hand-curated: the dates
# are the public announcement dates of each resolution, and "status" is either
# "official" (accepted) or "claimed" (announced, still being evaluated).
# Add an entry here when another problem is resolved; the chart updates itself.
MILLENNIUM_STATUS_DATE = "2026-12-07"
MILLENNIUM_ANNOUNCEMENT = {
    "date": "2000-05-24",
    "label": "The Clay Mathematics Institute announces seven Millennium Prize Problems in Paris.",
}
MILLENNIUM_EVENTS = [
    {
        "id": "poincare",
        "title": "Poincaré conjecture",
        "date": "2002-11-11",
        "status": "official",
        "solver": "Grigori Perelman",
        "note": "Preprints 2002–2003; the Millennium Prize was awarded in 2010 and declined.",
    },
    {
        "id": "navier-stokes",
        "title": "Navier–Stokes existence and smoothness",
        "date": "2026-09-08",
        "status": "claimed",
        "solver": "OpenAI (AI system)",
        "note": "Announced by OpenAI; the Clay Institute is monitoring the claim.",
    },
    {
        "id": "riemann",
        "title": "Riemann Hypothesis",
        "date": "2026-11-20",
        "status": "claimed",
        "solver": "Levent Alpöge",
        "note": "Announced as found and formally verified; evaluation by the Clay Institute is ongoing.",
    },
]


def fetch_openalex(params: dict[str, str]) -> dict:
    request = Request(
        f"{BASE_URL}?{urlencode(params)}",
        headers={"User-Agent": f"MathDataStory/1.0 (mailto:{CONTACT_EMAIL})"},
    )
    for attempt in range(4):
        try:
            with urlopen(request, timeout=45) as response:
                return json.load(response)
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 3:
                detail = error.read(300).decode("utf-8", errors="replace")
                raise RuntimeError(f"OpenAlex returned HTTP {error.code}: {detail}") from error
            time.sleep(1.5 * (2**attempt))
        except URLError as error:
            if attempt == 3:
                raise RuntimeError(f"Could not reach OpenAlex: {error.reason}") from error
            time.sleep(1.5 * (2**attempt))
    raise RuntimeError("OpenAlex request failed after all retries.")


def fetch_year_counts(filters: str, first_year: int, last_year: int) -> dict[int, int]:
    """Fetch OpenAlex's publication-year aggregation for the supplied filters."""
    params = {
        "filter": f"{filters},publication_year:{first_year}-{last_year}",
        "group_by": "publication_year",
        "per_page": 200,
        "mailto": CONTACT_EMAIL,
    }
    if API_KEY:
        params["api_key"] = API_KEY

    payload = fetch_openalex(params)
    return {
        int(bucket["key"]): int(bucket["count"])
        for bucket in payload.get("group_by", [])
        if bucket.get("key") not in (None, "null")
    }


def fetch_paper_author_counts(
    filters: str, first_year: int, last_year: int
) -> list[dict[str, int]]:
    """Fetch yearly paper frequencies grouped by each paper's author count."""
    paper_counts = []
    for year in range(first_year, last_year + 1):
        params = {
            "filter": f"{filters},publication_year:{year}",
            "group_by": "authors_count",
            "per_page": 200,
            "mailto": CONTACT_EMAIL,
        }
        if API_KEY:
            params["api_key"] = API_KEY

        payload = fetch_openalex(params)
        paper_counts.extend(
            {
                "year": year,
                "authors": int(bucket["key"]),
                "papers": int(bucket["count"]),
            }
            for bucket in payload.get("group_by", [])
            if bucket.get("key") not in (None, "null")
        )
    return paper_counts


def write_millennium() -> None:
    """Write the (static) Millennium Prize Problems timeline data."""
    payload = {
        "status_as_of": MILLENNIUM_STATUS_DATE,
        "source_url": "https://www.claymath.org/millennium-problems/",
        "announcement": MILLENNIUM_ANNOUNCEMENT,
        "events": MILLENNIUM_EVENTS,
    }
    MILLENNIUM_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    MILLENNIUM_OUTPUT.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Saved Millennium Prize Problems timeline to {MILLENNIUM_OUTPUT}")


def main() -> None:
    write_millennium()
    if LAST_COMPLETE_YEAR < UNIVERSITY_FIRST_YEAR:
        raise RuntimeError("The current year is earlier than the configured university series.")

    print(f"Fetching mathematics publication counts ({FIRST_YEAR}–{LAST_COMPLETE_YEAR})…")
    global_counts = fetch_year_counts(MATH_FILTER, FIRST_YEAR, LAST_COMPLETE_YEAR)
    global_series = [
        {"year": year, "works": global_counts.get(year, 0)}
        for year in range(FIRST_YEAR, LAST_COMPLETE_YEAR + 1)
    ]

    print(f"Fetching paper counts by author team ({FIRST_YEAR}–{LAST_COMPLETE_YEAR})…")
    paper_author_counts = fetch_paper_author_counts(
        MATH_FILTER, FIRST_YEAR, LAST_COMPLETE_YEAR
    )

    university_series = []
    for name, institution_id in UNIVERSITIES.items():
        print(f"Fetching {name} ({UNIVERSITY_FIRST_YEAR}–{LAST_COMPLETE_YEAR})…")
        counts = fetch_year_counts(
            f"{MATH_FILTER},authorships.institutions.id:{institution_id}",
            UNIVERSITY_FIRST_YEAR,
            LAST_COMPLETE_YEAR,
        )
        base_count = counts.get(UNIVERSITY_FIRST_YEAR, 0)
        if base_count == 0:
            raise RuntimeError(
                f"OpenAlex returned no works for {name} in {UNIVERSITY_FIRST_YEAR}; "
                "cannot calculate its 2019-based publication index."
            )
        university_series.append({
            "name": name,
            "openalex_id": institution_id,
            "years": [
                {
                    "year": year,
                    "works": counts.get(year, 0),
                    "index": round(counts.get(year, 0) / base_count * 100, 1),
                }
                for year in range(UNIVERSITY_FIRST_YEAR, LAST_COMPLETE_YEAR + 1)
            ],
        })

    payload = {
        "metadata": {
            "source": "OpenAlex works API",
            "source_url": BASE_URL,
            "topic_filter": MATH_FILTER,
            "first_year": FIRST_YEAR,
            "last_complete_year": LAST_COMPLETE_YEAR,
            "university_first_year": UNIVERSITY_FIRST_YEAR,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        },
        "global": global_series,
        "paper_author_counts": paper_author_counts,
        "universities": university_series,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved dataset to {OUTPUT}")


if __name__ == "__main__":
    main()
