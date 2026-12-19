"""Scarica da OpenAlex il numero totale di lavori pubblicati per anno (tutti i campi)
e lo salva in data/total_works.js, letto da index.html per il primo passo del grafico.
Uso:  python fetch_total_works.py        (opzionale: OPENALEX_API_KEY, OPENALEX_MAILTO)"""
import json, os, pathlib, urllib.parse, urllib.request

params = {"filter": "publication_year:2000-2026", "group_by": "publication_year", "per_page": 200,
          "mailto": os.getenv("OPENALEX_MAILTO", "")}
if os.getenv("OPENALEX_API_KEY"):
    params["api_key"] = os.environ["OPENALEX_API_KEY"]
url = "https://api.openalex.org/works?" + urllib.parse.urlencode({k: v for k, v in params.items() if v})
with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "MathImpact/1.0"})) as r:
    groups = json.load(r)["group_by"]
rows = sorted([int(g["key"]), g["count"]] for g in groups)
out = pathlib.Path(__file__).parent / "data" / "total_works.js"
out.parent.mkdir(exist_ok=True)
out.write_text("window.TOTAL_WORKS=" + json.dumps(rows) + ";\n")
print("Scritto", out, "-", len(rows), "anni")
