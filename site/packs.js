// Pack arithmetic, keep times and stove fit for cooking several recipes on the same day.
// Shared by the Cook together view and the weekly planner (docs/proposals/batch-cooking.md).
// Pure functions: call useIngredients() once with data/ingredients.csv rows keyed by id.

export const KITCHEN = { burners: 4, 'frying pan': 2, pot: 1, oven: 1 };  // electric oven: no burner
export const PERISHABLE_DAYS = 7;  // raw keep time at or below this counts as perishable
// ids bought inside another product's pack: one 17 g yolk comes from one 51 g egg
const PACK_OF = { egg_yolk: { id: 'egg_free_range', factor: 3 } };

let ING = {};
export const useIngredients = byId => { ING = byId; };

const info = id => {
  const r = ING[id] || {};
  return { pack_g: +r.pack_g || 0, fridge_days: r.fridge_days ? +r.fridge_days : null };
};
export const isPerishable = id => {
  const { pack_g, fridge_days } = info(id);
  return pack_g > 0 && fridge_days != null && fridge_days <= PERISHABLE_DAYS;
};

// [{recipe, servings}] -> {id: grams}, yolks counted as whole eggs
export function aggregate(recipesAtServings) {
  const out = {};
  for (const { recipe, servings } of recipesAtServings) {
    const k = servings / recipe.servings;
    for (const i of recipe.ingredients) {
      const p = PACK_OF[i.id];
      const id = p ? p.id : i.id;
      out[id] = (out[id] || 0) + i.g * k * (p ? p.factor : 1);
    }
  }
  return out;
}

// stock_g: raw stock of this id already in the fridge (an open pack)
export function packs(id, grams, stock_g = 0) {
  const p = PACK_OF[id];
  if (p) { id = p.id; grams *= p.factor; }
  const { pack_g, fridge_days } = info(id);
  if (!pack_g) return { packs: 0, leftover_g: Math.max(0, stock_g - grams), fridge_days };
  const n = Math.max(0, Math.ceil((grams - stock_g) / pack_g - 1e-9));
  return { packs: n, leftover_g: stock_g + n * pack_g - grams, fridge_days };
}

// Days the cooked dish keeps: smallest "N days" in the keeps line, capped at 3 (2 with rice or pasta)
export function keepsDays(recipe) {
  const cap = recipe.ingredients.some(i => /rice|pasta|spaghetti|noodle|macaroni|penne|rigatoni/.test(i.id)) ? 2 : 3;
  const days = [...(recipe.leftovers?.keeps || '').matchAll(/(\d+)\s*(?:days?|días?)\b/gi)].map(m => +m[1]);
  return Math.min(cap, ...days);
}

// Unused share of each perishable pack: sum of leftover_g / pack_g
export function waste(grams, stock = {}) {
  let w = 0;
  for (const id of new Set([...Object.keys(grams), ...Object.keys(stock)])) {
    if (!isPerishable(id)) continue;
    w += packs(id, grams[id] || 0, stock[id] || 0).leftover_g / info(id).pack_g;
  }
  return w;
}

// Vessels needed at once vs. the kitchen
export function stove(recipes) {
  const counts = {};
  let unknown = false;
  for (const r of recipes) {
    if (!r.equipment) { unknown = true; continue; }
    for (const v of r.equipment) counts[v] = (counts[v] || 0) + 1;
  }
  const burners = Object.entries(counts).reduce((a, [v, n]) => a + (v === 'oven' ? 0 : n), 0);
  const over = Object.keys(counts).filter(v => counts[v] > (KITCHEN[v] || 0));
  return { counts, burners, over, clash: over.length > 0 || burners > KITCHEN.burners, unknown };
}

// selection: [{slug, recipe, servings}]; candidates: [{slug, recipe}] at base servings
export function rank(selection, candidates, stock = {}) {
  const base = aggregate(selection);
  const w0 = waste(base, stock);
  const mine = new Set(Object.keys(base).filter(isPerishable));
  return candidates.map(c => {
    const own = aggregate([{ recipe: c.recipe, servings: c.recipe.servings }]);
    const shared = Object.keys(own).filter(id => mine.has(id));
    const gain = Math.round((w0 - waste(aggregate([...selection, { recipe: c.recipe, servings: c.recipe.servings }]), stock)) * 1000) / 1000;
    return { slug: c.slug, gain, shared, stove: stove([...selection.map(s => s.recipe), c.recipe]) };
  }).sort((a, b) => b.gain - a.gain || b.shared.length - a.shared.length);
}

// Smallest servings bump on one selected recipe that leaves under 10 % of a pack of id, without buying another pack
export function bump(selection, id, stock = {}, max = 12) {
  const now = packs(id, aggregate(selection)[id] || 0, stock[id] || 0);
  const pack_g = info(id).pack_g;
  if (!pack_g || now.leftover_g < pack_g * 0.1) return null;
  let best = null;
  selection.forEach((s, i) => {
    if (!s.recipe.ingredients.some(x => x.id === id)) return;
    for (let n = s.servings + 1; n <= max; n++) {
      const sel = selection.map((x, j) => (j === i ? { ...x, servings: n } : x));
      const p = packs(id, aggregate(sel)[id] || 0, stock[id] || 0);
      if (p.packs > now.packs) break;
      if (p.leftover_g < pack_g * 0.1) {
        if (!best || n - s.servings < best.servings - selection[best.i].servings) best = { i, slug: s.slug, servings: n, leftover_g: p.leftover_g };
        break;
      }
    }
  });
  return best;
}
