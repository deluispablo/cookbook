// Approximate household measures for a cook without scales: counts for countable foods (2 capsicums, 3 cloves),
// spoons and cups for liquids and for dry foods with a known density. Pure functions.
// ING = data/ingredients.csv rows keyed by id: g_per_unit + unit_en / unit_es ("singular|plural"), g_per_ml.

// Australian spoons and cup for English, Spanish ones for Spanish (the tablespoon differs: 20 ml vs 15 ml)
export const SPOON_ML = { en: { tsp: 5, tbsp: 20, cup: 250 }, es: { tsp: 5, tbsp: 15, cup: 250 } };
const SPOON_NAME = { en: { tsp: ['tsp', 'tsp'], tbsp: ['tbsp', 'tbsp'], cup: ['cup', 'cups'] }, es: { tsp: ['cdta', 'cdtas'], tbsp: ['cda', 'cdas'], cup: ['taza', 'tazas'] } };
const GLYPH = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];

// nearest value whose fractional part is in `parts`; 0 is never returned
function nearest(v, parts) {
  let best = 0;
  for (const w of [Math.floor(v), Math.floor(v) + 1]) {
    for (const f of parts) {
      const c = w + f;
      if (c > 0 && (best === 0 || Math.abs(c - v) < Math.abs(best - v) - 1e-9)) best = c;
    }
  }
  return best;
}
export function fmt(v) {
  const w = Math.floor(v + 1e-9), f = v - w;
  const g = GLYPH.find(([x]) => Math.abs(x - f) < 0.01);
  return (w || !g ? String(w) : '') + (g ? g[1] : '');
}
const word = (pair, n) => pair[n > 1 ? 1 : 0];

// 60 ml -> '¼ cup'; 10 ml -> '2 tsp'
export function household(ml, lang = 'en') {
  const s = SPOON_ML[lang] || SPOON_ML.en, names = SPOON_NAME[lang] || SPOON_NAME.en;
  if (!(ml > 0)) return null;
  let n, u;
  if (ml >= 60) { n = nearest(ml / s.cup, [0, 0.25, 1 / 3, 0.5, 2 / 3, 0.75]); u = 'cup'; }
  else if (ml >= s.tbsp) { n = nearest(ml / s.tbsp, [0, 0.5]); u = 'tbsp'; }
  else { n = nearest(ml / s.tsp, ml < 5 ? [0, 0.25, 0.5, 0.75] : [0, 0.5]); u = 'tsp'; }
  return `${fmt(n)} ${word(names[u], n)}`;
}

// grams of an ingredient -> '≈ 2 capsicums' / '≈ 2 tbsp', or null when there is no sensible measure
export function approx(id, grams, ING, lang = 'en') {
  const r = ING[id] || {};
  const unit = r[`unit_${lang}`], gpu = +r.g_per_unit, gpm = +r.g_per_ml;
  if (unit && gpu) {
    const v = grams / gpu;
    if (v < 0.25) return null;
    const n = v >= 5 || unit.startsWith('cm') ? Math.max(1, Math.round(v)) : nearest(v, v < 0.75 ? [0, 0.25, 0.5] : [0, 0.5]);
    return `≈ ${fmt(n)} ${word(unit.split('|'), n)}`;
  }
  if (gpm) { const h = household(grams / gpm, lang); return h && `≈ ${h}`; }
  return null;
}

const STOP = new Set(['the', 'of', 'a', 'an', 'and', 'de', 'del', 'la', 'el', 'los', 'las', 'y', 'with', 'con', 'your', 'tu', 'tus', 'su']);
// words that mean the amount is not the raw ingredient as listed: leave it alone
const COOKED = /^(cooked|cocid[oa]s?|cocinad[oa]s?|drained|escurrid[oa]s?)$/;
const stem = w => w.toLowerCase().replace(/oes$/, 'o').replace(/s$/, '');
const wordsOf = s => s.toLowerCase().normalize('NFC').match(/[a-záéíóúüñ]+/g) || [];

function keywords(id, ING, lang) {
  const r = ING[id] || {};
  const set = new Set([...id.split('_'), ...wordsOf(`${r.display_en || ''} ${r.display_es || ''} ${(r.unit_en || '').replace('|', ' ')} ${(r.unit_es || '').replace('|', ' ')}`)]
    .filter(w => w.length > 2 && !STOP.has(w)).map(stem));
  return set;
}

// The recipe ingredient a "N g" refers to, from the words right after it ("330 g capsicum", "the 10 g of garlic")
// or, when the amount is in brackets, right before it ("half the chicken (300 g)"). The first word must name it;
// a second word only breaks a tie ("red onion" vs "red wine vinegar"). Null unless exactly one fits.
export function whichIngredient(after, before, recipe, ING, lang = 'en') {
  const ids = [...new Set(recipe.ingredients.map(i => i.id))];
  const kw = Object.fromEntries(ids.map(id => [id, keywords(id, ING, lang)]));
  const pick = words => {
    const ws = words.filter(w => !STOP.has(w));
    if (!ws.length || COOKED.test(ws[0]) || COOKED.test(ws[1] || '')) return null;
    const [w1, w2] = ws.map(stem);
    let hit = ids.filter(id => kw[id].has(w1));
    if (hit.length > 1 && w2) hit = hit.filter(id => kw[id].has(w2));
    return hit.length === 1 ? hit[0] : null;
  };
  const clause = s => s.split(/[.,;:()+]/)[0];
  return before != null ? pick(wordsOf(before.split(/[.,;:()]/).at(-1)).reverse()) : pick(wordsOf(clause(after)));
}

// Adds household measures to "N g" (matched ingredients) and "N ml" (spoons and cups) in a recipe text.
export function annotate(text, recipe, ING, lang = 'en') {
  return text.replace(/(\d+(?:[.,]\d+)?)\s*(g|ml)\b(?!\s*\()/g, (m, n, u, off) => {
    const v = parseFloat(n.replace(',', '.'));
    const rest = text.slice(off + m.length);
    const inBrackets = /^\s*\)/.test(rest) && /\(\s*~?\s*$/.test(text.slice(0, off));
    // "2 g oregano (1 tsp)": the text already gives a measure
    if (/^\s*[^.,;()]{0,30}\(\s*[\d½¼¾⅓⅔]/.test(rest)) return m;
    let a = null;
    if (u === 'ml') { const h = household(v, lang); a = h && `≈ ${h}`; }
    else {
      const id = whichIngredient(rest, inBrackets ? text.slice(0, off).replace(/\(\s*~?\s*$/, '') : null, recipe, ING, lang);
      if (id) {
        a = approx(id, v, ING, lang);
        // "the 40 g sachet": the text already counts in the unit (but "330 g capsicum" names the food)
        const r = ING[id] || {}, next = stem(wordsOf(rest)[0] || '');
        const unit = (r[`unit_${lang}`] || '').split('|').map(stem), food = wordsOf(`${r.display_en} ${r.display_es}`).map(stem);
        if (a && unit.includes(next) && !food.includes(next)) a = null;
        // "180 g onion" / "the onion (180 g)": the food is already named, so the count alone is enough ("180 g (≈ 1) onion")
        const near = inBrackets ? wordsOf(text.slice(0, off).split(/[.,;:]/).at(-1)).reverse() : wordsOf(rest);
        const named = stem(near.find(w => !STOP.has(w)) || '');
        if (a && unit.includes(named) && food.includes(named)) a = a.split(' ').slice(0, 2).join(' ');
      }
    }
    if (!a) return m;
    return inBrackets ? `${m} · ${a}` : `${m} (${a})`;
  });
}
