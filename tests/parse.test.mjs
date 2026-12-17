import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRecipe, heatOf, secsOf, scaleText, parseCSV, parseIndex, inline } from '../site/parse.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fajitas = parseRecipe(read('recipes/beef-mince-fajitas.md'));

test('fajitas header and ingredients', () => {
  assert.equal(fajitas.title, 'Beef mince fajitas');
  assert.equal(fajitas.servings, 4);
  assert.equal(fajitas.time, '30 min');
  assert.match(fajitas.desc, /^Beef mince with capsicum/);
  assert.equal(fajitas.ingredients.length, 9);
  assert.deepEqual(fajitas.ingredients[0], { id: 'beef_mince_regular', g: 500, note: '', optional: false, variant: null });
  assert.match(fajitas.also, /180 ml/);
});

test('fajitas steps', () => {
  assert.equal(fajitas.steps.length, 9);
  const s3 = fajitas.steps[2];
  assert.equal(s3.title, 'Sauté the vegetables');
  assert.equal(s3.heat, 'high');
  assert.equal(s3.secs, 480);
  assert.match(s3.text, /^Onion and capsicum/);
  assert.equal(s3.tips.length, 1);
  assert.equal(fajitas.steps[7].heat, 'microwave');
  assert.equal(fajitas.steps[7].secs, 30);
});

test('step without bracket', () => {
  const s9 = fajitas.steps[8];
  assert.equal(s9.title, 'Serve');
  assert.equal(s9.heat, null);
  assert.equal(s9.secs, null);
  assert.match(s9.text, /^2 tortillas per person/);
});

test('fajitas sections', () => {
  assert.match(fajitas.scaling, /Base 4 servings/);
  assert.equal(fajitas.variations.length, 6);
  assert.equal(fajitas.sources.length, 6);
});

test('tortilla medium-low and 20 min', () => {
  const t = parseRecipe(read('recipes/spanish-potato-omelette.md'));
  assert.equal(t.steps[2].heat, 'medium-low');
  assert.equal(t.steps[2].secs, 1200);
});

test('carbonara nutrition per serving', () => {
  const c = parseRecipe(read('recipes/spaghetti-carbonara.md'));
  assert.equal(c.nutrition.cost, 2.44);
  assert.equal(c.nutrition.kcal, 658);
  assert.equal(c.nutrition.sodium_mg, 894);
  assert.equal(c.nutrition.sat_fat, 10.9);
});

test('no calc block', () => {
  const r = parseRecipe('# X\n\nservings: 2\n\nDesc.\n\n## Ingredients\n\n| ingredient | g | note |\n|---|---|---|\n| salt | 5 | |\n\n## Steps\n\n1. **Eat** (no heat). Now.\n');
  assert.equal(r.nutrition, null);
  assert.equal(r.steps[0].heat, 'none');
});

test('spanish calc block and headings', () => {
  const md = '# Y\n\nraciones: 4\ntiempo: 25 min\n\nDesc.\n\n## Ingredientes\n\n| ingrediente | g | nota |\n|---|---|---|\n| sal | 5 | |\n\n## Pasos\n\n1. **Hierve** (fuego alto, 10 min). Agua.\n   - Consejo: tapa.\n\n## Coste y nutrición\n\n| ingrediente | g | coste € | kcal | proteínas | hidratos | azúcares | grasas | saturadas | fibra | sal g |\n|---|---|---|---|---|---|---|---|---|---|---|\n| **por ración (÷4)** | | 1,48 | 658 | 32,2 | 73,8 | 3,3 | 24,7 | 10,9 | 3,0 | 2,2 |\n';
  const r = parseRecipe(md);
  assert.equal(r.servings, 4);
  assert.equal(r.steps[0].heat, 'high');
  assert.equal(r.steps[0].tips[0], 'Tapa.');
  assert.equal(r.nutrition.cost, 1.48);
  assert.equal(r.nutrition.salt, 2.2);
  assert.equal(r.nutrition.protein, 32.2);
});

test('heatOf and secsOf', () => {
  assert.equal(heatOf('fuego alto, 9 min'), 'high');
  assert.equal(heatOf('fuego medio-bajo, 20 min'), 'medium-low');
  assert.equal(heatOf('sin fuego'), 'none');
  assert.equal(heatOf('microondas, 30 s por tanda'), 'microwave');
  assert.equal(secsOf('low flame, 30 s'), 30);
  assert.equal(secsOf('1 min 30 s'), 90);
  assert.equal(secsOf('no heat'), null);
});

test('scaleText', () => {
  assert.equal(scaleText('Dice 200 g bacon into 1 cm pieces; 4 L water, 60 ml', 0.5),
    'Dice 100 g bacon into 1 cm pieces; 4 L water, 30 ml');
  assert.equal(scaleText('15 g cheese per serving (60 g total)', 2), '15 g cheese per serving (120 g total)');
  assert.equal(scaleText('slice 3–4 mm, 10 g garlic', 1.5), 'slice 3–4 mm, 15 g garlic');
  assert.equal(scaleText('same 200 g', 1), 'same 200 g');
});

test('parseCSV quotes', () => {
  const r = parseCSV('a,b,c\n1,"x, y",3\n');
  assert.deepEqual(r, [{ a: '1', b: 'x, y', c: '3' }]);
});

test('parseIndex', () => {
  const r = parseIndex('| Recipe | Español |\n|---|---|\n| [Fajitas](beef-mince-fajitas.md) | [Fajitas ES](es/beef-mince-fajitas.md) |\n| [Carbonara](spaghetti-carbonara.md) | |\n');
  assert.deepEqual(r, [
    { slug: 'beef-mince-fajitas', en: 'Fajitas', es: 'Fajitas ES' },
    { slug: 'spaghetti-carbonara', en: 'Carbonara', es: null },
  ]);
});

test('inline', () => {
  assert.equal(inline('**Less fat:** a <b> & https://x.com/a'),
    '<strong>Less fat:</strong> a &lt;b&gt; &amp; <a href="https://x.com/a" target="_blank" rel="noopener">x.com/a</a>');
  assert.equal(inline('[t](https://y.org)'), '<a href="https://y.org" target="_blank" rel="noopener">t</a>');
});

test('leftovers section', () => {
  const en = parseRecipe('# A\n\nservings: 4\n\nD.\n\n## Leftovers\n\nnext-day: good\nkeeps: 3 days in the fridge\nreheat: microwave 2 min\npack: tortillas apart\n\n## Sources\n\n- x\n');
  assert.deepEqual(en.leftovers, { rating: 'good', keeps: '3 days in the fridge', reheat: 'microwave 2 min', pack: 'tortillas apart' });
  const es = parseRecipe('# A\n\nraciones: 4\n\nD.\n\n## Sobras\n\ndía siguiente: mejor recién hecha\nse conserva: 2 días\nrecalentar: microondas al 50 %\n');
  assert.deepEqual(es.leftovers, { rating: 'poor', keeps: '2 días', reheat: 'microondas al 50 %' });
  assert.equal(parseRecipe('# A\n\nD.\n').leftovers, null);
  assert.equal(parseRecipe('# A\n\n## Sobras\n\ndía siguiente: regular\n').leftovers.rating, 'ok');
});

test('difficulty: English and Spanish headers map to easy / medium / hard', () => {
  assert.equal(parseRecipe('# A\n\nservings: 4\ndifficulty: medium\n').difficulty, 'medium');
  assert.equal(parseRecipe('# A\n\nraciones: 4\ndificultad: fácil\n').difficulty, 'easy');
  assert.equal(parseRecipe('# A\n\nservings: 4\n').difficulty, null);
});

test('optional ingredients and steps', () => {
  const r = parseRecipe(`# X

servings: 4

## Ingredients

| ingredient | g | note |
|---|---|---|
| chicken_breast | 600 | in strips |
| egg_free_range | 200 | optional, hard-boiled |
| egg_yolk | 20 | opcional |

## Steps

1. **Boil the eggs** (optional, medium flame, 10 min). Text.
2. **Cook** (high flame, 6 min). Text.
3. **Cocer** (opcional). Texto.
`);
  assert.deepEqual(r.ingredients.map(i => [i.id, i.note, i.optional]),
    [['chicken_breast', 'in strips', false], ['egg_free_range', 'hard-boiled', true], ['egg_yolk', '', true]]);
  assert.deepEqual(r.steps.map(s => [s.optional, s.heat, s.secs]), [[true, 'medium', 600], [false, 'high', 360], [true, null, null]]);
});

test('standard and alternative ingredients and steps', () => {
  const r = parseRecipe(`# X

servings: 4
alternativa: Soja y miel en vez de salsa de pescado y azúcar

Desc.

## Ingredientes

| ingrediente | g | nota |
|---|---|---|
| pork_mince_regular | 500 | |
| brown_sugar | 90 | estándar, bien apretado |
| honey | 75 | alternativa |
| fish_sauce | 48 | standard |
| egg_free_range | 100 | optional, alternative, fried |

## Pasos

1. **Carameliza** (estándar, fuego alto, 4 min). Texto.
2. **Carameliza** (alternativa, fuego medio, 5 min). Texto.
`);
  assert.equal(r.alternative, 'Soja y miel en vez de salsa de pescado y azúcar');
  assert.equal(r.desc, 'Desc.');
  assert.deepEqual(r.ingredients.map(i => [i.id, i.note, i.optional, i.variant]), [
    ['pork_mince_regular', '', false, null], ['brown_sugar', 'bien apretado', false, 'std'], ['honey', '', false, 'alt'],
    ['fish_sauce', '', false, 'std'], ['egg_free_range', 'fried', true, 'alt']]);
  assert.deepEqual(r.steps.map(s => [s.variant, s.heat, s.secs]), [['std', 'high', 240], ['alt', 'medium', 300]]);
});
