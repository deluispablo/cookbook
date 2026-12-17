import { test } from 'node:test';
import assert from 'node:assert/strict';

test('macrosOf and asCooked', async () => {
  const { macrosOf, asCooked } = await import('../site/nutrition.js');
  const ING = { egg: { kcal: '140', protein: '12', sodium_mg: '140' } };
  const m = macrosOf([{ id: 'egg', g: 200 }], 4, ING, { egg: 0.01 });
  assert.equal(m.kcal, 70); assert.equal(m.protein, 6); assert.equal(m.sodium_mg, 70); assert.equal(m.cost, 0.5); assert.equal(m.fat, 0);
  const r = asCooked({ ingredients: [{ id: 'a' }, { id: 'egg', optional: true }], steps: [{ n: 1, optional: true }, { n: 2 }] }, { optional: false });
  assert.deepEqual(r.ingredients.map(i => i.id), ['a']);
  assert.deepEqual(r.steps.map(s => s.n), [2]);
  const v = { ingredients: [{ id: 'a' }, { id: 'sugar', variant: 'std' }, { id: 'honey', variant: 'alt' }], steps: [{ n: 1, variant: 'std' }, { n: 2, variant: 'alt' }, { n: 3 }] };
  assert.deepEqual(asCooked(v).ingredients.map(i => i.id), ['a', 'sugar']);
  assert.deepEqual(asCooked(v, { alt: true }).ingredients.map(i => i.id), ['a', 'honey']);
  assert.deepEqual(asCooked(v, { alt: true }).steps.map(s => s.n), [2, 3]);
});
