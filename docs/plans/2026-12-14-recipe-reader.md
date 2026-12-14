# Recipe reader and Spanish localisation — Implementation Plan

**Goal:** A static page in `site/` that renders `recipes/*.md` as interactive cards, with Spanish versions in `recipes/es/` and an EN/ES switch.

**Architecture:** `site/parse.js` (pure ES module, runs in browser and Node) turns recipe Markdown and CSV text into plain objects; `site/app.js` fetches the files, renders home and recipe views, and runs timers and the servings selector. `calc.py --es` writes the Spanish calc block (EUR, salt).

**Tech Stack:** plain HTML/CSS/JS (ES modules, no build), Tabler icons webfont from jsDelivr, Python 3 stdlib, Node for parser tests.

**Spec:** `docs/specs/2026-12-14-recipe-reader-design.md`

## Global Constraints

- No build step, no npm install. Page served from the repo root: `python3 -m http.server` → `http://localhost:8000/site/`. Fetch paths relative: `../recipes/…`, `../data/…`.
- EN default; ES only when `recipes/es/<slug>.md` exists. Language kept in `localStorage` key `cookbook-lang`.
- EN nutrition: AUD, sodium mg, FSANZ DI 2079 kcal, 50 protein, 310 carbs, 90 sugars, 70 fat, 24 sat fat, 30 fibre, 2300 mg sodium.
- ES nutrition: EUR, salt g = sodium mg × 2.5 / 1000, EU RI 2000 kcal, 50 protein, 260 carbs, 90 sugars, 70 fat, 20 sat fat, 25 fibre (EFSA), 6 g salt.
- ≥50% of the reference intake highlighted. Calorie bar colours: protein #1D9E75, carbs #7F77DD, fat #D85A30.
- Spanish of Spain, comma decimals, `cdta` / `cucharadita`.
- AUD→EUR rate: 0.605, 2026-12-13 (Coinbase/Wise mid-market), stored in `data/fx.csv`.

## Review Focus

- A step with no bracket (e.g. `9. **Serve**.`) → no pill, no timer, no crash. (Task 2 test `step without bracket`.)
- A recipe without an ES file → no switch shown, EN content even when lang=es. (Task 3 manual check, fajitas before Task 4 lands.)
- Step text with non-scalable numbers (`1 cm`, `4 L`, `3–4 mm`, `20 min`) → unchanged by the selector; only `N g` / `N ml` scale. (Task 2 test `scaleText`.)
- Missing calc block → nutrition section hidden, rest renders. (Task 2 test `no calc block`.)
- Page opened via `file://` → message telling how to run the local server instead of a blank page. (Task 3.)

---

### Task 1: Data and `calc.py --es`

**Files:** Create `data/fx.csv`, `tests/test_calc.py`. Modify `data/ingredients.csv` (append columns `display_en,display_es`), `calc.py`.

**Interfaces:** Produces `data/fx.csv` header `date,from,to,rate,source`; ingredients columns `display_en` (short English name, e.g. "Beef mince, regular") and `display_es` (e.g. "Carne picada de ternera"). `python3 calc.py --es recipes/es/<slug>.md` prints a table with header `| ingrediente | g | coste € | kcal | proteínas | hidratos | azúcares | grasas | saturadas | fibra | sal g |` and rows `| **TOTAL** |` and `| **por ración (÷N)** |`; reads `## Ingredientes` instead of `## Ingredients`.

- [ ] Test: `test_es_per_serving` runs `recipe("recipes/es/spaghetti-carbonara.md", es=True)` (capture stdout) and asserts the per-serving row has cost `1.48` (2.44 × 0.605 → 9.77×0.605/4 = 1.48) and salt `2.2` (894 mg × 2.5 / 1000); `test_en_unchanged` asserts the EN carbonara per-serving row still reads `2.44 | 658`.
- [ ] Implement: `recipe(path, es=False)`; EUR = AUD cost × latest rate; salt column = sodium_mg × 2.5 / 1000 (1 decimal). Display names are for the page only; calc keeps ids.
- [ ] Run `python3 -m unittest tests/test_calc.py` → OK; `python3 calc.py` → receipts OK. Commit.

### Task 2: Parser `site/parse.js`

**Files:** Create `site/parse.js`, `tests/parse.test.mjs`.

**Interfaces (all exported):**
- `parseRecipe(md: string) -> {title, servings, time, tags[], desc, ingredients:[{id,g,note}], also, stepsIntro, steps:[{n,title,heat,secs,text,tips[]}], scaling, nutrition: {cost,kcal,protein,carbs,sugars,fat,sat_fat,fibre,sodium_mg|salt} | null, nutritionNote, variations[], sources[], sourcesHeading}` — sections found by heading keyword in either language (Ingredients/Ingredientes, Steps/Pasos, Scaling/Escalado, Cost/Coste, Variations/Variantes, Sources/Fuentes).
- `heatOf(bracket: string) -> 'high'|'medium'|'medium-low'|'low'|'none'|'microwave'|null` (EN and ES words).
- `secsOf(bracket: string) -> number|null` (`30 s`→30, `9 min`→540, `1 min 30 s`→90).
- `scaleText(text: string, k: number) -> string` scales only `N g` / `N ml` (round to 5 when ≥20, to 1 below).
- `parseCSV(text) -> object[]`; `parseIndex(md) -> [{slug, en, es|null}]` from `recipes/README.md` links.
- `inline(md) -> html` (escape, `**bold**`, `[t](u)`, bare URLs).

- [ ] Tests (node:test + assert): fajitas EN parses 9 steps, step 3 heat `high` secs 480, step 8 heat `microwave` secs 30, step 9 heat null secs null (`step without bracket`); tortilla step 3 `medium-low` 1200; carbonara nutrition `{cost:2.44,kcal:658,sodium_mg:894}`; `scaleText('Dice 200 g bacon into 1 cm pieces; 4 L water, 60 ml', 0.5)` → `'Dice 100 g bacon into 1 cm pieces; 4 L water, 30 ml'`; `no calc block` → `nutrition === null`; ES heat words `fuego alto`→high, `sin fuego`→none.
- [ ] Implement; `node --test tests/` → pass. Commit.

### Task 3: Page `site/index.html`, `site/app.js`, `site/style.css`

**Interfaces:** consumes Task 2 exports. Routes: `#/` home, `#/<slug>` recipe. UI strings in one `T = {en:{…}, es:{…}}` object.

- [ ] Home: cards with title (ES title when lang=es and file exists), time, servings, cost per serving in the language's currency.
- [ ] Recipe: header (title, desc, time pill, gas pill, EN/ES switch if ES exists), servings selector 1–12 (ingredients g, step `N g/ml`, cost total), scaling note, ingredients (`display_*` name + note), nutrition tiles + bar + price note (rate and date in ES), steps with heat pill, timer (start/pause/reset, beep via WebAudio, Date-based), tips, variations, sources.
- [ ] Light/dark via `prefers-color-scheme`; mobile width ≥ 360 px usable.
- [ ] Verify in the built-in browser with `python3 -m http.server`: home, each recipe EN, a timer runs, selector 2 and 8 changes quantities. Commit.

### Task 4: Spanish recipes, index, docs

**Files:** Create `recipes/es/{beef-mince-fajitas,spanish-potato-omelette,spaghetti-carbonara}.md`, `recipes/README.md`. Modify `METHOD.md`, `README.md`, `recipes/spanish-potato-omelette.md` (duplicate tip in step 8).

- [ ] Localised Spanish versions (natural Spain Spanish, Spanish product equivalents with a note, `cdta`, comma decimals), same ids and structure, calc block from `calc.py --es`.
- [ ] `recipes/README.md` table linking EN and ES.
- [ ] METHOD.md: format rules the parser relies on, ES files and localisation rules, fx rate, how to run the site. README: site line.
- [ ] Verify ES in the browser for all three; `node --test tests/`, `python3 -m unittest`. Commit and push.
