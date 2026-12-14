# Proposal: Cook together

Status: implemented in `site/` (Cook together view, `site/packs.js`). Written 2026-12-14. Working name in the page: **Cook together** / **Cocinar a la vez**.

## TL;DR

A separate section of the web reader. Pick a recipe and it ranks the other recipes by how well they fit being cooked **on the same day**: they share **perishable ingredients** (so a big pack gets used up instead of sitting raw in the fridge) and they fit on the stove alongside it. The cook ticks as many as he wants, ad hoc; every tick re-ranks the rest. For the selection it gives every quantity suggestion: whole packs to buy, what would be left raw, how many servings use that up, and other recipes that could take the rest.

Everything is computed in the browser from data the repo already has, plus two new columns in `data/ingredients.csv`. No hand-written pairings in recipe files.

## Why

The use case is not a weekly batch session. It is one cooking session that covers **today's lunch, tonight's dinner and tomorrow's lunch**. Sometimes it pays to cook two or more recipes at once that use the same perishables (a 1.4 kg pack of chicken breast, a 500 g pack of capsicums, a head of broccoli), so they are bought and used in one go.

Real example from the cookbook: chicken fajitas and honey soy chicken each use 600 g of chicken breast. The Coles large pack is about 1.4 kg (`data/purchases.csv`). Cooking both uses 1.2 kg and leaves 200 g of raw chicken, which keeps only 1–2 days.

## Goals

- From any recipe, see the other recipes ranked by how well they go with it on the same day, and why (shared perishables, stove fit).
- Add any number of them to the selection, one tick at a time; the ranking, packs, leftovers and stove check are recomputed on every change.
- For the selection at chosen servings, see:
  - a combined shopping list in **whole packs**, with total cost;
  - what is left raw of each perishable pack, and how long it keeps;
  - suggestions that close the gap: bump servings of a selected recipe, or other recipes in the book that use the leftover;
  - a simple cooking order;
  - when each meal is eaten, inside the food-safety limits.

## Non-goals (this phase)

- **Nutrition pairing.** Ranking pairs by how their nutrition complements each other (protein, fibre, variety) is left for a later phase, at the cook's request. Each recipe's own nutrition block stays where it is.
- Weekly batch sessions, freezer planning and multi-day meal calendars.
- A step-by-step interleaved timeline of the selected recipes (see "Later").

## Anti-goals

- Suggesting a plan that keeps cooked food past the safe limits, or leaves perishables raw past their keep time without saying so.
- Needing to edit every recipe when a new one is added.

## Food-safety rules the plan uses

Already in `METHOD.md` and confirmed against official sources:

- Into the fridge within 2 h of cooking. Split big batches into shallow containers so they cool fast [fsis-leftovers][fsanz].
- Cooked leftovers: 3 days in the fridge; cooked rice and pasta: 2 days. Frozen leftovers: up to 3 months [nsw].
- Reheat once, until steaming hot [nsw].

The "today lunch → tonight → tomorrow lunch" span is at most about a day and a half, inside every limit, including rice. The page still checks it: if a plan's last meal would fall outside a recipe's `keeps` limit (for example more servings than meals), it says so.

**Cooked keep time** needs no new field: it is the smallest "N days" in the recipe's `keeps:` line (fajitas 3, honey soy 2 because of the rice, carbonara 2, tortilla 2), capped at 3, or 2 if the recipe contains rice or pasta.

## Data

### New columns in `data/ingredients.csv`

| column | meaning | blank means |
|---|---|---|
| `fridge_days` | days the **raw** ingredient keeps in the fridge once bought or opened | not perishable for planning (pantry items, sauces, spices, oil) |
| `pack_g` | grams in the pack it is normally bought in | sold loose or by weight: buy exactly what is needed |

`pack_g` is its own column rather than read from `purchases.csv`, because a purchase row of a loose item (366 g of onions) is not a pack size. The value is taken from the latest Coles row when one exists.

An ingredient counts as **perishable** when `fridge_days` ≤ 7.

Proposed values for the ingredients in the book today (conservative end of each range):

| id | fridge_days | pack_g | source |
|---|---|---|---|
| chicken_breast | 2 | 1400 | 1–2 days raw poultry [foodsafety-charts][umn]; pack from Coles online |
| beef_mince_regular | 2 | from purchases | 1–2 days raw ground meat [foodsafety-charts][illinois] |
| bacon_middle | 7 | from purchases | 7 days opened bacon [foodsafety-charts] |
| capsicum_3_colour | 5 | 500 | 5 days coloured, 1 week green [shk]; up to a week [maribyrnong] |
| broccoli | 5 | 340 | 5–7 days [ww][maribyrnong] |
| ginger | 21 | — | about 3 weeks [shk] |
| egg_free_range | 21 | from purchases | 3–5 weeks [foodsafety-charts] |
| grated_cheese | 21 | 700 | opened hard cheese 3–4 weeks [foodsafety-charts]; at 7 days the 700 g pack would dominate every ranking |
| parmesan_block | 21 | 250 | same |
| brown_onion, garlic, potato_washed | blank | blank | pantry, not fridge-limited |

The two Coles packs (chicken 1400 g, capsicum 500 g, broccoli ~340 g) are from Coles online on 2026-12-14. The other pack sizes should be filled in from `purchases.csv` when the columns are added.

### Optional new line in recipes: `equipment:`

To judge stove fit, each recipe gets an optional header line next to `tags:`, listing the vessels it has on the stove at the same time, from a fixed vocabulary (`frying pan`, `pot`):

```
equipment: frying pan, pot
```

(`equipo: sartén, olla` in the Spanish file). Recipes without it are treated as "unknown" and never flagged.

Values for the recipes in the book today, read from their steps:

| recipe | equipment |
|---|---|
| beef-mince-fajitas, chicken-fajitas | frying pan |
| honey-soy-chicken | frying pan, pot (the rice; the recipe says saucepan, and the kitchen has no small one) |
| spaghetti-carbonara | frying pan, pot |
| spanish-potato-omelette | frying pan |

Tortillas warmed in the microwave don't count: the microwave isn't on the stove.

### The kitchen

The cook's kitchen: **gas stove with 4 burners, 2 frying pans, 1 large pot**. No small saucepan, wok or oven in use so far. It is a constant in `site/packs.js` (`KITCHEN = {burners: 4, 'frying pan': 2, pot: 1}`), not a data file: it changes only when the kitchen does.

## How the suggestions are ranked

The cook picks a first recipe; the selection is then any set of recipes he ticks. Every recipe not yet selected (a candidate) gets:

1. **Shared perishables:** ingredients with `fridge_days` ≤ 7 that the candidate shares with any selected recipe.
2. **Pack gain:** how much the candidate reduces raw waste. Waste of a set of recipes = sum over its perishables of `leftover_g / pack_g` (each pack's unused share). Pack gain = waste(selection) − waste(selection + candidate). It is positive when the candidate uses up open packs, and negative when it opens new packs it leaves half full.
3. **Stove fit:** add up the `equipment:` of the selection plus the candidate. It fits when each vessel count is within the kitchen (2 frying pans, 1 pot) and the total is within 4 burners. Otherwise it is a **clash**: those recipes can't all be on the stove at once and have to be cooked one after another. "Unknown" if a recipe has no `equipment:` line.

Ranking: by pack gain, highest first; ties by number of shared perishables. Candidates that share nothing are listed below as "no shared perishables". A clash never hides a candidate: it shows a warning ("pot already used by honey soy: cook it after") and the cooking order puts it in sequence.

Worked example, servings 4 each:
- Chicken fajitas alone: chicken 800 g of 1400 left (0.57), capsicum 170 of 500 left (0.34) → waste 0.91.
- + Honey soy chicken: chicken 200 left (0.14), capsicum 0.34, broccoli 0 → waste 0.48, gain **+0.43**. Equipment 2 frying pans + 1 pot: fits.
- + Beef mince fajitas instead: capsicum 660 g needs 2 packs, 340 left (0.68), plus 500 g of a 1 kg mince pack (0.5) → waste 1.75, gain **−0.84**: it ranks last, below the tortilla (gain 0: no perishables by the 7-day rule) and carbonara (gain −0.8: 800 g of a 1 kg bacon pack left).
- After ticking honey soy, carbonara shows a clash (third frying pan and second pot).

Recipes rated `next-day: poor` are still offered (they can be today's lunch), with their badge shown so it is clear they should be eaten first.

## Quantity suggestions

For each perishable in the selection (shared or not), the page shows:

- **Packs to buy** and **left raw**: "chicken breast: 1 pack (1.4 kg), 1.2 kg used, 200 g left, keeps 2 days".
- **Use it up:** the smallest servings bump on any selected recipe that brings the leftover under about 10 % of a pack, as a one-click change: "fajitas at 5 servings uses 150 g more chicken → 50 g left".
- **Elsewhere in the book:** other recipes that use that ingredient, with the grams per serving, so the leftover becomes tomorrow's dinner.
- **Freeze raw:** for meat, a line saying to freeze the leftover raw today if it won't be cooked within `fridge_days`.

Servings changes re-run the whole plan, the same way the servings selector rescales a recipe card today. The `## Scaling` rules of each recipe still apply and are shown as notes.

## Shopping list and cost

One combined list in whole packs, with:

- **Cost of what is cooked:** sum of each recipe's calc cost at the chosen servings (same numbers as `calc.py`).
- **Cost at the till:** whole packs bought, at the latest price, so the cost of the raw leftover is visible.

Ingredients without a `pack_g` are listed by the grams needed.

## Cooking order

This phase keeps it simple, following common meal-prep advice: start the recipe with the longest hands-off part first (rice, oven), prep all vegetables for every recipe in one go, then cook the quickest dish last [healthline][qz].

The page shows:
1. **Prep everything:** a merged list of the chopping from all selected recipes, grouped by ingredient ("mince 20 g garlic: 10 g for fajitas, 10 g for honey soy").
2. **Start first:** the recipe with the longest total time.
3. **Then:** the other recipes by total time, longest first, with a note on which steps of the earlier ones are hands-off. Recipes in a clash wait until the vessel they need is free.

Times come from the step brackets that `parse.js` already reads.

## Meals

A small table maps the servings to meals (today lunch, tonight, tomorrow lunch, and on into the next days if the selection makes more) and shows each recipe's `keeps`, `reheat` and `pack` lines from `## Leftovers`. The user sets how many servings each meal needs; the default is the recipes' base servings. A meal later than a recipe's `keepsDays` is flagged: eat that recipe earlier, cook fewer servings, or freeze (see "Later").

## Web

- New view at `site/#/together` (pick a recipe) and `site/#/together/<slug>` (suggestions for that recipe). Linked from the home header and from a "Cook together" button on each recipe card.
- EN/ES like the rest of the reader. Spanish names: **Cocinar a la vez**, "Comparten", "Sobra crudo", "Aguanta", "Lista de la compra", "Orden".
- Text sketch:

```
Cocinar a la vez
Seleccionadas: [x] Fajitas de pollo (4 ▾)  [x] Pollo con miel y soja (4 ▾)
Fuegos: 2 sartenes · 1 olla · 3 de 4 fuegos

Combina con
  [ ] Tortilla de patatas     sin perecederos en común · 3.ª sartén: después
  [ ] Carbonara               abre bacon 1 kg (sobran 800 g) · olla ocupada: después
  [ ] Fajitas de carne picada pimiento: abre otro paquete (sobran 340 g)

Sobra crudo
  pechuga 200 g de 1,4 kg · aguanta 2 días
      → fajitas a 5 raciones: sobran 50 g   [aplicar]
  pimiento 170 g de 500 g · aguanta 5 días

[Plan]
  Compra ........ 1 pechuga 1,4 kg · 1 pimiento 500 g · 1 brócoli · ...
  Coste ......... cocinado $X · en caja $Y
  Orden ......... 1 preparar todo · 2 arroz · 3 fajitas · 4 salteado
  Comidas ....... hoy comida · hoy cena · mañana comida
```

## Approaches considered

| Approach | Gains | Costs |
|---|---|---|
| **Computed in the browser from the CSVs and recipe tables (chosen)** | New recipes join automatically; one source of truth for packs and keep times | Needs two new ingredient columns and the optional `equipment:` line |
| Hand-written `## Cook together` section in each recipe | Simplest to start; human-picked pairs | Every new recipe means revisiting all the others; quantities go stale |
| Computed by `calc.py` into a generated file | Reuses Python calc | Adds a build step the static reader doesn't have today |

## Shared with the weekly planner

`docs/proposals/weekly-planner.md` builds on this data model: a cook day in the week is one Cook together plan. Both views call one module, `site/packs.js`:

- `aggregate(recipesAtServings) → {id: grams}`
- `packs(id, grams, stock_g = 0) → {packs, leftover_g, fridge_days}`: `stock_g` is raw stock already in the fridge (an open pack). New packs = ceil(max(0, grams − stock_g) / `pack_g`); leftover = stock_g + packs × `pack_g` − grams.
- `keepsDays(recipe)` (rule above)

Egg yolks are bought as whole eggs: `packs()` maps `egg_yolk` to `egg_free_range` (one 17 g yolk = one 51 g egg) through a small map in the module. A `pack_of` column replaces the map if a second case appears.

**Stock in the fridge.** The ranking takes an optional `stock = {id: grams}` and passes it to `packs()`, so waste is counted against what is already open. Stock left unused counts as waste, so a recipe that uses it ranks higher: on Tuesday, a recipe that takes Monday's 200 g of chicken gains +0.14. Cook together on its own passes no stock; the weekly planner passes raw leftovers from earlier cook days that are still within `fridge_days`.

Pair ranking, the servings-bump suggestions and the cooking order belong to this view; carrying raw leftovers across days belongs to the weekly planner.

## Left to the builder

- Exact visual design, following `site/style.css`.
- Where the parser exposes `equipment:` and how the merged prep list groups ingredients.
- Tests: `node --test tests/` for the ranking, pack arithmetic and stove check: the 1.4 kg / 2 × 600 g case gives 200 g left; 5 servings of fajitas gives 50 g left; the worked example above gives gain +0.43 for honey soy, and a clash for carbonara after honey soy.

## Decided with the cook

- Kitchen: 4 gas burners, 2 frying pans, 1 large pot.
- No limit on recipes: he picks one, the page ranks the rest, he ticks as many as he wants, and everything is recomputed on each tick.
- Nutrition pairing is out of this phase.

## Later

- **Nutrition pairing:** rank pairs by how they complement each other, with a per-day nutrition summary.
- **Freezing:** a `freezes:` line in `## Leftovers` and freezer suggestions for longer plans.
- **Interleaved timeline:** all selected recipes' steps on one clock, using step times and hands-off steps.

## Sources (reviewed 2026-12-14)

- [nsw] NSW Food Authority, leftovers: fridge 3 days, rice and pasta 2 days, freezer up to 3 months. https://www.foodauthority.nsw.gov.au/node/23948
- [fsanz] Food Standards Australia New Zealand, food safety basics. https://www.foodstandards.gov.au/consumer/prevention-of-foodborne-illness/food-safety-basics
- [fsis-leftovers] USDA FSIS, Leftovers and Food Safety (split into small containers to cool fast). https://www.fsis.usda.gov/es/node/3288
- [foodsafety-charts] FoodSafety.gov, cold food storage charts (raw poultry and ground meat 1–2 days; bacon 7 days; eggs 3–5 weeks). https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts
- [umn] University of Minnesota Extension, storage times in the refrigerator and freezer. https://extension.umn.edu/preserving-and-preparing/storage-times-food-refrigerator-and-freezer
- [illinois] University of Illinois Extension, refrigerator storage. https://extension.illinois.edu/food-safety/refrigerator-storage
- [maribyrnong] Maribyrnong City Council (VIC), smart food storage chart. https://www.maribyrnong.vic.gov.au/files/content/public/residents/bins-and-recycling/waste-reduction-programs/reduce-your-food-waste/smart-food-storage-chart_maribyrnong.pdf
- [shk] Super Healthy Kids, fruit and veggie storage guide (capsicum 5 days coloured / 1 week green; ginger 3 weeks). https://www.superhealthykids.com/wp-content/uploads/2020/03/Fruit-and-Veggie-Store-Guide.pdf
- [ww] WeightWatchers, keeping veggies fresh (broccoli 5–7 days). https://www.weightwatchers.com/us/blog/storing-vegetables
- [healthline] Healthline, how to meal prep (start with the longest cook time). https://healthline.com/nutrition/how-to-meal-prep
- [qz] Quartz, a week of dinners in one afternoon (group tasks by technique). https://qz.com/meal-prep-week-of-dinners-one-afternoon
