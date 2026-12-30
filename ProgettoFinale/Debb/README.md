# MathImpact — AI & Mathematics Data Visualization

A static, modular data visualization website hosted on GitHub Pages exploring the impact of Artificial Intelligence on mathematics: publication trends, sustainability and peer review bottlenecks, sociological/geographic shifts, and concrete results (Millennium Prize Problems and Erdős Problems).

## Folder Structure

All project files live in the root directory of the site:

```text
.
├── index.html                  # Main HTML shell (header, side rail, footer, [data-include] slots)
├── methodology.html            # Standalone page: team roles, workflow pipeline, data cleaning & limitations
├── styles.css                  # Global styles, scrollytelling layout, and responsive rules
├── assets/
│   └── world-countries.js      # Geographic boundary data used by map visualizations
├── data/
│   ├── total_works.js          # Global publication counts (window.TOTAL_WORKS)
│   ├── math_peer_reviews.js    # Mathematics peer-review dataset
│   ├── erdos_problems.js       # Solved Erdős problems dataset (window.ERDOS_DATA)
│   └── chatgpt-traffic.js      # Auxiliary traffic/adoption dataset
├── images/                     # Illustrations, sketches, and color overlays (e.g., 1.png, 1c.png, teamBuilding.png)
├── js/
│   ├── loader.js               # Dynamically fetches HTML partials in sections/ and loads scripts
│   ├── hero.js                 # Scroll-driven behavior and pop-ups for the hero section
│   └── main.js                 # Inline datasets, curve fitting, SVG rendering, and scrollytelling stories
└── sections/
    ├── hero.html               # Opening section (#home)
    ├── breakthrough.html       # Part 1 — AI Impact & publication trends (#breakthrough)
    ├── sustainability.html     # Part 2 — Sustainability & peer review (#sustainability)
    ├── social.html             # Part 3 — Sociological / geographic impact (#social)
    └── results.html            # Part 4 — Concrete results (#results)
```

## Why This Modular Structure

- **Collaborative editing on GitHub:** Separating HTML partials (`sections/*.html`), styling (`styles.css`), dynamic loading (`js/loader.js`), datasets (`data/*.js`), and visualization logic (`js/main.js`, `js/hero.js`) minimizes merge conflicts across team members.
- **GitHub Pages compatibility:** As a static hosting environment, `js/loader.js` injects HTML sections via `fetch()` using relative paths from the project root.
- **Graceful fallbacks:** Data files expose global variables (`window.TOTAL_WORKS`, `window.ERDOS_DATA`). If any dataset is temporarily absent or incomplete, `js/main.js` falls back gracefully so the page continues to render.

## Where the Data Lives

Visualizations consume pre-processed JavaScript data files loaded directly in the browser, alongside a compact inline `DATA` object in `js/main.js`:

| Visualization / Section | Data Source | Logic / Rendering | Notes |
| :--- | :--- | :--- | :--- |
| **Hero curve** (`#home`) | `DATA.ai` in `js/main.js` | `/* hero curve */` IIFE in `js/main.js` + `js/hero.js` | `hero.js` handles scroll thresholds, center opacity, and scroll hint |
| **Breakthrough** (`#breakthrough`) | `DATA.glob` in `js/main.js` + `window.TOTAL_WORKS` (`data/total_works.js`) | `polyfit`, `MODEL`, `bigDraw(k, q)`, `STORIES.breakthrough` | Global comparison, zoom on mathematics, linear/exp/poly fits, and 2026 surge |
| **Sustainability & Peer Review** (`#sustainability`) | `DATA.ai`, `DATA.peer` in `js/main.js` + `data/math_peer_reviews.js`, `data/chatgpt-traffic.js` | `lines(...)`, `ENERGY_PH`, `STORIES.peer`, `STORIES.sustainability` | Includes placeholder for the energy consumption map |
| **Sociological / Geographic** (`#social`) | `DATA.geo` in `js/main.js` + `assets/world-countries.js` | `countries(t)`, `STORIES.social` | Top-10 countries comparison between 2019 and 2026 |
| **Millennium Prize** (`#results`) | `MP` array in `js/main.js` | `millennium(k, q)`, `STORIES.millennium` | Merged into `STORIES.results` |
| **Erdős Problems** (`#results`) | `window.ERDOS_DATA` (`data/erdos_problems.js`) | `ERDOS`, `erdosLine`, `erdos(k, q)`, `STORIES.erdos` | Merged into `STORIES.results`; uses synthetic fallback if empty |
| **Styling, colors & stage** | Constants `RED`, `INK`, `GREY`, `ENODE`, `COL` in `js/main.js` | `styles.css` + `[data-story]` mount in `js/main.js` | Section height in `vh` scales automatically with `story.steps.length` |

## Preprocessing & Data Generation

This repository is a static frontend and **does not require a build step**. The `.js` files inside `data/` are ready-to-use exports loaded via `<script>` tags in `index.html`.

- **Updating datasets:** Regenerate or replace the files in `data/` (for example, `data/total_works.js` and `data/erdos_problems.js` as referenced by `fetch_total_works.py` in `js/main.js`) while preserving their global variable names (`window.TOTAL_WORKS`, `window.ERDOS_DATA`) and expected shapes (`[year, value]` pairs or problem objects with `year`, `number`, `title`, `tags`, `source`).
- **Modifying charts or copy:** Update the corresponding drawing function and `STORIES` entry inside `js/main.js` (and the HTML partial in `sections/` if needed).
- **Methodology & caveats:** Detailed documentation on team roles, workflow pipeline, data cleaning decisions, and known limitations for each visualization is maintained on the standalone **Methodology** page (`methodology.html`).

## How to Run / Serve Locally

Because `js/loader.js` uses `fetch()` to inject HTML partials from `sections/`, opening `index.html` directly via `file://` will be blocked by browser CORS policies. Serve the repository over a local HTTP server instead.

### Option 1 — Python (recommended)
From the project root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

### Option 2 — Node.js (`npx serve`)
```bash
npx serve .
```

### Option 3 — VS Code Live Server
Open the project folder in VS Code, right-click `index.html`, and select **Open with Live Server**.

## Deployment (GitHub Pages)

1. Commit and push changes to the `main` branch.
2. Wait for the GitHub Pages workflow to complete in the **Actions** tab.
3. Perform a hard refresh (`Ctrl + Shift + R` / `Cmd + Shift + R`) or open the site in an incognito window to bypass cached assets.
4. Check the browser DevTools **Console** to verify there are no `404` errors.

> **Note:** GitHub Pages is case-sensitive. Ensure all folder and file names referenced in HTML and JavaScript (e.g., `images/teamBuilding.png`, `sections/hero.html`) match the exact casing on disk.
