// Week board arithmetic: menu URL, which days each cook covers, keep-time and raw-age checks.
// A cook placed on day d feeds that day's lunch (1) and dinner (2) and the next day's lunch box (1).
import { keepsDays } from './packs.js';

export const DAYS = 7;
export const PER_DAY = 4;
export const SLUG = /^[a-z0-9-]+$/;
export const MAX_SERVINGS = 24;
export const clampServings = n => Math.max(1, Math.min(MAX_SERVINGS, Math.round(+n) || 1));

// 'd1=chicken-fajitas:5,honey-soy-chicken&d3=x' <-> {cooks: {1: [{slug, servings}]}}
export function parsePlan(query) {
  const plan = { cooks: {} };
  for (const part of (query || '').split('&')) {
    const [k, v = ''] = part.split('=');
    const m = /^d([1-7])$/.exec(k);
    if (m && v) {
      // the router has already decoded the hash; anything that isn't a plain slug is dropped (it ends up in links)
      plan.cooks[+m[1]] = v.split(',').map(x => x.split(':')).filter(([slug]) => SLUG.test(slug))
        .map(([slug, n]) => ({ slug, servings: n ? clampServings(n) : null }));
    }
  }
  return plan;
}

export function formatPlan(plan) {
  const parts = Object.keys(plan.cooks).sort((a, b) => a - b).filter(d => plan.cooks[d].length)
    .map(d => `d${d}=` + plan.cooks[d].map(c => c.slug + (c.servings ? ':' + c.servings : '')).join(','));
  return parts.join('&');
}

// bySlug: {slug: recipe}; ING: ingredient rows. Returns the cooks with their checks and, per day, which cook feeds it.
export function layout(plan, bySlug, ING) {
  const cooks = [];
  const days = Array.from({ length: DAYS + 1 }, () => ({ meals: [], box: [] }));  // index 1..7
  for (const d of Object.keys(plan.cooks).map(Number).sort((a, b) => a - b)) {
    const items = plan.cooks[d].filter(c => bySlug[c.slug])
      .map(c => ({ slug: c.slug, recipe: bySlug[c.slug], servings: c.servings || bySlug[c.slug].servings }));
    if (!items.length) continue;
    const total = items.reduce((a, x) => a + x.servings, 0);
    const span = Math.max(1, Math.floor(total / PER_DAY));
    const cook = { day: d, items, total, span, extra: total - span * PER_DAY };
    // the last lunch box is eaten `span` days after cooking
    cook.tooLong = items.filter(x => span > keepsDays(x.recipe)).map(x => x.slug);
    cook.fresh = items.filter(x => x.recipe.leftovers?.rating === 'poor').map(x => x.slug);
    cook.freshOnly = cook.fresh.length === items.length;
    // shop before day 1: a raw perishable cooked on day d has waited d - 1 days
    cook.freeze = [...new Set(items.flatMap(x => x.recipe.ingredients.map(i => i.id)))]
      .filter(id => ING[id]?.fridge_days && d - 1 >= +ING[id].fridge_days);
    cooks.push(cook);
    for (let j = 0; j < span; j++) if (d + j <= DAYS) days[d + j].meals.push(cook);
    for (let j = 1; j <= span; j++) if (d + j <= DAYS) days[d + j].box.push(cook);
  }
  return { cooks, days };
}
