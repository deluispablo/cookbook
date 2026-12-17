# Cookbook: working method

A personal cookbook. The cook lives in Melbourne, VIC, Australia, has a **gas stove** and a standard **electric oven**, and shops mostly at Coles. The assistant helps find, create, refine, personalise and store recipes, and keeps track of purchases, prices and macros.

**Language:** everything in this repo is in English. Talk to the cook in Spanish, and show him recipe cards in Spanish (translate when rendering).

**Audience:** today the recipes are for the assistant to consult; this repo is where the data and the working method live. Later it will become a public GitHub Pages site, so keep files clean and readable by humans. Receipt photos never get committed (they show card digits and transaction codes).

## Layout

- `data/receipts.csv`: one receipt per row (receipt id, date, time, store, total, savings, image path).
- `data/purchases.csv`: one receipt line per row. `quantity` + `unit` (`g` or `each`), `price` in AUD incl. GST, `on_special=yes` when the receipt marks it with `*`. Rows with `receipt=coles-online` are prices read from coles.com.au (store and date in the row); rows with `receipt=estimated` are guesses. The most recent date wins; on the same date a real receipt beats `coles-online`, which beats `estimated`.
- `data/ingredients.csv`: nutrition **per 100 g**: kcal, protein, carbs, sugars, fat, sat_fat, fibre, sodium_mg. `carbs` = available carbohydrate (Australian label convention, fibre excluded). `g_per_unit` = weight of one unit (1 tortilla, 1 garlic clove...). `coles_code` = Coles product number (coles.com.au/product/<code>). `label_extra` = anything else the label lists (vitamins, minerals, fat types). `source` says where the numbers come from.
- `recipes/<slug>.md`: one recipe per file, same structure as `recipes/beef-mince-fajitas.md`. Ingredient table `| id | grams | note |` where `id` = `product_id` / `id` in the CSVs.
- `recipes/es/<slug>.md`: the Spanish version of a recipe (optional, same slug). See "Spanish versions".
- `recipes/README.md`: the recipe list, one row per recipe with links to the English and (if any) Spanish file. The web page reads it to know which recipes exist: add a row for every new recipe or translation.
- `data/fx.csv`: AUD→EUR exchange rate with date and source; the latest row is used.
- `data/ingredients.csv` also has `display_en` / `display_es`: the short ingredient name shown on the page; `fridge_days`: days the **raw** product keeps in the fridge once bought or opened (blank = pantry, not fridge-limited; 7 or less counts as perishable); `pack_g`: grams in the pack it is normally bought in (blank = sold loose, buy what is needed). Research keep times like everything else (FoodSafety.gov charts, university extension charts) and take the conservative end. `food_group` / `serve_g` / `aisle`: Australian Dietary Guidelines food group (`vegetable`, `legume`, `fruit`, `grain`, `red_meat`, `poultry`, `fish`, `egg`, `dairy`, `processed_meat`; blank = none, e.g. oil, sauces, spices), grams in one standard serve (blank = the group default) and the Coles aisle; the weekly menu uses them, so every new ingredient needs them (fish and legume recipes only count as such through `food_group`).
- Household measures (no kitchen scales): `unit_en` / `unit_es` = the unit a countable food is counted in, `singular|plural` (`capsicum|capsicums`, `diente|dientes`, `can|cans`), with `g_per_unit` = grams of one unit as listed in the recipe (a drained can, a medium onion); only for things that are counted (vegetables, fruit, eggs, fillets, cans, rashers, sachets, garlic cloves), never for rice, pasta, flour or mince. `g_per_ml` = density, for liquids, sauces and fats and for dry foods measured in spoons or cups (oil 0.92, soy 1.15, honey 1.43, rice 0.8, grated cheese 0.4); FSANZ specific gravities or the pack label (600 ml = 690 g) are good sources.
- `site/`: the web reader (static HTML/CSS/JS, no build). `site/parse.js` parses the recipe Markdown; `site/app.js` renders the home page, the recipe cards and the Cook together view; `site/packs.js` does the pack, keep-time and stove arithmetic (see "Cook together"). `site/nutrition.js` and `site/week.js` power the weekly menu (`#/week`, `#/week/list`): a Day 1–7 board of lunches and dinners with nutrition for one adult against the Australian Dietary Guidelines and a weekly shopping list (design: `docs/proposals/weekly-planner.md`). `site/units.js` adds the household measures. `#/list?<slug>:<servings>[,…]` is the shopping list for any set of recipes (linked from a recipe, Cook together and the week): by aisle, a tick moves an item to "Got it", and "Copy list" puts what is still to buy on the clipboard as plain text for a chat app. The brand mark is `site/icons/icon.svg` (spoon and tomato dot on the purple accent); the PNG icons are full-bleed so iOS and Android round them.
- `tests/`: `node --test tests/` (parser, packs, weekly menu and household measures) and `python3 -m unittest tests/test_calc.py` (calc).
- `templates/recipe-card.html`: the chat card (layout, styles, timers, servings selector). See "Showing a recipe".
- `receipts/`: receipt photos, **git-ignored**.
- `calc.py`: `python3 calc.py recipes/<slug>.md` prints the cost and macros table; `python3 calc.py --es recipes/es/<slug>.md` prints it in Spanish (EUR, salt in g); `python3 calc.py` checks every receipt adds up.

## Working preferences

- The cook prefers reasonable approximations (similar products, generic values) over being asked about every label.
- What the cook reports from his own kitchen overrides what the internet says. Known so far: vegetable sautés take longer than typical (~8 min for onion + capsicum on high flame); whatever goes into the already-hot pan afterwards cooks very fast (mince browns in ~3 min).
- No oven recipes for now: he has no oven trays or dishes yet. Ask before suggesting any.
- Keep it simple, with no repeated or filler text: an ingredient note never repeats the count or spoon measure the page already shows (write `diced`, not `2 carrots, diced`), and price or source explanations stay in the Markdown, not on the card.
- Rice is hard for him: every recipe with rice spells out the absorption method step by step (exact water, flame, lid on, don't lift it, rest off the heat), with the warning signs and the fix.

## When the cook sends a receipt

1. Save the photo as `receipts/<date>-<store>.<ext>` (local only, git-ignored).
2. Add the receipt to `receipts.csv` (id `<date>-<store>`, no receipt number, time or image path: the repo is public) and each food line to `purchases.csv` (non-food lines are left out; take their cost off the total). Weighed items: convert to grams (0.366 kg → 366 g). Reuse existing `product_id`s for the same product; new ids are English snake_case.
3. Run `python3 calc.py`: the total must add up. If not, re-read the receipt.
4. For new food products, add macros to `ingredients.csv` (official label > AU database > generic USDA/AUSNUT) with the source.
5. Never store card or payment details.

## Creating or changing a recipe

- **Research every recipe online before calling it done**: time for each step, quantities, technique, and the pack instructions of products used (seasonings, tortillas...). List sources in a `## Sources` section at the end of the file.
- Quantities in grams in the ingredient table; metric units (g, ml, tsp) everywhere.
- Each step: short imperative title, flame level (gas: high / medium / low), exact time if there is cooking or waiting, 1–3 sentences that repeat the quantities, and a `Tip:` line with technique advice. Prefer short steps with a single time each.
- `## Scaling`: rules for how times and batches change with servings (e.g. batches when the pan would be overcrowded).
- `## Leftovers`: whether it suits eating the next day after the fridge (dinner or a work lunch box reheated in a microwave). Lines `next-day: good | ok | poor`, `keeps:` (how long and how), `reheat:` (method and time), `pack:` (what goes separately). Research it like the rest (cite sources) and apply the food-safety rules: into the fridge within 2 h, most leftovers ≤ 3 days, cooked rice and pasta ≤ 2 days, reheat once until steaming hot.
- `## Variations and substitutions`: ingredient changes only (technique tips go inside their step).
- Run `calc.py` and paste its output between `<!-- calc -->` and `<!-- /calc -->`. If it warns about a missing price or macros, tell the cook.
- Commit the change with a clear message and push it, so it is live on the site.

### Format the web reader relies on

`site/parse.js` reads the Markdown as written, so keep to these patterns (English / Spanish):
- `# Title`, then `servings:` / `raciones:`, `time:` / `tiempo:`, `difficulty:` / `dificultad:`, `tags:` / `etiquetas:`, `equipment:` / `equipo:` lines, then a one-paragraph description. `equipment:` lists the vessels on the stove at the same time, from `frying pan`, `pot`, `oven` (`sartén`, `olla`, `horno`): e.g. `equipment: frying pan, pot` when the rice cooks in the pot while the stir-fry is in the pan. The microwave doesn't count. `difficulty: easy | medium | hard` (`fácil | media | difícil`): easy = about 20 min hands-on, one pan or pot at a time, nothing that fails in seconds; medium = two things at once or a delicate technique (rice by absorption, flipping a tortilla, a carbonara sauce); hard = several timed things at once.
- Sections: `## Ingredients` / `## Ingredientes`, `## Steps` / `## Pasos`, `## Scaling` / `## Escalado`, `## Cost and macros` / `## Coste y nutrición`, `## Leftovers` / `## Sobras`, `## Variations and substitutions` / `## Variantes y sustituciones`, `## Sources` / `## Fuentes`. Leftover keys in Spanish: `día siguiente: bien | regular | mejor recién hecha`, `se conserva:`, `recalentar:`, `llevar:`.
- Steps: `N. **Title** (flame, time). Text` with the flame as high / medium / medium-low / low flame, no heat, microwave (fuego alto / medio / medio-bajo / bajo, sin fuego, microondas) and the time as `30 s`, `9 min` or `1 min 30 s`; a step with no heat or time can skip the bracket. Tips on the next lines as `   - Tip: …` / `   - Consejo: …`.
- Optional extras: an ingredient whose note starts with `optional` / `opcional` (`| egg_free_range | 204 | optional, hard-boiled |`) and a step whose bracket starts with it (`(optional, medium flame, 10 min)`) can be left out. The page shows an "Include the optional extras" tick box; with it off those ingredients and steps disappear (the steps renumber, so `## Scaling` and step text must not refer to step numbers), the shopping lists, Cook together and the week leave them out, and the nutrition subtracts them. The calc block includes them, so write the recipe with the extras in. Use it for an extra that adds to the dish; a different sauce or method that changes the steps is a separate recipe.
- One alternative per recipe: a head line `alternative:` / `alternativa:` with the tick-box label (`alternative: soy sauce and honey instead of fish sauce and brown sugar`), and the ingredients and steps of each way marked like optional extras, with `standard` / `estándar` or `alternative` / `alternativa` at the start of the note or bracket (`| honey | 75 | alternative |`, `(standard, high flame, 1 min)`). The page shows "Use the alternative"; ticked, the standard items give way to the alternative ones everywhere (steps, nutrition, cost, lists, Cook together, the week). The calc block is the standard recipe: `calc.py` leaves the alternative rows out and the page adds them. Use it for a swap of a few ingredients and steps; when most of the recipe changes, write a separate recipe.
- On the page the servings selector rescales the ingredient table and every `N g` / `N ml` in step text, except amounts followed by "per serving" / "por ración". Counts (2 eggs), litres and times do not change, and the `## Scaling` text is shown as a note: write steps so that holds.
- On the page every ingredient and every `N g` / `N ml` in steps, tips and the `Also:` line gets an approximate household measure (`site/units.js`): `330 g · ≈ 2 capsicums` in the ingredient list, `330 g (≈ 2 capsicums) capsicum` in a step, `(300 g · ≈ 1½ fillets)` when the amount is already in brackets. `N ml` always becomes spoons or cups; `N g` only when the words right after it (or right before a bracketed amount) name one ingredient of the recipe with a unit or density ("330 g capsicum", "the 10 g of garlic", "half the chicken (300 g)"); otherwise it is left alone ("the 510 g of vegetables", "170 g of cooked rice"). Write the ingredient name right after the amount and don't add your own measure in brackets unless it is needed: an amount followed by one (`2 g oregano (1 tsp)`) is not annotated again. Measures: English uses Australian spoons and cups (tsp 5 ml, tbsp 20 ml, cup 250 ml), Spanish uses Spanish ones (cdta 5 ml, cda 15 ml, taza 250 ml); counts round to halves, cups to ¼ / ⅓.
- After changing the parser run `node --test tests/`.

## Spanish versions

- English is the source. A Spanish version lives in `recipes/es/<same slug>.md` and is a localisation for a cook in Spain, not a literal translation: natural Spain Spanish, the product a Spanish shopper would buy (note it in the ingredient note: e.g. bacon ahumado en taco, Grana Padano, patata agria), Spanish units (cdta, cda), comma decimals, Spanish sources where they help.
- Same ingredient ids, grams, steps, flames and times as the English file; when the English recipe changes, update the Spanish one in the same commit.
- Cost and nutrition block from `python3 calc.py --es`: prices converted to EUR at the rate in `data/fx.csv` (they are Australian prices; say so), salt in g (= sodium × 2.5) as on EU labels. The page shows %IR with EU reference intakes (2000 kcal, 50 g protein, 260 g carbs, 90 g sugars, 70 g fat, 20 g sat fat, 25 g fibre, 6 g salt).
- Add the Spanish link to `recipes/README.md`.

## Web reader

- Run it locally: `python3 -m http.server` in the repo root, then open `http://localhost:8000/site/`. It reads the Markdown and CSVs live: edit, reload.
- English by default; the EN/ES switch appears when a recipe has a Spanish file and the choice is remembered in the browser.
- Installable on a phone (`site/manifest.webmanifest`, icons in `site/icons/`) and usable offline: `site/sw.js` caches the pages, every recipe in `recipes/README.md` and the CSVs at install, and serves the network first with the cache as fallback, so edits show on the next load with a connection. A new top-level file the page needs goes into `SHELL` in `sw.js`.
- Every view is built from the same pieces in `site/app.js`: `pageHead` (back link to where you came from, language switch, title), `actions`/`btn` (the action buttons), `stepper` (servings), `facts`/`card` (recipe facts and recipe cards), `line` (an ingredient, with a tick box in shopping lists), `tiles` and `kv`. Data comes from `loadBook()` (numbers from the English files, titles from the chosen language). A new view reuses these, so the same thing looks the same everywhere.
- Anything taken from the URL is checked before it is used: slugs must match `SLUG` and servings go through `clampServings` (`site/week.js`).
- Public on GitHub Pages: https://deluispablo.github.io/cookbook/site/.

## Cook together

`site/#/together/<slug>[,<slug>…]`: pick a recipe and the page ranks the others for cooking on the same day. Proposal and rules: `docs/proposals/batch-cooking.md`.
- **Kitchen:** gas, 4 burners, 2 frying pans, 1 large pot, 1 electric oven (uses no burner) (`KITCHEN` in `site/packs.js`; change it there if the kitchen changes).
- **Ranking:** by how much a recipe reduces the unused share of perishable packs (sum of leftover ÷ pack size); a recipe whose vessels don't fit next to the others is still shown, with a "cook it after" warning.
- **Cooked keep time** comes from the `keeps:` line: the smallest "N days", capped at 3 (2 with rice or pasta). Write `keeps:` with a number of days.
- `site/packs.js` (`aggregate`, `packs`, `keepsDays`, …) is shared with the weekly planner: keep those signatures.

## Commits

Plain commit messages: no co-author trailers and no mention of the tools used to write them.

## Showing a recipe to the cook

Render a visual card in the chat from `templates/recipe-card.html`, translated into Spanish, with no intro or extra text around it. Mandatory format:
- Title + one-line description
- Base servings, and a **servings selector** at the top that rescales ingredients, the quantities inside steps, batches and times (from `## Scaling`)
- Ingredients: exact quantity + metric unit, one per line
- Numbered steps: short imperative title, flame pill, 1–3 sentences with quantities, a **timer** (start/pause/reset, beep when done) on every step with a time, and the tip below the instruction
- **Nutrition and cost per serving** (after the ingredients): cost per serving and total for the selected people; energy, protein, carbs, sugars, fat, saturated fat, fibre and sodium, each with its %DI (FSANZ reference values for an 8700 kJ diet: 2079 kcal, 50 g protein, 310 g carbs, 90 g sugars, 70 g fat, 24 g sat fat, 30 g fibre, 2300 mg sodium), values at 50% DI or more highlighted; a bar with the share of calories from protein, carbs and fat; and the price source and date. Numbers come from the recipe's calc block.
- **Next day** badge next to the time (from `## Leftovers`: good = aguanta al día siguiente, ok = con trucos, poor = mejor recién hecha) and a short box with keeps / reheat / pack
- Notes at the end: variations and substitutions only
- **No dish photos for now**: stock photos didn't match the real dish. How to handle photos is still to be decided with the cook; don't add any until then.

## Coles online (prices and labels)

- Search: `https://www.coles.com.au/search/products?q=<words>`. Product page: `https://www.coles.com.au/product/<code>`. Each page embeds its data as JSON in `<script id="__NEXT_DATA__">`: `props.pageProps.product` has `pricing` (now, was, comparable) and `nutrition.breakdown` (use the "Per 100g/ml" block).
- Use the built-in browser and open **one product page at a time**, waiting a few seconds between pages. Never script bulk `fetch` calls: Coles' bot protection (Incapsula) blocks them. If a bot check appears, stop and ask the cook to pass it; never try to get around it.
- Prices shown are for the location set on the site (currently delivery to Melbourne 3000, not the local store), so record the location with the price.
- Labels give energy, protein, fat, saturated fat, carbs, sugars, fibre (optional) and sodium; vitamins and minerals only when the product makes a claim. Loose produce (onions, garlic, potatoes) has no label: use generic AUSNUT/USDA values. If a label gives kJ only, kcal = kJ / 4.184; "less than 1 g" is stored as 0.5; per 100 ml labels are converted to per 100 g with the product's density.
- Count salt added to a dish (it dominates sodium); salt in pasta water is not counted.

## Recommending recipes

- Research candidates online (reputable recipe sites, Spanish sites for Spanish dishes) and present a shortlist to the cook first: name, one line, hands-on and total time, servings, next-day rating with the reason, cost tier, sources. Add a recipe to the repo only after he approves or refines it.
- Prefer moderately easy dishes (about 20 min hands-on, one pot, pan or tray, Coles ingredients) that make 4+ servings and rate `good` for the next day; say so when one doesn't.

## Queries

Answer from the CSVs (average price, last purchase, spend per store/month, which ingredients came from recent purchases, etc.).
