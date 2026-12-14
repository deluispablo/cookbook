import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRecipe, parseCSV } from '../site/parse.js';
import { useIngredients, aggregate, packs, keepsDays, waste, stove, rank, bump } from '../site/packs.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
useIngredients(Object.fromEntries(parseCSV(read('data/ingredients.csv')).map(r => [r.id, r])));
const R = Object.fromEntries(['chicken-fajitas', 'honey-soy-chicken', 'beef-mince-fajitas', 'spaghetti-carbonara', 'spanish-potato-omelette']
  .map(s => [s, { slug: s, recipe: parseRecipe(read(`recipes/${s}.md`)) }]));
const at = (slug, servings) => ({ ...R[slug], servings: servings ?? R[slug].recipe.servings });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.006, `${a} ≈ ${b}`);

test('pack arithmetic: two chicken recipes leave 200 g of a 1.4 kg pack', () => {
  const g = aggregate([at('chicken-fajitas'), at('honey-soy-chicken')]);
  assert.equal(g.chicken_breast, 1200);
  assert.deepEqual(packs('chicken_breast', g.chicken_breast), { packs: 1, leftover_g: 200, fridge_days: 2 });
});

test('stock in the fridge is used before new packs', () => {
  assert.deepEqual(packs('chicken_breast', 600, 200), { packs: 1, leftover_g: 1000, fridge_days: 2 });
  assert.deepEqual(packs('chicken_breast', 150, 200), { packs: 0, leftover_g: 50, fridge_days: 2 });
  assert.equal(packs('garlic', 10).packs, 0);  // no pack size: buy what is needed
});

test('yolks are bought as whole eggs', () => {
  const g = aggregate([at('spaghetti-carbonara')]);
  assert.equal(g.egg_yolk, undefined);
  assert.equal(g.egg_free_range, 51 * 2 + 17 * 2 * 3);  // 2 eggs + 2 yolks = 4 eggs
});

test('keepsDays', () => {
  assert.equal(keepsDays(R['chicken-fajitas'].recipe), 3);
  assert.equal(keepsDays(R['honey-soy-chicken'].recipe), 2);
  assert.equal(keepsDays(R['spaghetti-carbonara'].recipe), 2);
  assert.equal(keepsDays(R['spanish-potato-omelette'].recipe), 2);
});

test('waste and ranking for chicken fajitas', () => {
  near(waste(aggregate([at('chicken-fajitas')])), 1.41);  // chicken, capsicum and half the tortillas left
  const r = rank([at('chicken-fajitas')], ['honey-soy-chicken', 'beef-mince-fajitas', 'spaghetti-carbonara', 'spanish-potato-omelette'].map(s => R[s]));
  assert.deepEqual(r.map(x => x.slug), ['honey-soy-chicken', 'spanish-potato-omelette', 'beef-mince-fajitas', 'spaghetti-carbonara']);
  near(r[0].gain, 0.43);
  assert.deepEqual(r[0].shared, ['chicken_breast']);
  assert.equal(r[0].stove.clash, false);
  near(r[2].gain, -0.34);  // beef fajitas uses the other half of the tortillas
  near(r[3].gain, -0.8);
});

test('ranking with stock: leftover chicken pulls a chicken recipe up', () => {
  const small = { slug: 'x', recipe: { servings: 1, ingredients: [{ id: 'chicken_breast', g: 200 }] } };
  near(rank([at('spanish-potato-omelette')], [small], { chicken_breast: 200 })[0].gain, 200 / 1400);  // uses the stock up
  near(rank([at('spanish-potato-omelette')], [small])[0].gain, -1200 / 1400);  // opens a pack
});

test('stove: carbonara clashes after the two chicken recipes', () => {
  assert.equal(stove([R['chicken-fajitas'].recipe, R['honey-soy-chicken'].recipe]).clash, false);
  const s = stove([R['chicken-fajitas'].recipe, R['honey-soy-chicken'].recipe, R['spaghetti-carbonara'].recipe]);
  assert.equal(s.clash, true);
  assert.deepEqual(s.over.sort(), ['frying pan', 'pot']);
  assert.equal(stove([{ equipment: null }]).unknown, true);
});

test('stove: the oven uses no burner and holds one dish', () => {
  const s = stove([{ equipment: ['oven', 'pot'] }, { equipment: ['frying pan', 'frying pan'] }, { equipment: ['pot'] }]);
  assert.equal(s.burners, 4);
  assert.deepEqual(s.over, ['pot']);
  assert.deepEqual(stove([{ equipment: ['oven'] }, { equipment: ['oven'] }]).over, ['oven']);
});

test('bump: fajitas at 5 servings leaves 50 g of chicken', () => {
  const b = bump([at('chicken-fajitas'), at('honey-soy-chicken')], 'chicken_breast');
  assert.equal(b.servings, 5);
  assert.equal(b.leftover_g, 50);
  assert.equal(bump([at('chicken-fajitas'), at('honey-soy-chicken')], 'broccoli'), null);  // nothing left
});
