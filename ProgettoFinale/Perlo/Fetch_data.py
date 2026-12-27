"""Scarica i dati usati da index.html e li salva in data/ come file .js (letti con <script>):
  1. data/total_works.js       -> numero totale di lavori OpenAlex per anno (tutti i campi)
  2. data/erdos_problems.js    -> problemi di Erdős risolti, con anno (stimato) di risoluzione
  3. data/math_peer_reviews.js -> paper di matematica (field 26) e peer review per anno
Uso:  python fetch_total_works.py        (opzionale: OPENALEX_API_KEY, OPENALEX_MAILTO)
Per la parte Erdős serve PyYAML:  pip install pyyaml
Ogni parte è indipendente: se una fallisce, l'altra viene comunque scritta."""
import collections, html, json, os, pathlib, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

DATA = pathlib.Path(__file__).parent / "data"
UA = {"User-Agent": "MathImpact/1.0"}


def get_text(url, retries=4):
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=45) as r:
                return r.read().decode("utf-8")
        except Exception as error:
            if attempt == retries - 1:
                raise RuntimeError(f"Impossibile scaricare {url}: {error}") from error
            time.sleep(1.5 * 2 ** attempt)


# ---------------------------------------------------------------- 1. Lavori totali
def fetch_total_works():
    params = {"filter": "publication_year:2000-2026", "group_by": "publication_year", "per_page": 200,
              "mailto": os.getenv("OPENALEX_MAILTO", "")}
    if os.getenv("OPENALEX_API_KEY"):
        params["api_key"] = os.environ["OPENALEX_API_KEY"]
    url = "https://api.openalex.org/works?" + urllib.parse.urlencode({k: v for k, v in params.items() if v})
    groups = json.loads(get_text(url))["group_by"]
    rows = sorted([int(g["key"]), g["count"]] for g in groups)
    out = DATA / "total_works.js"
    out.parent.mkdir(exist_ok=True)
    out.write_text("window.TOTAL_WORKS=" + json.dumps(rows) + ";\n")
    print("Scritto", out, "-", len(rows), "anni")


def fetch_math_peer_reviews():
    def query_by_year(extra_filter=""):
        flt = "topics.field.id:26,publication_year:2000-2026" + (f",{extra_filter}" if extra_filter else "")
        params = {"filter": flt, "group_by": "publication_year", "per_page": 200,
                  "mailto": os.getenv("OPENALEX_MAILTO", "")}
        if os.getenv("OPENALEX_API_KEY"):
            params["api_key"] = os.environ["OPENALEX_API_KEY"]
        url = "https://api.openalex.org/works?" + urllib.parse.urlencode({k: v for k, v in params.items() if v})
        groups = json.loads(get_text(url))["group_by"]
        return sorted([int(g["key"]), g["count"]] for g in groups)

    papers = query_by_year()
    reviews = query_by_year("type:peer-review")
    out = DATA / "math_peer_reviews.js"
    out.parent.mkdir(exist_ok=True)
    out.write_text("window.MATH_PEER_REVIEWS=" + json.dumps({"papers": papers, "reviews": reviews}) + ";\n")
    print("Scritto", out, "-", len(papers), "anni paper,", len(reviews), "anni peer review")


# ---------------------------------------------------------------- 2. Problemi di Erdős
ERDOS_YAML = "https://raw.githubusercontent.com/teorth/erdosproblems/main/data/problems.yaml"
ERDOS_PAGE = "https://www.erdosproblems.com/{number}"
ERDOS_SOLVED = {"proved", "disproved", "solved"}
ERDOS_BASELINE = "2025-08-31"                     # data dell'importazione iniziale del database: gli aggiornamenti successivi sono cambi di stato reali
ERDOS_WORKERS = 8                                  # pagine scaricate in parallelo
ERDOS_CACHE = DATA / "erdos_cache.json"            # {numero: anno|null}, evita di rileggere le pagine
ERDOS_OVERRIDES = DATA / "erdos_overrides.json"    # correzioni manuali: {"728": {"year": 2025, "title": "..."}}

KEY = r"\[([A-Za-z]+?)(\d{2})[a-z]?\]"             # sigle di riferimento, es. [Ka94], [LiMo20]
VERBS = r"\b(?:solved|proved|proven|disproved|resolved|settled|answered|refuted)\b"
SOLVED_BY = re.compile(VERBS + r"[^.\[\]]{0,80}?" + KEY, re.I)


def full_year(two_digits):
    value = int(two_digits)
    return 2000 + value if value <= 27 else 1900 + value


def estimate_solution_year(text):
    """Anno stimato dalla sigla citata accanto a 'solved/proved by ...'.
    Le sigle che iniziano con 'Er' sono articoli di Erdős (quando il problema è stato posto) e si ignorano."""
    text = re.sub(r"\s+", " ", text)
    for m in SOLVED_BY.finditer(text):
        if m.group(1).lower() != "er":
            return full_year(m.group(2))
    for sentence in re.split(r"(?<=[.!?])\s+", text):
        if not re.search(VERBS, sentence, re.I):
            continue
        for m in re.finditer(KEY, sentence):
            if m.group(1).lower() not in ("er", "gu"):
                return full_year(m.group(2))
        years = re.findall(r"\b(19[3-9]\d|20[0-2]\d)\b", sentence)
        if years:
            return int(years[0])
    return None


def page_text(page_html):
    page_html = re.sub(r"(?is)<(script|style)\b.*?</\1>", " ", page_html)
    return html.unescape(re.sub(r"(?s)<[^>]+>", " ", page_html))


def estimated_years(numbers):
    DATA.mkdir(exist_ok=True)
    cache = json.loads(ERDOS_CACHE.read_text()) if ERDOS_CACHE.exists() else {}
    todo = [n for n in numbers if n not in cache]

    def read(number):
        try:
            return number, estimate_solution_year(page_text(get_text(ERDOS_PAGE.format(number=number))))
        except RuntimeError as error:
            print(f"  saltato #{number}: {error}")
            return number, "failed"

    with ThreadPoolExecutor(max_workers=ERDOS_WORKERS) as pool:
        for position, (number, year) in enumerate(pool.map(read, todo), 1):
            if year != "failed":
                cache[number] = year
            if position % 50 == 0:
                print(f"  lette {position}/{len(todo)} pagine…")
                ERDOS_CACHE.write_text(json.dumps(cache))
    ERDOS_CACHE.write_text(json.dumps(cache))
    return {n: cache.get(n) for n in numbers}


def fetch_erdos():
    try:
        import yaml
    except ImportError as error:
        raise RuntimeError("Serve PyYAML:  pip install pyyaml") from error
    entries = yaml.safe_load(get_text(ERDOS_YAML))
    if not isinstance(entries, list):
        raise RuntimeError("Formato inatteso nel database dei problemi di Erdős.")
    overrides = {str(k): v for k, v in json.loads(ERDOS_OVERRIDES.read_text()).items()} if ERDOS_OVERRIDES.exists() else {}

    solved = []
    for entry in entries:
        number = str(entry.get("number", "")).strip()
        # informal_status = stato matematico del problema. "status" cambia anche quando viene aggiunta o
        # aggiornata la formalizzazione in Lean: con quello centinaia di problemi finivano nel 2026.
        status = entry.get("informal_status") or entry.get("status")
        state = status.get("state") if isinstance(status, dict) else status
        updated = status.get("last_update") if isinstance(status, dict) else entry.get("last_update")
        updated = updated.isoformat()[:10] if hasattr(updated, "isoformat") else (str(updated)[:10] if updated else None)
        if number.isdigit() and str(state or "").split("(")[0].strip().lower() in ERDOS_SOLVED:
            solved.append((number, entry, updated))

    # Problemi il cui stato è cambiato DOPO l'importazione iniziale: l'anno dell'aggiornamento è affidabile
    # (e corregge sia i problemi senza anno sia quelli datati col vecchio articolo citato nella pagina).
    recent = {n: int(u[:4]) for n, _, u in solved if u and u > ERDOS_BASELINE}
    dates = collections.Counter(u for _, _, u in solved)
    print(f"Date di aggiornamento più frequenti: {dates.most_common(3)}")
    print(f"{len(recent)} problemi aggiornati dopo il {ERDOS_BASELINE}: uso l'anno dell'aggiornamento.")

    needed = [n for n, _, _ in solved if not overrides.get(n, {}).get("year") and n not in recent]
    print(f"Stimo l'anno di risoluzione da {len(needed)} pagine (poi in cache)…")
    guessed = estimated_years(needed)

    problems, undated = [], 0
    for number, entry, updated in solved:
        override = overrides.get(number, {})
        curated = override.get("year")
        year = int(curated) if curated else (recent.get(number) or guessed.get(number))
        if year is None:
            undated += 1
            continue
        problems.append({"number": int(number), "title": override.get("title") or f"Erdős Problem #{number}",
                         "year": year, "tags": [str(t) for t in (entry.get("tags") or [])],
                         "source": "curated" if curated else ("database" if number in recent else "estimated")})
    if not problems:
        raise RuntimeError("Nessun problema risolto trovato: il formato del database potrebbe essere cambiato.")
    problems.sort(key=lambda p: (p["year"], p["number"]))
    payload = {"metadata": {"source": "teorth/erdosproblems + erdosproblems.com", "undated": undated},
               "problems": problems}
    out = DATA / "erdos_problems.js"
    out.parent.mkdir(exist_ok=True)
    out.write_text("window.ERDOS_DATA=" + json.dumps(payload, ensure_ascii=False) + ";\n", encoding="utf-8")
    print("Scritto", out, "-", len(problems), "problemi,", undated, "senza anno")


if __name__ == "__main__":
    errors = []
    for step in (fetch_erdos, fetch_total_works, fetch_math_peer_reviews):
        try:
            step()
        except Exception as error:
            print(f"Passo {step.__name__} fallito: {error}")
            errors.append(error)
    if errors:
        raise SystemExit(1)

