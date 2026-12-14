# Recipe reader (web front) and Spanish localisation — design

## Intent

Recipes stay as plain Markdown: simple to write and edit, readable as-is on GitHub. A static web page reads those same files and shows each recipe as a card like the ones the assistant renders in chat (servings selector, flame, timers, tips, nutrition and cost). English is the default; a recipe may also have a localised Spanish version, and the page then offers an EN/ES switch. It is for following recipes while cooking (phone-friendly) and is the base of the future public GitHub Pages site.

## Goals

- Read `recipes/*.md` and the CSVs directly: edit a Markdown file, reload, see the change. No build step, no dependencies to install.
- Home page lists recipes (title, time, servings, cost per serving). Recipe page renders the card.
- EN default. If `recipes/es/<slug>.md` exists, show an EN/ES switch; remember the choice between visits. The home page shows each recipe once (3 recipes, 6 files).
- Spanish is a localisation, not a literal translation (see below).

## Non-goals

- Spanish supermarket prices (the cook chose plain AUD→EUR conversion).
- Per-recipe scaling logic (water 4 L → 6 L, extra batches). The page shows the `## Scaling` rules as a note instead.
- Photos (still undecided), search, tags filter, accounts, editing in the browser.

## Anti-goals

- A second source of truth: the page never holds recipe data of its own; everything comes from the Markdown and CSVs.
- Markdown made ugly to suit the parser.

## Approaches considered

1. **Static page that parses the Markdown in the browser (chosen).** One `site/` folder, plain HTML/CSS/JS, works on GitHub Pages as-is, edits show on reload. Cost: the parser depends on the recipe format staying consistent, so METHOD.md gets the rules.
2. Static site generator (Jekyll/Eleventy) building HTML from the Markdown: more robust parsing, but needs a build step and tooling for a 3-recipe site.
3. Recipe data in JSON/YAML with Markdown generated from it: easy for the page, but the cook wants Markdown as the simple editing format.

## Files

- `recipes/<slug>.md` — English (unchanged format).
- `recipes/es/<slug>.md` — Spanish, same slug, same structure with Spanish headings (`## Ingredientes`, `## Pasos`, `## Escalado`, `## Coste y nutrición`, `## Variantes y sustituciones`, `## Fuentes`). Ingredient table keeps the same ids so `calc.py` works on it.
- `recipes/README.md` — the recipe list with links (EN and ES). Useful on GitHub and the page reads it to know which recipes and translations exist (GitHub Pages can't list folders).
- `data/ingredients.csv` — new `name_es` column.
- `data/fx.csv` — `date,from,to,rate,source`; latest AUD→EUR rate wins.
- `site/index.html`, `site/app.js`, `site/style.css` — the page. Card look taken from `templates/recipe-card.html`, with its own light/dark colours.
- `calc.py --es` — writes the Spanish calc block: EUR at the latest rate, salt (g) instead of sodium, Spanish headers.

## Parsing (from the existing format)

- `# Title`, then `servings:` / `time:` / `tags:` lines, then the description paragraph.
- Ingredients table → names from `ingredients.csv` (`name` / `name_es`), grams scaled by the selector. The `Also:` line shown under the list.
- Steps: `N. **Title** (flame, time). Text` and `- Tip:` / `- Consejo:`. Flame words: high/medium/low/no heat ↔ fuego alto/medio/bajo/sin fuego. Time `30 s` / `9 min` → timer (start/pause/reset, beep).
- Selector: scales the ingredient table, cost total, and `N g` / `N ml` quantities in step text. Timers and batch rules do not change; the `## Scaling` / `## Escalado` text is shown next to the selector.
- Nutrition and cost: per-serving row of the calc block. EN: AUD, sodium, FSANZ %DI (2079 kcal, 50 g protein, 310 g carbs, 90 g sugars, 70 g fat, 24 g sat fat, 30 g fibre, 2300 mg sodium). ES: EUR, salt = sodium × 2.5 / 1000, EU reference intakes (2000 kcal, 50 g protein, 260 g carbs, 90 g sugars, 70 g fat, 20 g sat fat, 6 g salt; fibre 25 g, EFSA). ≥50% highlighted, calorie bar.
- Variations and Sources rendered as lists with links.

## Spanish localisation rules

- Natural Spanish (Spain), not literal: cooking verbs and cut names a Spanish cook uses, metric and Spanish units (cucharadita), comma decimals.
- Products: name the Spanish equivalent and add a note when it differs (e.g. Australian middle bacon → bacon ahumado / panceta en lonchas; Coles shredded tasty → queso rallado para fundir).
- Prices: AUD converted to EUR at the rate in `fx.csv`, with the rate and date shown ("precios de Coles convertidos a euros").

## Running

Locally: `python3 -m http.server` from the repo root, open `http://localhost:8000/site/`. Later: GitHub Pages (needs the repo public, or GitHub Pro for a private one).

## Left to the builder

Exact visual details (spacing, colours) following the chat card; markdown subset for inline text (bold, links); error message when a file is missing or malformed.
