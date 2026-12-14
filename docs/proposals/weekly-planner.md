# Proposal: Weekly menu and weekly shopping list

Status: implemented 2026-12-14 (`site/#/week`, `site/nutrition.js`, `site/week.js`). Written 2026-12-14. Builds on [`batch-cooking.md`](batch-cooking.md) ("Cook together") and shares its data model. Name in the page: **Weekly menu** / **Menú semanal**.

## TL;DR

A view of the web reader for **exploring balanced weekly menus**. It is a sketchpad, not a calendar: the cook puts a sequence of cooks on a seven-day board (Day 1 … Day 7, no weekdays), each cook being a "Cook together" selection that feeds that day's lunch and dinner and the next day's lunch box. As he adds or swaps recipes, the page shows the **nutrition of the week** against the Australian Dietary Guidelines: food-group serves (vegetables, grains, protein foods, dairy), protein variety (poultry, red meat, fish, eggs, legumes), fibre, sodium and energy, with warnings where the week is out of balance and **suggestions of recipes that close the gap**. Once a menu looks right, the same page gives the **weekly Coles list** in whole packs, with cost, what is at home and what is left of each pack.

Nutrition is the main goal here. In "Cook together" it stays parked; that view is about packs and the stove.

## Why

The cook wants a good, balanced diet and a way to try out weekly menus before committing to them. Two things he cooks today show why a week view is needed: every recipe looks fine on its own card, but across a week the book has **no fish, no legumes**, one dish with **no vegetables** (carbonara), and three dishes with **~1,200 mg of sodium per serving**, which is 60 % of the daily target in one meal (see "The book today"). Those patterns only show up when meals are added up.

## Goals

- Build a week of lunches and dinners by placing cooks on a board, ad hoc, and change it freely.
- See the week's nutrition at a glance: daily averages per person against Australian targets, weekly totals for things the guidelines set per week (red meat, fish), protein variety, and clear warnings.
- Get suggestions, from the book, for recipes that fix what is missing; when the book has nothing that fits, say so ("no recipe with fish yet").
- Keep the food-safety checks: every meal eaten inside the recipe's keep time; raw perishables cooked inside their fridge time.
- Turn a menu into one weekly shopping list in whole Coles packs, with cost, at-home ticks and leftovers of each pack.
- Save and share menus.

## Non-goals (this phase)

- Fixed weekdays, a shop-day calendar or reminders (the cook: the days don't matter, it is a guide).
- Automatic menu generation ("fill my week").
- Breakfasts and snacks as recipes (see the open question).
- Individual medical or calorie advice; the targets are population guidelines.
- Live Coles prices from the page (`METHOD.md`: no scripted fetches against Coles).

## Anti-goals

- A plan that keeps cooked food or raw meat past the safe limits without saying so.
- Duplicating "Cook together": pair ranking, the stove check, servings bumps, the merged prep list and the cooking order stay there.
- Presenting rough estimates as precise: every serve count is rounded to 0.5 and labelled "estimate".

## What other apps do (and what we take)

| App | What it does | What we take |
|---|---|---|
| Mealime | List generated from recipes and servings; cross off what you have; print. Leftovers by scaling servings. Reviews: list resets when the plan changes [mealime-guide][mealime-store]. | List from the plan; at-home ticks that survive plan edits. |
| Plan to Eat | "Plan as Leftover" copies a recipe to another day with a grey "Leftover" header; leftovers add nothing to the list; "plan less" [pte-leftover][pte-app][pte-blog]. List merged and sorted by aisle; tap off what you have [pte-kitchen]. | Leftover meals shown as marked copies of the cook. |
| Paprika | Calendar plan; whole week to the list; pantry auto-checks what you have; list by store section [paprika][tidbits]. | Remembered pantry staples. |
| AnyList | Categories in the store's order; meal-plan calendar to list [anylist-cat][anylist-features]. | List grouped by Coles section. |
| Cooklang / CookCLI | Plain-text recipes; `aisle.conf` for sections, `pantry.conf` subtracted from the list, `unlim` staples [cooklang-shop][cooklang-pantry]. | Section and nutrition data as plain columns next to the recipes. |
| Mealie | Open-source planner; lists by supermarket section; offline PWA [mealie]. | Offline list (later). |

None of them shows a week against **food-group serves** or **weekly limits** (red meat, fish), and none ties that to pack leftovers. That is what this view adds.

## Nutrition: what the week is measured against

All targets are per person per day unless marked weekly. Sources are Australian: the Australian Dietary Guidelines 2013 (ADG) and its Australian Guide to Healthy Eating serve sizes, the NHMRC Nutrient Reference Values, and the Heart Foundation. A revised ADG is out for public consultation from 3 December 2026 to 18 February 2027, with the final version due in 2027 [nhmrc-consult][ni-draft]. Until it is final the page uses the 2013 values and notes where the draft points (less red and processed meat, more legumes).

### Food groups (ADG, adults 19–50)

| group | serves/day, men | serves/day, women | one serve, as used here | sources |
|---|---|---|---|---|
| Vegetables and legumes | 6 | 5 | 75 g vegetables (½ cup cooked); ½ medium potato (~75 g); 1 cup (150 g) cooked legumes | [adg-serves][nsw-adg][aghe] |
| Fruit | 2 | 2 | 150 g | [nsw-adg] |
| Grain (cereal) foods | 6 | 6 | 40 g bread or flat bread (one tortilla is ~40 g); ½ cup (75–120 g) cooked rice or pasta | [adg-serves] |
| Lean meat, poultry, fish, eggs, legumes, nuts | 3 | 2.5 | 65 g cooked red meat (90–100 g raw); 80 g cooked poultry (100 g raw); 100 g cooked fish (115 g raw); 2 large eggs (120 g); 1 cup (150 g) cooked legumes | [adg-serves][aghe] |
| Milk, yoghurt, cheese | 2.5 | 2.5 | 40 g hard cheese; 250 ml milk | [aghe][adg-serves] |

Taller or more active adults can add up to 3 (men) or 2.5 (women) serves a day [nsw-adg]. The page uses **one adult profile**: the mean of the men's and women's values (5.5 vegetable serves, 2.75 protein serves, 6 grain, 2.5 dairy; fibre 33 g, the mean of the two targets), and says so in one line. The cook asked for no man/woman switch; the mean sits between the two, so neither person is far off, and the line notes that taller or more active people need more.

Legumes count either as a vegetable serve or as a protein serve, not both. The page puts them under protein, where the variety check needs them.

### Weekly and per-day limits

| what | target | source |
|---|---|---|
| Red meat | at most 455 g cooked a week (65 g a day), about 650 g raw. The draft revision proposes 350–500 g. | [beef-adg][beef-draft] |
| Fish | at least 2 serves a week (Heart Foundation: 2–3, including oily fish) | [hf-fish] |
| Processed meat (bacon, ham, salami) | discretionary in the 2013 ADG; the draft says "little, if any" | [sbs-draft][fsanz-disc] |
| Legumes | encouraged in the draft. House default: at least 2 legume meals a week, shown as a tip, not a warning | [ni-draft] |
| Sodium | Suggested Dietary Target 2,000 mg a day for adults. The reader's %DI uses the FSANZ label value of 2,300 mg. | [abs-nrv][nhmrc-sodium] |
| Fibre | Suggested Dietary Target 38 g a day for men and 28 g for women. The reader's %DI uses the FSANZ label value of 30 g. | [abs-nrv] |
| Energy, protein, fat, saturated fat, carbs, sugars | the FSANZ daily intake values already used by the reader (8,700 kJ diet) | `METHOD.md` |

### Lunch and dinner are not the whole day

The plan covers lunch and dinner only, so its totals are compared with the share of each daily target those two meals usually carry. These shares are house defaults, shown on the page (constants in `site/nutrition.js`). The cook confirmed the plan covers lunch and dinner only (dinner is often the lunch's leftovers), no breakfast or snacks:

| | vegetables | protein foods | grains | dairy | fruit | energy, fibre, sodium, macros |
|---|---|---|---|---|---|---|
| share from lunch + dinner | 70 % | 100 % | 50 % | 30 % | 0 % (not planned) | 65 % |

So for a man, the week aims at about 4 vegetable serves and 3 protein serves a day from lunch and dinner, and at most about 1,300 mg of sodium. Fruit and most dairy are left to breakfast and snacks. The page says this in one line above the numbers.

### How serves are computed

From the recipe's ingredient table, with no new recipe fields. Two new columns go in `data/ingredients.csv`:

| column | meaning | blank means |
|---|---|---|
| `food_group` | `vegetable`, `legume`, `fruit`, `grain`, `red_meat`, `poultry`, `fish`, `egg`, `dairy`, `processed_meat` | counts for no group (oil, sauces, spices, garlic, sugar) |
| `serve_g` | grams **as bought / as listed in the recipe** that make one ADG serve | uses the group default |

Group defaults for `serve_g`: vegetable 75, legume 150 (cooked or canned) or 50 (dry), fruit 150, grain 40 (bread-like), red_meat 95 (raw), poultry 100 (raw), fish 115 (raw), egg 120, dairy 40 (cheese). The per-ingredient column covers exceptions. Dry rice and pasta are an example: ½ cup cooked is about 30 g dry, a conversion assumed here from the usual ~3× cooked yield. `egg_yolk` has no group: two yolks are about a third of an egg serve, which is too small to matter.

Serves per serving = Σ (grams in recipe / `serve_g`) / recipe servings, rounded to 0.5 for display.

### The book today (per serving, estimate)

| recipe | veg | grain | protein (kind) | dairy | fibre g | sodium mg | kcal |
|---|---|---|---|---|---|---|---|
| Beef mince fajitas | 1.7 | 2 | 1.3 red meat | 0.4 | 5.6 | 1218 | 706 |
| Chicken fajitas | 1.7 | 2 | 1.5 poultry | 0.4 | 5.2 | 1221 | 617 |
| Honey soy chicken | 1.1 | 2.5 | 1.5 poultry | 0 | 2.7 | 1215 | 592 |
| Spaghetti carbonara | 0 | 3.3 | 0.2 egg + bacon (processed) | 0.6 | 3.0 | 894 | 658 |
| Tortilla de patatas | 2.8 | 0 | 0.6 egg | 0 | 4.4 | 697 | 368 |

Fibre, sodium and kcal come from each recipe's calc block. Serves are computed as above.

What a week built only from these five shows (the figures below were worked out with the men's targets; the adult mean is slightly lower for vegetables, protein and fibre):
- **Sodium:** any two of the fajitas or honey soy meals in one day give ~2,400 mg, above the 2,000 mg daily target before breakfast. Most of it comes from the spice sachets, taco sauce and soy sauce. Warning, with a tip that links to the recipe's `## Variations and substitutions`, for example "half the sachet" or "salt-reduced soy".
- **Fibre:** 5–11 g a day from lunch and dinner, against ~25 g expected from those two meals (65 % of 38). Warning.
- **Vegetables:** 2–4 serves a day against ~4. Borderline on fajita days, short on carbonara days.
- **Protein variety:** poultry and red meat only, no fish and no legumes. Two warnings, and since nothing in the book fixes them: "no recipe with fish / legumes yet — find one". That links to the "Recommending recipes" process in `METHOD.md`.
- **Red meat:** one beef fajitas cook (4 servings across 2 people) is ~1.3 serves each per meal, well inside 455 g a week.

## The board

### Cooks and meals

Seven columns, Day 1 to Day 7, with three meal rows:

| row | servings | comes from |
|---|---|---|
| lunch (at home) | 1 | a cook placed on that day |
| dinner | 2 | a cook placed on that day |
| lunch box | 1 | a cook placed on the day before, reheated |

A **cook** is placed on a day and fills that day's lunch and dinner and the next day's lunch box: 4 servings, the base servings of every recipe today. A cook covers more days when it has more servings: every 4 servings cover one more day (8 servings: two days of lunch and dinner, the box on the third), as long as the keep-time rules allow. Servings beyond a multiple of 4 are shown as extra, or as short of the lunch box. Empty slots are allowed (eating out, something not in the book). They count as unknown in the nutrition, and the page shows "4 of 14 meals not planned" instead of guessing.

A cook is 1..N recipes chosen ad hoc in "Cook together" (`#/together/<slug>`). The cook picks one recipe, ticks as many as he wants, and the selection comes back to the board. When a cook has several recipes, its servings are split across them as set there.

### Suggestions that close the gap

Below the nutrition panel, "Would help this week" ranks the book's recipes by how much adding one cook of them would reduce the week's imbalance. The score is the sum, over each target, of the shortfall or excess as a share of the target, before and after; lower is better. Each suggestion says why ("+2 veg serves, first legume meal") and has an "add to Day N" button for the first empty day.

This ranks recipes for **nutrition**. "Cook together" ranks them for **packs**, and with the week's raw stock passed in (below) its ranking also favours recipes that use leftovers. The two are kept apart so neither view has to know the other's goals.

### Food-safety checks (kept from the first draft)

1. **Cooked age:** `meal day − cook day ≤ keepsDays(recipe)` (shared `packs.js`: the smallest "N days" in `keeps:`, capped at 3, or 2 with rice or pasta).
2. **Next-day rating:** a `poor` recipe (carbonara) may fill only same-day slots.
3. **Raw age:** the shop is assumed to happen before Day 1. A perishable cooked on day `d` needs `d − 1 < fridge_days`. If it can't be, the list says **"freeze on arrival, thaw in the fridge the night before"**, the official advice [fsanz-basics][sa-thaw], and the cook gets a snowflake. With `fridge_days = 2` (raw chicken and mince), only cooks on Day 1–2 use them fresh.
4. Fridge within 2 h, reheat once until steaming hot, as in `METHOD.md`.

A broken rule turns the slot amber with the reason and a fix. The plan is never hidden.

### Raw stock between cooks

Raw leftovers from earlier cooks that are still inside `fridge_days` are passed to `rank()` from `packs.js` as `stock = {id: grams}`, which orders the "Add a recipe" list of each cook ("uses open packs"). Its `packs(id, grams, stock_g)` gives new packs = ceil(max(0, grams − stock_g) / pack_g) and leftover = stock_g + packs × pack_g − grams. For example, a Day 2 cook that uses Day 1's 200 g of chicken ranks higher. This is agreed and written in `batch-cooking.md` ("Shared with the weekly planner").

## Shared data model (with "Cook together")

| data | where | owner |
|---|---|---|
| `fridge_days`, `pack_g` | `data/ingredients.csv` | batch-cooking.md |
| `equipment:` line, `KITCHEN` constant, stove check | recipes, `site/packs.js` | batch-cooking.md |
| `aggregate()`, `packs(id, grams, stock_g)`, `keepsDays()`; yolks counted as eggs | `site/packs.js` | shared |
| Price | latest row in `data/purchases.csv` (as `calc.py`) | existing |
| `food_group`, `serve_g` | `data/ingredients.csv` (new) | this proposal |
| `aisle` (Coles section: `produce`, `meat`, `deli`, `dairy-eggs`, `bakery`, `pantry`, `international`, `frozen`; blank = Other) | `data/ingredients.csv` (new) | this proposal |
| Targets, serve defaults, meal shares, gap score | `site/nutrition.js` (new) | this proposal |

When "Cook together" takes up its parked "nutrition pairing", it can reuse `food_group`, `serve_g` and `nutrition.js` rather than add its own.

## The weekly shopping list

Built from the board once the menu looks right:

1. **Aggregate** grams per ingredient over all cooks.
2. **At home:** ticked lines are not bought. Pantry staples (oil, salt, soy, honey, cornflour, rice…) stay ticked across weeks until unticked (Paprika's pantry, Cooklang's `unlim`).
3. **Packs:** whole packs of `pack_g`; when `pack_g` is blank and the item is not fresh produce (sauces, spice sachets, pasta, oil), the size last bought in `purchases.csv`. Fresh produce without `pack_g` is listed by grams, with a count where `g_per_unit` is set ("510 g (3)" onions). A staple counts as at home by default when it has no fridge time and the week uses at most half a pack.
4. **Left over** per pack, with its `fridge_days`:
   - **Use it:** later cooks of the board that use it, linking to that cook in "Cook together" (where the servings bump lives), then other recipes in the book;
   - **Freeze raw** for meat that won't be cooked in time.
5. **Cost:** at the till (whole packs at the latest price) and cooked (the sum of each recipe's `calc.py` cost at its servings). The page also shows cost per meal, which helps when two menus are close on nutrition.
6. Grouped by `aisle`, in the order of a walk through Coles.

### Example: the five current recipes, one cook each on Day 1–5

| ingredient | needed | buy | left | note |
|---|---|---|---|---|
| chicken breast | 1200 g (Day 1, 2) | 1 × 1.4 kg | 200 g | fresh on Day 1–2 |
| capsicum | 660 g | 2 × 500 g | 340 g | keeps 5 days |
| beef mince | 500 g (Day 3) | 1 × 1 kg | 500 g | **freeze on arrival**; 500 g left → freeze |
| tortillas | 640 g | 1 × 16 | 0 | |
| tasty cheese | 120 g | 1 × 700 g | 580 g | |
| eggs | 6 + 4 (yolks counted as eggs) | 1 × 12 | 2 | |
| bacon | 200 g | 1 × 1 kg | 800 g | freeze in 200 g portions |
| broccoli | 340 g | 1 head | 0 | |
| parmesan | 100 g | 1 × 250 g | 150 g | |
| potatoes | 700 g | 1 × 2 kg | 1.3 kg | |
| onion, garlic, ginger | 510 g, 40 g, 10 g | loose | | |
| spice mixes, taco sauce, spaghetti | | 1 each | | |
| oil, salt, soy, honey, cornflour, rice | | at home | | |

At the till about **$115**; cooked cost **$72.47** (sum of the calc blocks). The illustration uses the latest prices in `purchases.csv` on 2026-12-14, and the cooked cost includes pantry items. Same menu, nutrition: short on fibre and vegetables, no fish or legumes, sodium high on Days 1–3, processed meat on Day 5. The suggestions panel offers the tortilla again for vegetables, and says the book has no fish or legume recipe.

## Web

### Routes

- `site/#/week` — the current board (from localStorage, or empty).
- `site/#/week?d1=chicken-fajitas&d2=honey-soy-chicken:4&d3=beef-mince-fajitas,spanish-potato-omelette&…` — a menu. `dN` is the cook placed on day N; `:N` sets servings; `,` joins recipes in one cook (as in `#/together/a,b`). Days without a `dN` are empty. Older links with `p=m` / `p=f` still open; the profile is ignored.
- `site/#/week/list?…` — the shopping list for that menu.

Linked from the home header next to "Cook together". EN/ES like the rest of the reader: EN shows FSANZ %DI and ADG serves; ES shows the same serves plus EU %IR, as the reader already does.

### Where menus are kept

| option | gains | costs |
|---|---|---|
| **Menu in the URL, saved menus and ticks in localStorage (chosen)** | Explore on the laptop, send the link to the phone for the shop; no server; a saved menu is a name + URL; the URL holds only recipe slugs, servings and m/f | Saved menus are per device (a link moves one) |
| localStorage only | Simplest | Menu not on the phone |
| JSON files in the repo (`plans/*.json`) | History in git, readable next to the recipes | The static page can't write files; every menu needs a commit; menus are personal and would reach the public repo |

localStorage keys follow `cookbook-lang`: `cookbook-menus` (named saved menus), `cookbook-home` (staples at home), `cookbook-trolley` (ticks in the shop), `cookbook-week` (the last menu, opened by `#/week`).

"Explore" means trying variants: **Save as…** keeps a named copy, listed as links above the board. Side-by-side comparison is left for later.

### Board (laptop)

```
Semana · Explorar menú          perfil: hombre 19–50 ▾   [Guardar como…] [Comparar] [Lista →]

          Día 1         Día 2          Día 3         Día 4          Día 5     Día 6   Día 7
Comida    Fajitas pollo Pollo miel-soja Fajitas carne❄ Tortilla      Carbonara  —       —
Cena      Fajitas pollo Pollo miel-soja Fajitas carne  Tortilla      Carbonara  —       —
Táper     —             ↩ Fajitas pollo ↩ Pollo m-s    ↩ Fajitas c.  ↩ Tortilla  —       —

Nutrición (media diaria de comida + cena, estimación)        10 de 14 comidas planificadas
  Verdura        ███████░░░  2,9 / 4,2 raciones
  Proteína       ███████░░░  2,0 / 3 raciones · cocinados: pollo 2 · ternera 1 · huevo 2 · pescado 0 · legumbres 0
  Cereales       ██████████▲ 3,9 / 3
  Fibra          ███░░░░░░░  8 / 25 g
  Sodio          ██████████▲ 2.100 / 1.300 mg
  Ternera semana 0,25 / 0,65 kg crudo ✓     Pescado 0 / 2 ⚠     Procesados: bacon (Día 5) ⚠

Ayudaría esta semana
  ▸ Tortilla de patatas  +2,8 verdura · menos sodio          [añadir al Día 6]
  ▸ Sin pescado ni legumbres en el recetario  → buscar receta
```

`↩` marks a leftover meal (Plan to Eat's "Leftover" header). Clicking a cook opens it in "Cook together", with that view's stove warning shown on the cook.

### Shopping list (phone and print)

```
Lista · Menú «semana pollo»         $115 en caja · $72 cocinado · $5,20 por comida

FRUTA Y VERDURA
 ☐ Pimientos de colores   2 × 500 g   sobran 340 g
 ☐ Cebolla                ~520 g (3)
CARNE
 ☐ Pechuga de pollo       1 × 1,4 kg  sobran 200 g → Día 2
 ☐ Carne picada           1 × 1 kg    ❄ congelar al llegar · sobran 500 g
…
EN CASA (no comprar)
 ☑ Aceite · Sal · Soja · Miel · Maicena · Arroz
```

Big tap targets; a ticked line drops to the bottom, struck through. `@media print`: one A4 page with the board and the nutrition bars on top and the list by section below, black and white, no buttons.

## Approaches considered

| approach | gains | costs |
|---|---|---|
| **Board of cooks + nutrition panel + list, all in the browser (chosen)** | One data model with "Cook together"; new recipes join automatically; nutrition visible while exploring | Two new ingredient columns to fill (24 rows today); serve counts are estimates |
| Nutrition only from the calc macros (no food groups) | No new columns | Can't see vegetables, fish, legumes or red meat: the guidelines are written in food groups, not grams of protein |
| A fixed weekday calendar | Familiar | The cook wants a guide to explore, not a calendar |

## Order of work

1. "Cook together" lands `fridge_days`, `pack_g`, `equipment:` and `packs.js` with tests.
2. Add `food_group`, `serve_g` and `aisle` to `ingredients.csv`, with a `source` note for each non-default `serve_g`.
3. `nutrition.js`: serves per recipe, adult targets, meal shares, gap score. Tests: the table in "The book today", sodium warning for two fajita meals, red-meat weekly total, a suggestion appears for a vegetable shortfall.
4. Board, URL menus, saved menus.
5. Shopping list, at-home and trolley ticks, print stylesheet.

## Decided with the cook

- Days are a guide, not a calendar: Day 1–7, no weekdays.
- Nutrition balance is the goal of this view.
- Lunch and dinner only, no breakfast or snacks; dinner is often the lunch's leftovers.

## Later

- Recipes to fill the gaps: fish, legumes, vegetable-heavy dishes, lower-sodium seasoning, through the usual "Recommending recipes" process.
- Update targets when the revised ADG is final (2027).
- Offline list (service worker), carrying frozen portions into the next week, nutrition pairing inside "Cook together".
- Compare two saved menus side by side.
- Pass the week's raw stock to the "Cook together" view itself (today only the board's "Add a recipe" list uses it).

## Sources (reviewed 2026-12-14)

Planners and lists:
- [mealime-guide] Mealime, Guide to meal planning. https://www.mealime.com/guides/guide-to-meal-planning
- [mealime-store] Mealime, App Store listing and reviews. https://apps.apple.com/au/app/id1079999103
- [pte-leftover] Plan to Eat, Adding leftovers to the meal planner. https://learn.plantoeat.com/doc/adding-leftovers-to-the-meal-planner
- [pte-app] Plan to Eat, Planning leftovers in the app. https://learn.plantoeat.com/doc/app-planning-leftovers
- [pte-blog] Plan to Eat, Maximizing leftovers. https://www.plantoeat.com/blog/2023/10/maximizing-leftovers-how-to-make-the-most-of-your-meals
- [pte-kitchen] Plan to Eat, Build a meal plan using what's already in your kitchen. https://www.plantoeat.com/blog/how-to-build-a-meal-plan-using-whats-already-in-your-kitchen/
- [paprika] Paprika Recipe Manager. https://paprikaapp.com/
- [tidbits] TidBITS, FunBITS: Paprika Recipe Manager (2014). https://tidbits.com/2014/03/14/funbits-paprika-recipe-manager-for-iphone-ipad-and-mac/
- [anylist-cat] AnyList help, Category sets. https://help.anylist.com/articles/category-sets/
- [anylist-features] AnyList features. https://anylist.com/features
- [cooklang-shop] Cooklang, Shopping lists. https://cooklang.org/docs/use-cases/shopping/
- [cooklang-pantry] Cooklang, Pantry management. https://cooklang.org/guides/pantry/
- [mealie] Mealie, README. https://github.com/mealie-recipes/mealie

Nutrition and food safety:
- [adg-serves] Eat for Health (NHMRC), What is a serve of vegetables? and the standard serve pages. https://www.eatforhealth.gov.au/node/38 (the site blocked automated reading on 2026-12-14; values cross-checked with the sources below)
- [nsw-adg] NSW HealthStats, Australian Dietary Guidelines (serves per day by age and sex). https://www.healthstats.nsw.gov.au/page/Australian-Dietary-Guidelines
- [aghe] Australian Guide to Healthy Eating (2015 print, standard serves: eggs, cheese, legumes, fish, potato). https://bangalow-p.schools.nsw.gov.au/content/dam/doe/sws/schools/b/bangalow-p/localcontent/australian_guidetohealthyeating2015.pdf
- [nhmrc-consult] NHMRC, Revised Australian Dietary Guidelines: public consultation now open. https://nhmrc.gov.au/about-us/news-centre/revised-australian-dietary-guidelines-public-consultation-now-open
- [ni-draft] Nutrition Insight, Australia's draft dietary guidelines push legumes, curb UPFs and red meat. https://www.nutritioninsight.com/news/draft-australian-dietary-guidelines-legumes-red-meat-upf.html
- [beef-adg] Beef Central, Australian Dietary Guidelines: what they say about red meat (455 g a week). https://www.beefcentral.com/news/australian-dietary-guidelines-what-they-say-about-red-meat/
- [beef-draft] Beef Central, The missing number in Australia's new dietary guidelines debate (draft 350–500 g). https://www.beefcentral.com/news/the-missing-number-in-australias-new-dietary-guidelines-debate/
- [hf-fish] Heart Foundation, Not eating enough fish (2–3 serves a week). https://www.heartfoundation.org.au/blog/not-eating-enough-fish
- [sbs-draft] SBS News, Australia's dietary guidelines changes explained (processed meat "little, if any"). https://www.sbs.com.au/news/article/australia-dietary-guidelines-changes-explained/zk6a3q8op
- [fsanz-disc] FSANZ, Application of discretionary food classification. https://www.foodstandards.gov.au/science-data/monitoringnutrients/australianhealthsurveyandaustraliandietaryguidelines/applicationofdiscretionary
- [abs-nrv] ABS, Food and nutrient guidelines (fibre SDT 38 / 28 g; sodium SDT 2,000 mg). https://www.abs.gov.au/statistics/detailed-methodology-information/concepts-sources-methods/intergenerational-health-and-mental-health-study-concepts-sources-and-methods/2020-24/food-and-nutrient-collections/food-and-nutrient-guidelines
- [nhmrc-sodium] NHMRC, NRV update: changes in sodium NRVs. https://www.eatforhealth.gov.au/sites/default/files/2022-10/17122_NHMRC_NRV_Update-Changes_in_sodium_NRVs-final.pdf
- [fsanz-basics] FSANZ, Food safety basics (thaw in the fridge or microwave). https://www.foodstandards.gov.au/consumer/prevention-of-foodborne-illness/food-safety-basics
- [sa-thaw] SA Health, Thawing, cooking, cooling and reheating food. https://www.sahealth.sa.gov.au/wps/wcm/connect/public+content/sa+health+internet/conditions/food+safety/keeping+your+food+safe/thawing+cooking+cooling+and+reheating+food
- Cooked and raw keep times: see the sources in [`batch-cooking.md`](batch-cooking.md).
