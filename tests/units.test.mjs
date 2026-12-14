import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRecipe, parseCSV } from '../site/parse.js';
import { household, approx, annotate, whichIngredient, fmt } from '../site/units.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const ING = Object.fromEntries(parseCSV(read('data/ingredients.csv')).map(r => [r.id, r]));
const recipe = (slug, l = 'en') => parseRecipe(read(`recipes/${l === 'es' ? 'es/' : ''}${slug}.md`));

test('fractions', () => {
  assert.equal(fmt(1.5), '1½');
  assert.equal(fmt(0.25), '¼');
  assert.equal(fmt(2 / 3), '⅔');
  assert.equal(fmt(3), '3');
});

test('spoons and cups: Australian in English, Spanish in Spanish', () => {
  assert.equal(household(60, 'en'), '¼ cup');
  assert.equal(household(60, 'es'), '¼ taza');
  assert.equal(household(180, 'en'), '¾ cup');
  assert.equal(household(470, 'es'), '2 tazas');
  assert.equal(household(10, 'en'), '2 tsp');
  assert.equal(household(10, 'es'), '2 cdtas');
  assert.equal(household(15, 'en'), '3 tsp');   // under one 20 ml Australian tablespoon
  assert.equal(household(15, 'es'), '1 cda');   // one 15 ml Spanish cucharada
  assert.equal(household(45, 'es'), '3 cdas');
  assert.equal(household(30, 'en'), '1½ tbsp');
  assert.equal(household(1.25, 'en'), '¼ tsp');
});

test('counts for countable foods, spoons for liquids by density, nothing for pasta', () => {
  assert.equal(approx('capsicum_3_colour', 330, ING, 'en'), '≈ 2 capsicums');
  assert.equal(approx('capsicum_3_colour', 330, ING, 'es'), '≈ 2 pimientos');
  assert.equal(approx('garlic', 10, ING, 'es'), '≈ 2 dientes');
  assert.equal(approx('chicken_breast', 600, ING, 'es'), '≈ 3 pechugas');
  assert.equal(approx('chicken_breast', 300, ING, 'en'), '≈ 1½ fillets');
  assert.equal(approx('red_onion', 75, ING, 'en'), '≈ ½ onion');
  assert.equal(approx('honey', 45, ING, 'es'), '≈ 2 cdas');
  assert.equal(approx('jasmine_rice', 300, ING, 'en'), '≈ 1½ cups');
  assert.equal(approx('spaghetti_dry', 400, ING, 'en'), null);
  assert.equal(approx('beef_mince_regular', 500, ING, 'en'), null);
});

test('a step amount is matched to one ingredient, or left alone', () => {
  const r = recipe('honey-soy-chicken');
  assert.equal(whichIngredient(' soy sauce and', null, r, ING), 'soy_sauce');
  assert.equal(whichIngredient(' of garlic and', null, r, ING), 'garlic');
  assert.equal(whichIngredient(') in one layer', 'Half the chicken ', r, ING), 'chicken_breast');
  assert.equal(whichIngredient(' of cooked rice per serving', null, r, ING), null);
  const m = recipe('mediterranean-chicken-pasta-salad');
  assert.equal(whichIngredient(' red onion', null, m, ING), 'red_onion');  // "red" alone would also fit the vinegar
  assert.equal(whichIngredient(' of vegetables', null, recipe('beef-mince-fajitas'), ING), null);
});

test('annotate step text', () => {
  const r = recipe('chicken-fajitas');
  assert.equal(annotate('cut 330 g capsicum into strips and mince 10 g garlic', r, ING, 'en'),
    'cut 330 g (≈ 2) capsicum into strips and mince 10 g (≈ 2 cloves) garlic');
  assert.equal(annotate('add 60 ml water', r, ING, 'en'), 'add 60 ml (≈ ¼ cup) water');
  assert.equal(annotate('half the chicken (300 g) in one layer', r, ING, 'en'), 'half the chicken (300 g · ≈ 1½ fillets) in one layer');
  assert.equal(annotate('the 510 g of vegetables', r, ING, 'en'), 'the 510 g of vegetables');
  assert.equal(annotate('the 40 g sachet', r, ING, 'en'), 'the 40 g sachet');  // already counted in sachets
  const es = recipe('beef-mince-fajitas', 'es');
  assert.equal(annotate('la cebolla (180 g) en juliana', es, ING, 'es'), 'la cebolla (180 g · ≈ 1) en juliana');
  const m = recipe('mediterranean-chicken-pasta-salad');
  assert.equal(annotate('2 g oregano (1 tsp)', m, ING, 'en'), '2 g oregano (1 tsp)');  // the text already gives a measure
});
