import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRecipe, parseCSV } from '../site/parse.js';
import { perServing, blend, summary, suggest, WEEK } from '../site/nutrition.js';
import { parsePlan, formatPlan, layout } from '../site/week.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ING = Object.fromEntries(parseCSV(read('data/ingredients.csv')).map(r => [r.id, r]));
const SLUGS = ['chicken-fajitas', 'honey-soy-chicken', 'beef-mince-fajitas', 'spaghetti-carbonara', 'spanish-potato-omelette'];
const R = Object.fromEntries(SLUGS.map(s => [s, parseRecipe(read(`recipes/${s}.md`))]));
const P = Object.fromEntries(SLUGS.map(s => [s, perServing(R[s], ING)]));
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('serves per serving match the proposal table', () => {
  near(P['beef-mince-fajitas'].veg, 1.7); near(P['beef-mince-fajitas'].grain, 2); near(P['beef-mince-fajitas'].red_meat, 1.32);
  near(P['beef-mince-fajitas'].red_meat_g, 125, 0.01);
  near(P['honey-soy-chicken'].veg, 1.13); near(P['honey-soy-chicken'].grain, 2.5); near(P['honey-soy-chicken'].poultry, 1.5);
  assert.equal(P['spaghetti-carbonara'].veg, 0);
  near(P['spaghetti-carbonara'].processed_g, 50, 0.01);
  near(P['spanish-potato-omelette'].veg, 2.83); near(P['spanish-potato-omelette'].egg, 0.64);
  near(P['chicken-fajitas'].sodium_mg, 1221, 1);
});

test('two fajita days: sodium over target, no fish, no legumes', () => {
  const s = summary([P['chicken-fajitas'], P['beef-mince-fajitas']]);
  near(s.daily.sodium_mg, 2439, 1);
  near(s.target.sodium_mg, 1300, 0.01);
  for (const w of ['sodium', 'fish', 'legume', 'fibre']) assert.ok(s.warn.includes(w), w);
  assert.ok(!s.warn.includes('red_meat'));
  near(s.week.red_meat_g, 250, 0.01);
});

test('red meat every day goes over the weekly limit', () => {
  const s = summary(Array(3).fill(P['beef-mince-fajitas']));
  assert.ok(s.week.red_meat_g > WEEK.red_meat_g);
  assert.ok(s.warn.includes('red_meat'));
});

test('a vegetable shortfall puts the tortilla first among suggestions', () => {
  const days = [P['spaghetti-carbonara'], P['honey-soy-chicken']];
  const cands = SLUGS.map(slug => ({ slug, mix: P[slug] }));
  const [best] = suggest(days, cands);
  assert.equal(best.slug, 'spanish-potato-omelette');
  assert.ok(best.why.includes('veg'));
});

test('blend weights by servings', () => {
  const b = blend([{ recipe: R['spaghetti-carbonara'], servings: 4 }, { recipe: R['spanish-potato-omelette'], servings: 4 }], ING);
  near(b.veg, 2.83 / 2);
});

test('menu URL round-trip', () => {
  const q = 'd1=chicken-fajitas:5,honey-soy-chicken&d3=spanish-potato-omelette';
  const plan = parsePlan(q + '&p=f');  // old links with a profile still open
  assert.deepEqual(plan.cooks[1], [{ slug: 'chicken-fajitas', servings: 5 }, { slug: 'honey-soy-chicken', servings: null }]);
  assert.equal(formatPlan(plan), q);
  assert.deepEqual(parsePlan('').cooks, {});
});

test('cooks cover days; keep times, fresh-only and freeze checks', () => {
  const plan = parsePlan('d1=honey-soy-chicken:8&d3=beef-mince-fajitas&d5=spaghetti-carbonara&d6=honey-soy-chicken:12');
  const { cooks, days } = layout(plan, R, ING);
  const [hs, beef, carb, hs12] = cooks;
  assert.equal(hs.span, 2);  // 8 servings: day 1–2, box on day 3, 2 days after cooking
  assert.deepEqual(hs.tooLong, []);
  assert.deepEqual(days[2].meals, [hs]);
  assert.deepEqual(days[3].box, [hs]);
  assert.deepEqual(beef.freeze, ['beef_mince_regular']);  // day 3: raw mince waited 2 days
  assert.deepEqual(hs.freeze, []);
  assert.ok(carb.freshOnly);
  assert.equal(hs12.span, 3);
  assert.deepEqual(hs12.tooLong, ['honey-soy-chicken']);  // rice: 2 days at most
  assert.equal(days[7].meals.length, 1);  // day 8 is outside the board
});

test('parsePlan drops anything that is not a slug and clamps servings', () => {
  const plan = parsePlan('d1=chicken-fajitas:1e6,"><img onerror%3Dx>:2,pisto-with-eggs:2.4&d2=x:0');
  assert.deepEqual(plan.cooks[1], [{ slug: 'chicken-fajitas', servings: 24 }, { slug: 'pisto-with-eggs', servings: 2 }]);
  assert.deepEqual(plan.cooks[2], [{ slug: 'x', servings: 1 }]);
});
