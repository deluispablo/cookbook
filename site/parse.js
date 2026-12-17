// Turns the cookbook's recipe Markdown (English or Spanish) and CSVs into plain objects.
// Pure functions: used by the page (app.js) and by tests/parse.test.mjs under Node.

const SECTIONS = {
  ingredients: /^(ingredients|ingredientes)\b/i,
  steps: /^(steps|pasos)\b/i,
  scaling: /^(scaling|escalado)\b/i,
  nutrition: /^(cost|coste)\b/i,
  variations: /^(variations|variantes)\b/i,
  sources: /^(sources|fuentes)\b/i,
  leftovers: /^(leftovers|sobras)\b/i,
};

// calc block header -> key (English calc.py and calc.py --es)
const COLUMNS = {
  'cost $': 'cost', 'coste €': 'cost', kcal: 'kcal',
  protein: 'protein', 'proteínas': 'protein', carbs: 'carbs', hidratos: 'carbs',
  sugars: 'sugars', 'azúcares': 'sugars', fat: 'fat', grasas: 'fat',
  sat_fat: 'sat_fat', saturadas: 'sat_fat', fibre: 'fibre', fibra: 'fibre',
  sodium_mg: 'sodium_mg', 'sal g': 'salt',
};

const DIFFICULTY = { easy: 'easy', medium: 'medium', hard: 'hard', 'fácil': 'easy', media: 'medium', 'difícil': 'hard' };
const EQUIPMENT_ES = { 'sartén': 'frying pan', olla: 'pot', horno: 'oven' };

// leading words of an ingredient note or a step bracket: "optional" (the cook can leave it out),
// "standard" / "alternative" (the recipe's usual way, or its one alternative)
const MARK = /^\s*(optional|opcional|standard|estándar|alternative|alternativa)(?![\p{L}])[\s,;:·-]*/iu;
function marks(s = '') {
  let optional = false, variant = null, m;
  while ((m = s.match(MARK))) {
    const w = m[1].toLowerCase();
    if (w.startsWith('op')) optional = true;
    else variant = w.startsWith('alt') ? 'alt' : 'std';
    s = s.slice(m[0].length);
  }
  return { rest: s, optional, variant };
}
const num = s => parseFloat(String(s).replace(',', '.'));
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
const listItems = body => body.split('\n').filter(l => /^- /.test(l)).map(l => l.slice(2).trim());

function split(md) {
  const parts = md.split(/^## /m);
  const out = { head: parts[0] };
  for (const p of parts.slice(1)) {
    const nl = p.indexOf('\n');
    const heading = (nl < 0 ? p : p.slice(0, nl)).trim();
    const body = nl < 0 ? '' : p.slice(nl + 1);
    const key = Object.keys(SECTIONS).find(k => SECTIONS[k].test(heading));
    if (key) out[key] = { heading, body };
  }
  return out;
}

export function heatOf(b) {
  if (!b) return null;
  b = b.toLowerCase();
  if (/medium-low|medio-bajo|medio bajo/.test(b)) return 'medium-low';
  if (/microwave|microondas/.test(b)) return 'microwave';
  if (/no heat|sin fuego/.test(b)) return 'none';
  if (/high|alto/.test(b)) return 'high';
  if (/medium|medio/.test(b)) return 'medium';
  if (/low|bajo/.test(b)) return 'low';
  return null;
}

export function secsOf(b) {
  if (!b) return null;
  let s = 0, found = false;
  for (const m of b.matchAll(/(\d+(?:[.,]\d+)?)\s*(min|s)\b/g)) {
    s += num(m[1]) * (m[2] === 'min' ? 60 : 1);
    found = true;
  }
  return found ? Math.round(s) : null;
}

// Scales "N g" / "N ml" only; amounts given per serving/person stay as they are.
export function scaleText(text, k) {
  if (k === 1) return text;
  return text.replace(/(\d+(?:[.,]\d+)?)(\s*)(g|ml)\b/g, (m, n, sp, u, off) => {
    if (/^\s*[^.;()]{0,25}?\b(per serving|per person|por ración|por persona)/.test(text.slice(off + m.length))) return m;
    const v = num(n) * k;
    const r = v >= 20 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v));
    return r + sp + u;
  });
}

function parseSteps(body) {
  const steps = [], intro = [];
  for (const line of body.split('\n')) {
    const m = line.match(/^(\d+)\.\s+\*\*(.+?)\*\*\s*(?:\(([^)]*)\))?\s*\.?\s*(.*)$/);
    const tip = line.match(/^\s+-\s*(?:Tip|Consejo|Truco):\s*(.*)$/i);
    if (m) { const k = marks(m[3]); steps.push({ n: +m[1], title: m[2], heat: heatOf(k.rest), secs: secsOf(k.rest), bracket: m[3] || '', text: m[4].trim(), tips: [], optional: k.optional, variant: k.variant }); }
    else if (tip && steps.length) { const x = tip[1].trim(); steps.at(-1).tips.push(x.charAt(0).toUpperCase() + x.slice(1)); }
    else if (!steps.length && line.trim()) intro.push(line.trim());
  }
  return { steps, intro: intro.join(' ') };
}

// ## Leftovers / ## Sobras: "key: value" lines; next-day rating good / ok / poor
const LEFTOVER_KEYS = { 'next-day': 'rating', 'día siguiente': 'rating', keeps: 'keeps', 'se conserva': 'keeps', reheat: 'reheat', recalentar: 'reheat', pack: 'pack', llevar: 'pack' };
function parseLeftovers(body) {
  if (!body) return null;
  const out = {};
  for (const m of body.matchAll(/^([^:\n]+):\s*(.+)$/gm)) {
    const k = LEFTOVER_KEYS[m[1].trim().toLowerCase()];
    if (k) out[k] = m[2].trim();
  }
  if (!out.rating) return null;
  const r = out.rating.toLowerCase();
  out.rating = /^(good|bien)/.test(r) ? 'good' : /^(ok|regular)/.test(r) ? 'ok' : 'poor';
  return out;
}

function parseNutrition(body) {
  const lines = body.split('\n');
  const head = lines.find(l => /^\|\s*(ingredient|ingrediente)\s*\|/.test(l));
  const per = lines.find(l => /^\|\s*\*\*(per serving|por ración)/.test(l));
  if (!head || !per) return null;
  const keys = cells(head), vals = cells(per), out = {};
  keys.forEach((h, i) => { if (COLUMNS[h] && vals[i] && vals[i] !== '?') out[COLUMNS[h]] = num(vals[i]); });
  return out;
}

export function parseRecipe(md) {
  const s = split(md.replace(/\r\n/g, '\n'));
  const meta = {};
  for (const m of s.head.matchAll(/^(servings|raciones|time|tiempo|difficulty|dificultad|tags|etiquetas|equipment|equipo|alternative|alternativa):\s*(.+)$/gm)) meta[m[1]] = m[2].trim();
  const desc = s.head.split(/\n\s*\n/).map(p => p.trim())
    .find(p => p && !p.startsWith('# ') && !/^(servings|raciones|time|tiempo|difficulty|dificultad|tags|etiquetas|equipment|equipo|alternative|alternativa):/m.test(p)) || '';
  const equip = meta.equipment || meta.equipo;

  const ingBody = s.ingredients?.body || '';
  const ingredients = [...ingBody.matchAll(/^\|\s*([a-z0-9_]+)\s*\|\s*([\d.]+)\s*\|\s*(.*?)\s*\|\s*$/gm)]
    .map(m => {
      const k = marks(m[3]);
      return { id: m[1], g: num(m[2]), note: k.rest, optional: k.optional, variant: k.variant };
    });
  const also = ingBody.split('\n').filter(l => l.trim() && !l.startsWith('|')).join(' ').trim();

  const { steps, intro } = parseSteps(s.steps?.body || '');
  const nutBody = s.nutrition?.body || '';
  const nutritionNote = nutBody.replace(/<!--[\s\S]*?-->/g, '').split('\n')
    .filter(l => l.trim() && !l.startsWith('|')).map(l => l.trim());

  return {
    title: (s.head.match(/^# (.+)$/m) || [, ''])[1].trim(),
    servings: parseInt(meta.servings || meta.raciones || '4', 10),
    time: meta.time || meta.tiempo || '',
    difficulty: DIFFICULTY[(meta.difficulty || meta.dificultad || '').toLowerCase()] || null,
    tags: (meta.tags || meta.etiquetas || '').split(',').map(t => t.trim()).filter(Boolean),
    // vessels on the stove at once, in the English vocabulary; null when the recipe doesn't say
    equipment: equip ? equip.split(',').map(t => EQUIPMENT_ES[t.trim().toLowerCase()] || t.trim().toLowerCase()).filter(Boolean) : null,
    desc,
    // the label of the recipe's one alternative (ingredients and steps marked "alternative"), or ''
    alternative: meta.alternative || meta.alternativa || '',
    ingredients,
    also,
    stepsIntro: intro,
    steps,
    scaling: (s.scaling?.body || '').trim(),
    nutrition: parseNutrition(nutBody),
    nutritionNote,
    variations: listItems(s.variations?.body || ''),
    sources: listItems(s.sources?.body || ''),
    sourcesHeading: s.sources?.heading || '',
    leftovers: parseLeftovers(s.leftovers?.body),
  };
}

export function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...data] = rows.filter(r => r.some(Boolean));
  return data.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// recipes/README.md table: | [English title](slug.md) | [Spanish title](es/slug.md) |
export function parseIndex(md) {
  const out = [];
  for (const line of md.split('\n')) {
    if (!line.startsWith('|')) continue;
    const links = [...line.matchAll(/\[([^\]]+)\]\(([^)]+?)\.md\)/g)];
    const en = links.find(l => !l[2].startsWith('es/'));
    if (!en) continue;
    const es = links.find(l => l[2].startsWith('es/'));
    out.push({ slug: en[2].split('/').pop(), en: en[1], es: es ? es[1] : null });
  }
  return out;
}

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const a = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

export function inline(md) {
  const links = [];
  let h = esc(md).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (m, t, u) => `\u0000${links.push(a(u, t)) - 1}\u0000`);
  h = h.replace(/https?:\/\/[^\s,)]+/g, u => {
    const clean = u.replace(/[.;:]$/, '');
    return a(clean, clean.replace(/^https?:\/\/(www\.)?/, '')) + u.slice(clean.length);
  });
  h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
  return h.replace(/\u0000(\d+)\u0000/g, (m, i) => links[i]);
}
