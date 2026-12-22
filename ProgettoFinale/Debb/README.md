# MathImpact - AI & Mathematics Data Visualization

Progetto di data visualization statica (ospitato su GitHub Pages) sull'impatto dell'Intelligenza Artificiale sulla matematica. Le modifiche modulari sono state spostate nella **cartella centrale** del repository (non più sotto `ProgettoFinale/Debb/`).

## Struttura del progetto (cartella centrale)

```text
.
|-- index.html                 # Scheletro HTML, header, rail, footer e slot [data-include]
|-- styles.css                 # Stili globali, layout scrollytelling e responsive
|-- data/
   |-- total_works.js         # Serie storica globale (window.TOTAL_WORKS)
   '-- erdos_problems.js      # Database / export problemi di Erdős (window.ERDOS_DATA)
|-- js/
    |-- loader.js              # Carica i partial HTML via fetch() e avvia gli script
    |-- hero.js                # Logica di scroll e visibilità dei popup nell'hero
    |-- main.js                # Dataset inline, calcolo curve, SVG e storie scrollytelling
'-- sections/
    |-- hero.html              # Sezione iniziale (#home)
    |-- breakthrough.html      # Sezione AI Impact / breakthrough
    |-- sustainability.html    # Sezione Sustainability
    |-- social.html            # Sezione Sociological
    '-- results.html           # Sezione Concrete Results
```

## Perché questa divisione

- **Collaborazione su GitHub senza conflitti**: separare layout (`sections/*.html`), stile (`styles.css`), caricamento (`js/loader.js`), dati (`data/*.js`) e logica (`js/main.js`, `js/hero.js`) riduce le sovrapposizioni tra membri del team.
- **Compatibilità con GitHub Pages**: essendo un hosting statico, `js/loader.js` inietta le sezioni tramite `fetch()` usando percorsi relativi rispetto alla root del progetto.
- **Resilienza ai dati**: i file in `data/` espongono variabili globali (`window.TOTAL_WORKS` e `window.ERDOS_DATA`) per evitare 404; `js/main.js` mantiene comunque fallback quando mancano dati completi.

## Dove intervenire per modificare i singoli grafici

La maggior parte della generazione SVG e degli step narrativi è concentrata in `js/main.js`, mentre i dataset esterni stanno in `data/`.

| Grafico / Sezione | Dati | Logica / Rendering | Note |
| :--- | :--- | :--- | :--- |
| **Hero curve** (`#home`) | `DATA.ai` in `js/main.js` | IIFE `/* hero curve */` in `js/main.js` + `js/hero.js` | `hero.js` gestisce soglie di scroll, opacità del centro e hint |
| **Breakthrough** (`#breakthrough`) | `DATA.glob` in `js/main.js` + `window.TOTAL_WORKS` (`data/total_works.js`) | `polyfit`, `MODEL`, `bigDraw(k, q)`, `STORIES.breakthrough` | Include confronto globale, zoom su matematica, fit (lineare/esponenziale/polinomiale) e boom 2026 |
| **Sustainability & Peer review** (`#sustainability`) | `DATA.ai`, `DATA.peer` in `js/main.js` | `lines(...)`, `ENERGY_PH`, `STORIES.peer`, `STORIES.sustainability` | Include placeholder per la mappa energetica |
| **Social / Geografico** (`#social`) | `DATA.geo` in `js/main.js` | `countries(t)`, `STORIES.social` | Confronto top-10 paesi tra 2019 e 2026 |
| **Millennium Prize** (`#results`) | Array `MP` in `js/main.js` | `millennium(k, q)`, `STORIES.millennium` | Aggregato in `STORIES.results` |
| **Erdős** (`#results`) | `window.ERDOS_DATA` (`data/erdos_problems.js`) | `ERDOS`, `erdosLine`, `erdos(k, q)`, `STORIES.erdos` | Aggregato in `STORIES.results`; ha fallback sintetico se vuoto |
| **Colori, layout e stage** | Costanti `RED`, `INK`, `GREY`, `ENODE`, `COL` in `js/main.js` | `styles.css` + mount `[data-story]` in `js/main.js` | L'altezza in `vh` di ogni sezione scrolly scala con `story.steps.length` |

## Flusso di modifica consigliato

1. **Aggiornare solo i numeri**: modifica `data/total_works.js`, `data/erdos_problems.js` o l'oggetto `DATA` in `js/main.js` mantenendo invariati nomi globali e formati.
2. **Modificare testi, step o disegno**: aggiorna la funzione corrispondente e la voce in `STORIES` dentro `js/main.js` (e, se serve, il markup del partial in `sections/`).
3. **Isolare un grafico per lavoro parallelo**: estrai il modulo in una sottocartella (es. `js/charts/erdos.js`) e caricalo in `js/loader.js` prima di `js/main.js`, così il team non tocca sempre `js/main.js`.
4. **Verifica dopo il push**: controlla il completamento del deploy di GitHub Pages, apri la pagina in incognito o fai hard refresh (`Ctrl + Shift + R`) e verifica che la Console non riporti 404.
````[cite: 1, 6, 8, 9]