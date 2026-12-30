"""Scarica i dati usati da index.html e li salva in data/ come file .js (letti con <script>):
  1. data/total_works.js       -> numero totale di lavori OpenAlex per anno (tutti i campi)
  2. data/erdos_problems.js    -> problemi di Erdős risolti, con anno di risoluzione
                                  (anni dal dataset di Tom Cunningham, + tue correzioni; ripiego: stima dalle pagine)
                                  (+ file di controllo data/erdos_check.csv e data/erdos_check_anni.csv)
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
ERDOS_BASELINE = "2025-08-31"                     # data dell'importazione iniziale del database
ERDOS_BULK_MAX = 5                                # una data condivisa da più problemi è un aggiornamento di massa, non una soluzione
ERDOS_CHECK_YEARS = (2024, 2025)                 # anni per cui scrivere il file di controllo data/erdos_check_anni.csv
# Anni di risoluzione già ricostruiti e rivisti a mano da Tom Cunningham (github.com/tecunningham/ai-discovery-data).
# Il file "years" contiene già le sue correzioni (il file "overrides" ne è il registro, con motivazione).
CUN_BASE = "https://raw.githubusercontent.com/tecunningham/ai-discovery-data/main/problems/math-erdos/"
CUN_YEARS = "erdos-solution-years.csv"
CUN_OVERRIDES = "erdos-solution-year-overrides.csv"
ERDOS_WORKERS = 8                                  # pagine scaricate in parallelo
ERDOS_CACHE = DATA / "erdos_cache.json"            # {numero: anno|null}, evita di rileggere le pagine
ERDOS_OVERRIDES = DATA / "erdos_overrides.json"    # correzioni manuali: {"728": {"year": 2025, "title": "..."}}; "exclude": true toglie il problema dal grafico

KEY = r"\[([A-Za-z]+?)(\d{2})[a-z]?\]"             # sigle di riferimento, es. [Ka94], [LiMo20]
VERBS = r"\b(?:solved|proved|proven|disproved|resolved|settled|answered|refuted)\b"
SOLVED_BY = re.compile(VERBS + r"[^.\[\]]{0,80}?" + KEY, re.I)


def full_year(two_digits):
    value = int(two_digits)
    return 2000 + value if value <= 27 else 1900 + value


def find_solution_evidence(text):
    """Restituisce (anno, frase) dove la frase è il testo da cui l'anno è stato ricavato.
    Le sigle che iniziano con 'Er' sono articoli di Erdős (quando il problema è stato posto) e si ignorano."""
    text = re.sub(r"\s+", " ", text)
    for m in SOLVED_BY.finditer(text):
        if m.group(1).lower() != "er":
            return full_year(m.group(2)), text[max(0, m.start() - 60):m.end() + 80].strip()
    for sentence in re.split(r"(?<=[.!?])\s+", text):
        if not re.search(VERBS, sentence, re.I):
            continue
        for m in re.finditer(KEY, sentence):
            if m.group(1).lower() not in ("er", "gu"):
                return full_year(m.group(2)), sentence[:300]
        years = re.findall(r"\b(19[3-9]\d|20[0-2]\d)\b", sentence)
        if years:
            return int(years[0]), sentence[:300]
    return None, None


DOUBT = [("improv", "miglioramento"), ("independent", "risultato indipendente"), ("unaware", "risultato precedente"),
         ("previous work", "risultato precedente"), ("partial", "risultato parziale"),
         ("lower bound", "solo un limite"), ("upper bound", "solo un limite"), ("implies", "risultato collegato"),
         ("observ", "osservazione"), ("noted", "osservazione"), ("using the work", "usa un lavoro precedente"),
         ("GPT", "soluzione con IA: anno forse successivo"), ("Lean", "data = formalizzazione?")]


def doubt_flags(frase, source, state):
    """Motivi per cui l'anno di un problema andrebbe controllato a mano (solo per il file di controllo)."""
    if source == "database":
        return "data di aggiornamento del database"
    found = []
    for word, reason in DOUBT:
        if word == "Lean":
            continue
        if word.lower() in frase.lower() and reason not in found:
            found.append(reason)
    return " / ".join(found)


def estimate_solution_year(text):
    """Anno stimato dalla sigla citata accanto a 'solved/proved by ...'."""
    return find_solution_evidence(text)[0]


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


def load_cunningham():
    """Scarica i due CSV (con copia locale in data/) e restituisce {numero: {year, basis, reference, note}}.
    Se il download fallisce usa la copia locale, se esiste."""
    import csv, io
    texts = {}
    for name in (CUN_YEARS, CUN_OVERRIDES):
        local = DATA / name
        try:
            texts[name] = get_text(CUN_BASE + name)
            DATA.mkdir(exist_ok=True)
            local.write_text(texts[name], encoding="utf-8")
        except RuntimeError as error:
            if not local.exists():
                raise RuntimeError(f"Non riesco a scaricare {name} e non c'è una copia locale: {error}") from error
            print(f"  attenzione: uso la copia locale di {name} ({error})")
            texts[name] = local.read_text(encoding="utf-8")
    data = {}
    for row in csv.DictReader(io.StringIO(texts[CUN_YEARS])):
        year = row["solution_year"].strip()
        data[row["problem"].strip()] = {"year": int(year) if year else None, "basis": row["basis"],
                                        "reference": row["reference"], "note": ""}
    for row in csv.DictReader(io.StringIO(texts[CUN_OVERRIDES])):
        n = row["problem"].strip()
        if n in data:
            data[n]["note"] = row["note"]
            if data[n]["year"] is None and row["solution_year"].strip():   # per sicurezza: il file years dovrebbe già contenerlo
                data[n]["year"] = int(row["solution_year"])
    return data


def fetch_erdos():
    try:
        import yaml
    except ImportError as error:
        raise RuntimeError("Serve PyYAML:  pip install pyyaml") from error
    entries = yaml.safe_load(get_text(ERDOS_YAML))
    if not isinstance(entries, list):
        raise RuntimeError("Formato inatteso nel database dei problemi di Erdős.")
    overrides = {str(k): v for k, v in json.loads(ERDOS_OVERRIDES.read_text()).items()} if ERDOS_OVERRIDES.exists() else {}

    solved, states = [], {}
    for entry in entries:
        number = str(entry.get("number", "")).strip()
        status = entry.get("status")
        state = status.get("state") if isinstance(status, dict) else status
        updated = status.get("last_update") if isinstance(status, dict) else entry.get("last_update")
        updated = updated.isoformat()[:10] if hasattr(updated, "isoformat") else (str(updated)[:10] if updated else None)
        if number.isdigit() and str(state or "").split("(")[0].strip().lower() in ERDOS_SOLVED:
            if overrides.get(number, {}).get("exclude"):
                print(f"  #{number} escluso a mano (erdos_overrides.json)")
                continue
            solved.append((number, entry, updated))
            states[number] = str(state)

    # La data di aggiornamento del database serve SOLO come ripiego, e solo se è una data "isolata":
    # dopo l'importazione iniziale e condivisa da pochi problemi (le date condivise da molti sono aggiornamenti di massa).
    dates = collections.Counter(u for _, _, u in solved)
    print(f"Date di aggiornamento più frequenti: {dates.most_common(5)}")
    # Gli stati "(Lean)" sono esclusi: la loro data è quasi sempre quella della formalizzazione, non della soluzione.
    recent = {n: int(u[:4]) for n, _, u in solved
              if u and u > ERDOS_BASELINE and dates[u] <= ERDOS_BULK_MAX and "lean" not in states[n].lower()}
    lean_skipped = sum(1 for n, _, u in solved
                       if u and u > ERDOS_BASELINE and dates[u] <= ERDOS_BULK_MAX and "lean" in states[n].lower())
    print(f"{lean_skipped} problemi con stato '(Lean)' esclusi dal ripiego (restano senza anno se la pagina non lo dà).")
    bulk = sum(1 for _, _, u in solved if u and u > ERDOS_BASELINE and dates[u] > ERDOS_BULK_MAX)
    print(f"{len(recent)} problemi con data di aggiornamento isolata (ripiego); {bulk} ignorati perché in date di massa.")

    cun = load_cunningham()
    missing = [n for n, _, _ in solved if n not in cun]
    dated = sum(1 for n, _, _ in solved if cun.get(n, {}).get("year"))
    print(f"Dataset Cunningham: {len(cun)} problemi, {dated} datati tra quelli risolti oggi; "
          f"{len(missing)} problemi risolti non sono nel dataset (li stimo dalle pagine).")

    needed = [n for n, _, _ in solved if not overrides.get(n, {}).get("year") and n not in cun]
    print(f"Stimo l'anno di risoluzione da {len(needed)} pagine (poi in cache)…")
    guessed = estimated_years(needed)

    problems, undated = [], 0
    check = []  # problemi datati con il ripiego del database: da controllare a mano
    for number, entry, updated in solved:
        override = overrides.get(number, {})
        curated = override.get("year")
        extra = {}
        if curated:
            year, source = int(curated), "curated"
        elif number in cun:
            # dataset rivisto: se lì il problema è senza anno, resta senza anno (non uso stime meno controllate)
            year, source = cun[number]["year"], "estimated"
            extra = {"basis": cun[number]["basis"], "reference": cun[number]["reference"]}
        else:
            year = guessed.get(number) or recent.get(number)
            source = "estimated" if guessed.get(number) else "database"
        if year is None:
            undated += 1
            continue
        problems.append({"number": int(number), "title": override.get("title") or f"Erdős Problem #{number}",
                         "year": year, "tags": [str(t) for t in (entry.get("tags") or [])],
                         "source": source, **extra})
    for p_ in problems:
        if p_["source"] == "database":
            n = str(p_["number"])
            check.append((p_["year"], p_["number"], states[n], next(u for k, _, u in solved if k == n)))
    check.sort()
    lean = sum("lean" in s.lower() for _, _, s, _ in check)
    print(f"\nControllo dei {len(check)} problemi datati con il database ({lean} con stato '(Lean)'):")
    report = ["anno;numero;stato;data_aggiornamento;pagina"]
    for year, number, state, updated in check:
        print(f"  #{number}: {state} · {updated}")
        report.append(f"{year};{number};{state};{updated};https://www.erdosproblems.com/{number}")
    (DATA / "erdos_check.csv").write_text("\n".join(report) + "\n", encoding="utf-8")
    print("Elenco salvato in data/erdos_check.csv\n")

    # Controllo degli anni scelti: per ogni problema, la frase della pagina da cui è stato ricavato l'anno
    # (non cambia il modo in cui i problemi vengono contati).
    updated_by = {n: u for n, _, u in solved}
    picked = [p_ for p_ in problems if p_["year"] in ERDOS_CHECK_YEARS]

    def evidence(p_):
        n = str(p_["number"])
        if p_["source"] == "curated":
            return "(anno inserito a mano)"
        if p_["source"] == "database":
            return "(data di aggiornamento del database)"
        if p_.get("basis"):
            return f"(dataset Cunningham: {p_['basis']} · {p_['reference']})"
        try:
            return find_solution_evidence(page_text(get_text(ERDOS_PAGE.format(number=n))))[1] or ""
        except RuntimeError:
            return "(pagina non scaricabile)"

    print(f"Leggo di nuovo {len(picked)} pagine per il controllo degli anni {ERDOS_CHECK_YEARS}…")
    with ThreadPoolExecutor(max_workers=ERDOS_WORKERS) as pool:
        frasi = list(pool.map(evidence, picked))
    rows = ["anno;numero;fonte;stato;data_aggiornamento;da_verificare;frase_origine;pagina"]
    for p_, frase in sorted(zip(picked, frasi), key=lambda t: (t[0]["year"], t[0]["number"])):
        n = str(p_["number"])
        frase = frase.replace(";", ",").replace('"', "'")
        flags = doubt_flags(frase, p_["source"], states[n])
        rows.append(f'{p_["year"]};{n};{p_["source"]};{states[n]};{updated_by[n]};{flags};"{frase}";https://www.erdosproblems.com/{n}')
    (DATA / "erdos_check_anni.csv").write_text("\n".join(rows) + "\n", encoding="utf-8-sig")
    print(f"Elenco salvato in data/erdos_check_anni.csv ({len(picked)} problemi)\n")
    if not problems:
        raise RuntimeError("Nessun problema risolto trovato: il formato del database potrebbe essere cambiato.")
    problems.sort(key=lambda p: (p["year"], p["number"]))
    payload = {"metadata": {"source": "teorth/erdosproblems + erdosproblems.com; years: tecunningham/ai-discovery-data",
                            "undated": undated},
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

