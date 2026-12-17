// A week of lunches and dinners against the Australian Dietary Guidelines 2013 (docs/proposals/weekly-planner.md).
// Pure functions. ING = data/ingredients.csv rows keyed by id (food_group, serve_g).

// grams of an ingredient, as listed in recipes, that make one ADG standard serve (raw for meat and fish)
export const SERVE_G = { vegetable: 75, legume: 150, fruit: 150, grain: 40, red_meat: 95, poultry: 100, fish: 115, egg: 120, dairy: 40 };
export const PROTEIN = ['poultry', 'red_meat', 'fish', 'egg', 'legume'];
// per day for one adult: the mean of the ADG serves for men (6 veg, 3 protein) and women (5, 2.5) aged 19–50,
// the mean of the fibre Suggested Dietary Targets (38 g, 28 g), the sodium SDT and the FSANZ energy reference
export const TARGET = { veg: 5.5, grain: 6, protein: 2.75, dairy: 2.5, fibre: 33, sodium_mg: 2000, kcal: 2079 };
// share of each daily target that lunch + dinner usually carry (house defaults; breakfast and snacks are not planned)
export const SHARE = { veg: 0.7, protein: 1, grain: 0.5, dairy: 0.3, fibre: 0.65, sodium_mg: 0.65, kcal: 0.65 };
// per week: red meat ≤ 455 g cooked (~650 g raw), fish ≥ 2 serves, legumes ≥ 2 meals (house default)
export const WEEK = { red_meat_g: 650, fish: 2, legume_meals: 2 };

const KEYS = ['veg', 'grain', 'protein', 'dairy', ...PROTEIN, 'red_meat_g', 'processed_g', 'kcal', 'fibre', 'sodium_mg'];
const zero = () => Object.fromEntries(KEYS.map(k => [k, 0]));

// One serving of a recipe: ADG serves per group, protein kinds, red and processed meat grams, and the calc block numbers
export function perServing(recipe, ING) {
  const o = zero();
  for (const i of recipe.ingredients) {
    const row = ING[i.id] || {}, g = row.food_group;
    if (!g) continue;
    const grams = i.g / recipe.servings;
    if (g === 'processed_meat') { o.processed_g += grams; continue; }
    const s = grams / (+row.serve_g || SERVE_G[g]);
    if (g === 'vegetable') o.veg += s;
    else if (g === 'grain') o.grain += s;
    else if (g === 'dairy') o.dairy += s;
    else if (PROTEIN.includes(g)) { o.protein += s; o[g] += s; if (g === 'red_meat') o.red_meat_g += grams; }
  }
  for (const k of ['kcal', 'fibre', 'sodium_mg']) o[k] = recipe.nutrition?.[k] ?? 0;
  return o;
}

// Servings-weighted blend of several recipes cooked together: [{recipe, servings}] -> one average serving
export function blend(items, ING) {
  const o = zero();
  const total = items.reduce((a, x) => a + x.servings, 0);
  for (const { recipe, servings } of items) {
    const p = perServing(recipe, ING);
    for (const k of KEYS) o[k] += p[k] * servings / total;
  }
  return o;
}

// days: one blended serving per planned day, eaten at lunch and again at dinner
export function summary(days) {
  const t = TARGET, n = days.length;
  const sum = k => days.reduce((a, d) => a + 2 * d[k], 0);
  const daily = {}, target = {};
  for (const k of Object.keys(SHARE)) { daily[k] = n ? sum(k) / n : 0; target[k] = t[k] * SHARE[k]; }
  const week = {
    red_meat_g: sum('red_meat_g'), fish: sum('fish'), processed_g: sum('processed_g'),
    legume_meals: days.reduce((a, d) => a + (d.legume > 0 ? 2 : 0), 0),
    meals: Object.fromEntries(PROTEIN.map(k => [k, days.reduce((a, d) => a + (d[k] >= 0.25 ? 2 : 0), 0)])),
  };
  const warn = [];
  if (n) {
    if (daily.veg < 0.9 * target.veg) warn.push('veg');
    if (daily.protein < 0.9 * target.protein) warn.push('protein');
    if (daily.fibre < 0.9 * target.fibre) warn.push('fibre');
    if (daily.sodium_mg > target.sodium_mg) warn.push('sodium');
    if (week.red_meat_g > WEEK.red_meat_g) warn.push('red_meat');
    if (week.fish < WEEK.fish) warn.push('fish');
    if (week.processed_g > 0) warn.push('processed');
    if (week.legume_meals < WEEK.legume_meals) warn.push('legume');
  }
  return { days: n, daily, target, week, warn };
}

// How far a week is from the targets: 0 = all met; lower is better
export function imbalance(s) {
  const short = (v, T) => Math.max(0, 1 - v / T), over = (v, T) => Math.max(0, v / T - 1);
  const { daily: d, target: t, week: w } = s;
  return short(d.veg, t.veg) + short(d.protein, t.protein) + short(d.fibre, t.fibre) + over(d.sodium_mg, t.sodium_mg)
    + 0.5 * Math.abs(d.kcal / t.kcal - 1) + over(w.red_meat_g, WEEK.red_meat_g) + short(w.fish, WEEK.fish)
    + w.processed_g / 200 + 0.5 * short(w.legume_meals, WEEK.legume_meals);
}

// Rank candidates by how much one more planned day of them reduces the imbalance.
// candidates: [{slug, mix}] with mix = perServing(); returns [{slug, gain, why}] best first
export function suggest(days, candidates) {
  const before = summary(days), b0 = imbalance(before);
  return candidates.map(c => {
    const after = summary([...days, c.mix]);
    const why = [];
    const d0 = before.daily, d1 = after.daily, t = after.target;
    if (d0.veg < t.veg && d1.veg > d0.veg + 0.2) why.push('veg');
    if (d0.fibre < t.fibre && d1.fibre > d0.fibre + 0.5) why.push('fibre');
    if (d0.protein < t.protein && d1.protein > d0.protein + 0.1) why.push('protein');
    if (before.days && d1.sodium_mg < d0.sodium_mg - 50) why.push('sodium');
    if (c.mix.fish > 0 && before.week.fish < WEEK.fish) why.push('fish');
    if (c.mix.legume > 0 && before.week.legume_meals < WEEK.legume_meals) why.push('legume');
    return { slug: c.slug, gain: Math.round((b0 - imbalance(after)) * 1000) / 1000, why };
  }).sort((a, b) => b.gain - a.gain);
}

// Per serving of some ingredients, from the per-100 g columns of ingredients.csv; cost from $/g prices.
// Used to take optional extras off a recipe's calc block when the cook leaves them out.
export const MACROS = ['kcal', 'protein', 'carbs', 'sugars', 'fat', 'sat_fat', 'fibre', 'sodium_mg'];
export function macrosOf(ingredients, servings, ING, price = {}) {
  const o = Object.fromEntries([...MACROS, 'cost'].map(k => [k, 0]));
  for (const i of ingredients) {
    const row = ING[i.id] || {}, g = i.g / servings;
    for (const k of MACROS) o[k] += (+row[k] || 0) * g / 100;
    o.cost += (price[i.id] || 0) * g;
  }
  return o;
}

// the recipe as cooked: optional extras in or out, the standard way or its alternative
export function asCooked(r, { optional = true, alt = false } = {}) {
  const keep = x => (optional || !x.optional) && (!x.variant || (x.variant === 'alt') === alt);
  return { ...r, ingredients: r.ingredients.filter(keep), steps: (r.steps || []).filter(keep) };
}
