# Cookbook

A personal cookbook for a gas-stove kitchen in Melbourne, Australia: tested recipes with real supermarket prices, macros per serving, step timers and servings scaling.

- `recipes/` — one Markdown file per recipe (ingredients in grams, timed steps with tips, scaling rules, cost and macros, sources); Spanish versions in `recipes/es/`.
- `site/` — the web reader: open the recipes as interactive cards (servings selector, timers, nutrition and cost, English/Spanish). Run `python3 -m http.server` here and open http://localhost:8000/site/.
- `data/` — purchases and prices from receipts, and nutrition per 100 g for each ingredient.
- `calc.py` — `python3 calc.py recipes/<slug>.md` prints cost and macros; `python3 calc.py` checks receipts add up.
- `templates/recipe-card.html` — the interactive recipe card (servings selector, timers).
- `METHOD.md` — the working method: how recipes are researched, created, changed and shown.

Web: https://deluispablo.github.io/cookbook/site/ (installable on a phone, works offline).
