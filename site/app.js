import { parseRecipe, scaleText, parseCSV, parseIndex, inline } from './parse.js';
import { useIngredients, aggregate, packs, keepsDays, isPerishable, stove, rank, bump, KITCHEN } from './packs.js';
import { perServing, blend, summary, suggest, PROTEIN, WEEK, MACROS, macrosOf, asCooked } from './nutrition.js';
import { parsePlan, formatPlan, layout, SLUG, clampServings } from './week.js';
import { approx, annotate } from './units.js';

const ROOT = '../';  // the page lives in site/, recipes and data are siblings
const app = document.getElementById('app');

const T = {
  en: {
    home: 'Cookbook',
    people: 'Servings', fewer: 'One serving fewer', more: 'One serving more',
    ingredients: 'Ingredients', nutrition: 'Nutrition and cost per serving', steps: 'Steps',
    variations: 'Variations and substitutions', scaling: 'Cooking more or fewer servings',
    servings: 'servings',
    cost: 'Cost per serving', total: (v, n) => `total ${v} for ${n}`, di: 'DI',
    energy: 'Energy', protein: 'Protein', carbs: 'Carbs', sugars: 'Sugars', fat: 'Fat', sat_fat: 'Sat. fat',
    fibre: 'Fibre', sodium_mg: 'Sodium', salt: 'Salt', calFrom: 'Calories from',
    heat: { high: 'High flame', medium: 'Medium flame', 'medium-low': 'Medium-low flame', low: 'Low flame', none: 'No heat', microwave: 'Microwave' },
    start: 'Start timer, step', pause: 'Pause timer, step', reset: 'Reset timer, step', done: 'Done', doneSay: n => `Step ${n} timer done`,
    missing: 'Could not load', fileProto: 'Open this page through a local web server: run <code>python3 -m http.server</code> in the cookbook folder and go to <a href="http://localhost:8000/site/">localhost:8000/site/</a>.',
    lang: 'Language',
    difficulty: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    nextShort: { good: 'Keeps', ok: 'With tips', poor: 'Eat fresh' },
    nextDay: { good: 'Great next day', ok: 'Next day, with tips', poor: 'Best eaten fresh' },
    leftovers: 'Leftovers and next day', keeps: 'Keeps', reheat: 'Reheat', pack: 'Pack',
    together: 'Cook together', optional: 'Optional', withOptional: 'Include the optional extras', useAlt: 'Use the alternative',
    pickFirst: 'Start with a recipe', cooking: 'Cooking', goesWith: 'Goes with', noShared: 'No shared perishables',
    shares: 'shares', usesUp: 'uses up open packs', opens: (x, g) => `${x}: opens a pack, ${g} g left`,
    add: 'Add', remove: 'Remove', stove: 'Stove',
    vessel: (v, n) => `${n} ${v}${n > 1 ? 's' : ''}`, burners: (n, m) => `${n} of ${m} burners`,
    busy: v => `${v} busy: cook it after`, noEquip: 'pans not listed',
    leftRaw: 'Open packs', left: (g, p, d) => `${g} g of ${p} g left · keeps ${d} days raw`,
    bump: (x, n, g) => `${x} at ${n} servings: ${g} g left`, apply: 'Apply', alsoIn: 'Also used in',
    freeze: d => `Freeze it raw today if you won't cook it within ${d} days.`, allUsed: 'Every perishable pack is used up.',
    shop: 'Shopping list', packOf: (n, g) => `${n} × ${g} g pack`,
    order: 'Cooking order', prep: 'Prep first: shared ingredients', cookLongest: 'Then cook, longest first',
    whenFree: 'when its pan or pot is free', meals: 'Meals', perMeal: 'Servings per meal',
    meal: i => `${['Today', 'Tomorrow'][Math.floor(i / 2)] || `Day ${Math.floor(i / 2) + 1}`} ${i % 2 ? 'dinner' : 'lunch'}`,
    tooLate: d => `past its ${d}-day fridge limit: eat it earlier or freeze it`,
  },
  es: {
    home: 'Recetario',
    people: 'Raciones', fewer: 'Una ración menos', more: 'Una ración más',
    ingredients: 'Ingredientes', nutrition: 'Nutrición y coste por ración', steps: 'Pasos',
    variations: 'Variantes y sustituciones', scaling: 'Si cocinas más o menos raciones',
    servings: 'raciones',
    cost: 'Coste por ración', total: (v, n) => `total ${v} para ${n}`, di: 'IR',
    energy: 'Energía', protein: 'Proteínas', carbs: 'Hidratos', sugars: 'Azúcares', fat: 'Grasas', sat_fat: 'Saturadas',
    fibre: 'Fibra', sodium_mg: 'Sodio', salt: 'Sal', calFrom: 'Calorías de',
    heat: { high: 'Fuego alto', medium: 'Fuego medio', 'medium-low': 'Fuego medio-bajo', low: 'Fuego bajo', none: 'Sin fuego', microwave: 'Microondas' },
    start: 'Iniciar temporizador, paso', pause: 'Pausar temporizador, paso', reset: 'Reiniciar temporizador, paso', done: 'Listo', doneSay: n => `Temporizador del paso ${n} terminado`,
    missing: 'No se pudo cargar', fileProto: 'Abre esta página con un servidor local: ejecuta <code>python3 -m http.server</code> en la carpeta del recetario y entra en <a href="http://localhost:8000/site/">localhost:8000/site/</a>.',
    lang: 'Idioma',
    difficulty: { easy: 'Fácil', medium: 'Media', hard: 'Difícil' },
    nextShort: { good: 'Aguanta', ok: 'Con trucos', poor: 'Recién hecha' },
    nextDay: { good: 'Aguanta al día siguiente', ok: 'Al día siguiente, con trucos', poor: 'Mejor recién hecha' },
    leftovers: 'Sobras y día siguiente', keeps: 'Se conserva', reheat: 'Recalentar', pack: 'Llevar',
    together: 'Cocinar a la vez', optional: 'Opcional', withOptional: 'Incluir los opcionales', useAlt: 'Usar la alternativa',
    pickFirst: 'Empieza por una receta', cooking: 'Vas a cocinar', goesWith: 'Combina con', noShared: 'Sin perecederos en común',
    shares: 'comparte', usesUp: 'aprovecha paquetes abiertos', opens: (x, g) => `${x}: abre un paquete, sobran ${g} g`,
    add: 'Añadir', remove: 'Quitar', stove: 'Fuegos',
    vessel: (v, n) => `${n} ${{ 'frying pan': n > 1 ? 'sartenes' : 'sartén', pot: n > 1 ? 'ollas' : 'olla', oven: n > 1 ? 'hornos' : 'horno' }[v] || v}`,
    burners: (n, m) => `${n} de ${m} fuegos`,
    busy: v => `${{ 'frying pan': 'sartén', pot: 'olla', oven: 'horno' }[v] || v} ${v === 'oven' ? 'ocupado' : 'ocupada'}: después`, noEquip: 'recipientes sin indicar',
    leftRaw: 'Paquetes abiertos', left: (g, p, d) => `sobran ${g} g de ${p} g · aguanta ${d} días crudo`,
    bump: (x, n, g) => `${x} a ${n} raciones: sobran ${g} g`, apply: 'Aplicar', alsoIn: 'También en',
    freeze: d => `Congélalo crudo hoy si no lo vas a cocinar en ${d} días.`, allUsed: 'Se aprovechan todos los paquetes perecederos.',
    shop: 'Lista de la compra', packOf: (n, g) => `${n} × paquete de ${g} g`,
    order: 'Orden', prep: 'Primero, preparar lo compartido', cookLongest: 'Después, cocinar de la más larga a la más corta',
    whenFree: 'cuando quede libre su sartén u olla', meals: 'Comidas', perMeal: 'Raciones por comida',
    meal: i => `${['Hoy', 'Mañana'][Math.floor(i / 2)] || `Día ${Math.floor(i / 2) + 1}`}, ${i % 2 ? 'cena' : 'comida'}`,
    tooLate: d => `pasa su límite de ${d} días en nevera: cómela antes o congélala`,
  },
};

// Week: explore a week of lunches and dinners, its nutrition and its shopping list (docs/proposals/weekly-planner.md)
const W = {
  en: {
    week: 'Weekly menu', intro: 'Each cook covers that day\'s lunch and dinner and the next day\'s lunch box.',
    day: d => `Day ${d}`, lunchDinner: 'Lunch and dinner', box: 'Lunch box', cookHere: 'Cook here…',
    addRecipe: 'Add a recipe…', usesOpen: 'uses open packs', planned: (n, m) => `${n} of ${m} meals planned`,
    list: 'Shopping list', save: 'Save as…', saveName: 'Name for this menu',
    clear: 'Clear', saved: 'Saved menus', openTogether: 'Open in Cook together', covers: n => `covers ${n} day${n > 1 ? 's' : ''}`,
    extra: n => (n > 0 ? `${n} extra serving${n > 1 ? 's' : ''}` : `${-n} serving${n < -1 ? 's' : ''} short of the lunch box`),
    tooLong: (x, d) => `${x} keeps ${d} days: fewer servings or freeze some`, freshOnly: x => `${x} is best fresh: the lunch box needs another recipe`,
    freshNote: x => `eat ${x} fresh; the lunch box comes from the rest`, freeze: x => `freeze on arrival: ${x}`, overlap: 'two cooks feed this day',
    nutrition: 'Nutrition', perDay: 'average per planned day, lunch + dinner; vegetables, protein and grains in serves', perWeek: 'This week',
    veg: 'Vegetables', protein: 'Protein foods', grain: 'Grains', fibre: 'Fibre', sodium: 'Sodium', energy: 'Energy',
    serves: 'serves', redMeat: 'Red meat (raw)', fish: 'Fish', legumeMeals: 'Legume meals', processed: 'Processed meat',
    kinds: { poultry: 'poultry', red_meat: 'red meat', fish: 'fish', egg: 'egg', legume: 'legumes' }, mealsOf: 'Meals with',
    warn: {
      veg: 'Short on vegetables.', protein: 'Short on protein foods.', fibre: 'Short on fibre.', sodium: 'Too much sodium: try the lower-salt options in the recipes\' variations.',
      red_meat: 'Over the weekly red meat limit (455 g cooked).', fish: 'Under 2 serves of fish this week.', processed: 'Processed meat: the guidelines say keep it occasional.',
      legume: 'Few legume meals: the draft guidelines ask for more.',
    },
    noneInBook: x => `No recipe with ${x} in the book yet.`,
    help: 'Would help this week', addTo: d => `Add to day ${d}`, why: { veg: 'more vegetables', fibre: 'more fibre', protein: 'more protein', sodium: 'less sodium', fish: 'fish', legume: 'legumes' },
    atHome: 'Got it', copy: 'Copy list', copied: 'List copied', copyFailed: 'Couldn\'t copy the list', clearTicks: 'Untick all',
    left: g => `${typeof g === 'number' ? g + ' g' : g} left`, freezeArrive: 'freeze on arrival, thaw in the fridge the night before', alsoIn: 'also in',
    costTill: 'Still to buy', costCooked: 'Cooked cost', perMeal: 'per meal', emptyList: 'Nothing to buy.', occasional: 'occasional',
    aisle: { produce: 'Fruit and veg', meat: 'Meat', deli: 'Deli', 'dairy-eggs': 'Dairy and eggs', bakery: 'Bakery', international: 'International', pantry: 'Pantry', frozen: 'Frozen', '': 'Other' },
  },
  es: {
    week: 'Menú semanal', intro: 'Cada cocinado da la comida y la cena de ese día y el táper del siguiente.',
    day: d => `Día ${d}`, lunchDinner: 'Comida y cena', box: 'Táper', cookHere: 'Cocinar aquí…',
    addRecipe: 'Añadir receta…', usesOpen: 'aprovecha paquetes abiertos', planned: (n, m) => `${n} de ${m} comidas planificadas`,
    list: 'Lista de la compra', save: 'Guardar como…', saveName: 'Nombre del menú',
    clear: 'Vaciar', saved: 'Menús guardados', openTogether: 'Abrir en Cocinar a la vez', covers: n => `cubre ${n} día${n > 1 ? 's' : ''}`,
    extra: n => (n > 0 ? `${n} ${n > 1 ? 'raciones' : 'ración'} de más` : `faltan ${-n} ${n < -1 ? 'raciones' : 'ración'} para el táper`),
    tooLong: (x, d) => `${x} aguanta ${d} días: menos raciones o congela una parte`, freshOnly: x => `${x} es mejor recién hecha: el táper necesita otra receta`,
    freshNote: x => `come ${x} recién hecha; el táper sale del resto`, freeze: x => `congelar al llegar: ${x}`, overlap: 'dos cocinados para este día',
    nutrition: 'Nutrición', perDay: 'media por día planificado, comida + cena; verdura, proteína y cereales en raciones', perWeek: 'Esta semana',
    veg: 'Verdura', protein: 'Proteína', grain: 'Cereales', fibre: 'Fibra', sodium: 'Sal', energy: 'Energía',
    serves: 'raciones', redMeat: 'Carne roja (cruda)', fish: 'Pescado', legumeMeals: 'Comidas con legumbres', processed: 'Carne procesada',
    kinds: { poultry: 'pollo', red_meat: 'carne roja', fish: 'pescado', egg: 'huevo', legume: 'legumbres' }, mealsOf: 'Comidas con',
    warn: {
      veg: 'Falta verdura.', protein: 'Falta proteína.', fibre: 'Falta fibra.', sodium: 'Demasiada sal: prueba las opciones con menos sal de las variantes de cada receta.',
      red_meat: 'Pasa del límite semanal de carne roja (455 g cocinada).', fish: 'Menos de 2 raciones de pescado esta semana.', processed: 'Carne procesada: las guías dicen que sea ocasional.',
      legume: 'Pocas comidas con legumbres: el borrador de las guías pide más.',
    },
    noneInBook: x => `Aún no hay ninguna receta con ${x} en el recetario.`,
    help: 'Ayudaría esta semana', addTo: d => `Añadir al día ${d}`, why: { veg: 'más verdura', fibre: 'más fibra', protein: 'más proteína', sodium: 'menos sal', fish: 'pescado', legume: 'legumbres' },
    atHome: 'Ya lo tengo', copy: 'Copiar lista', copied: 'Lista copiada', copyFailed: 'No se pudo copiar la lista', clearTicks: 'Desmarcar todo',
    left: g => `sobran ${typeof g === 'number' ? g + ' g' : g}`, freezeArrive: 'congelar al llegar y descongelar en la nevera la noche antes', alsoIn: 'también en',
    costTill: 'Por comprar', costCooked: 'Coste cocinado', perMeal: 'por comida', emptyList: 'Nada que comprar.', occasional: 'ocasional',
    aisle: { produce: 'Fruta y verdura', meat: 'Carne', deli: 'Charcutería', 'dairy-eggs': 'Lácteos y huevos', bakery: 'Panadería', international: 'Internacional', pantry: 'Despensa', frozen: 'Congelados', '': 'Otros' },
  },
};


// Reference intakes: FSANZ (Australia, 8700 kJ) for English, EU (Regulation 1169/2011; fibre: EFSA) for Spanish
const DI = {
  en: { kcal: 2079, protein: 50, carbs: 310, sugars: 90, fat: 70, sat_fat: 24, fibre: 30, sodium_mg: 2300 },
  es: { kcal: 2000, protein: 50, carbs: 260, sugars: 90, fat: 70, sat_fat: 20, fibre: 25, salt: 6 },
};
const LOCALE = { en: 'en-AU', es: 'es-ES' };
const CURRENCY = { en: 'AUD', es: 'EUR' };
const NEXT_DAY_CLASS = { good: 'lo', ok: 'me', poor: 'hi' };
const DIFF_CLASS = { easy: 'lo', medium: 'me', hard: 'hi' };
const HEAT_CLASS = { high: 'hi', medium: 'me', 'medium-low': 'lo', low: 'lo', microwave: 'mw', none: '' };
const AISLES = ['produce', 'meat', 'deli', 'dairy-eggs', 'bakery', 'international', 'pantry', 'frozen', ''];
const HAVE_MS = 2 * 24 * 3600 * 1000;  // a "got it" tick lasts one shopping trip

let lang = localStorage.getItem('cookbook-lang') === 'es' ? 'es' : 'en';
const cache = new Map();
const store = (k, v) => (v === undefined ? JSON.parse(localStorage.getItem(k) || 'null') : localStorage.setItem(k, JSON.stringify(v)));
let stayY = null;  // keep the scroll position when a view re-renders after an edit

// ---- formatting ----
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (v, l = lang) => new Intl.NumberFormat(LOCALE[l], { style: 'currency', currency: CURRENCY[l] }).format(v);
const dec = (v, l = lang, d = 1) => v.toLocaleString(LOCALE[l], { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v, l = lang) => v.toLocaleString(LOCALE[l], { maximumFractionDigits: 1 });
const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const roundQty = v => (v >= 20 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v)));
const icon = name => `<i class="ti ti-${name}" aria-hidden="true"></i>`;
const say = msg => { const s = document.getElementById('status'); if (s) s.textContent = msg; };

// ---- data ----
async function get(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(ROOT + path, { cache: 'no-cache' }).then(r => {  // revalidate: edited recipes show on reload
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return r.text();
    }).catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}
const pathOf = (slug, l) => (l === 'es' ? `recipes/es/${slug}.md` : `recipes/${slug}.md`);

async function loadPrices() {
  const rankOf = { estimated: 0, 'coles-online': 1 };
  const rows = parseCSV(await get('data/purchases.csv')).filter(p => p.unit === 'g')
    .sort((a, b) => a.date.localeCompare(b.date) || (rankOf[a.receipt] ?? 2) - (rankOf[b.receipt] ?? 2));
  const price = {}, bought = {};
  for (const p of rows) { price[p.product_id] = +p.price / +p.quantity; bought[p.product_id] = +p.quantity; }  // most recent wins
  const fx = parseCSV(await get('data/fx.csv')).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return { price, bought, fx: +fx.rate };
}

// Everything a view needs, once per language. Numbers come from the English file (AUD, sodium);
// `loc` is the file in the chosen language (titles, steps), English when there is no translation.
const books = {};
function loadBook() {
  const l = lang;
  books[l] ||= (async () => {
    const [index, names, prices] = await Promise.all([parseIndex(await get('recipes/README.md')), get('data/ingredients.csv'), loadPrices()]);
    const ING = Object.fromEntries(parseCSV(names).map(r => [r.id, r]));
    useIngredients(ING);
    const recipes = await Promise.all(index.map(async e => {
      const en = parseRecipe(await get(pathOf(e.slug, 'en')));
      let loc = en, rl = 'en';
      if (l === 'es' && e.es) {
        try { loc = parseRecipe(await get(pathOf(e.slug, 'es'))); rl = 'es'; } catch { /* offline without the Spanish file: English */ }
      }
      return { slug: e.slug, en, loc, l: rl, title: loc.title };
    }));
    return {
      ...prices, names: ING, recipes, hasEs: index.some(e => e.es),
      bySlug: Object.fromEntries(recipes.map(x => [x.slug, x])),
      conv: l === 'es' ? prices.fx : 1,
      name: id => ING[id]?.[l === 'es' ? 'display_es' : 'display_en'] || id.replace(/_/g, ' '),
    };
  })().catch(e => { delete books[l]; throw e; });
  return books[l];
}

// ---- shared components: every view builds these the same way ----
function langSwitch(hasEs) {
  if (!hasEs) return '';
  return `<div class="lang" role="group" aria-label="${T[lang].lang}">` +
    ['en', 'es'].map(l => `<button data-lang="${l}" aria-pressed="${lang === l}">${l.toUpperCase()}</button>`).join('') + '</div>';
}
let carry = null;  // running timers handed over a language switch
function bindLang() {
  app.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    carry = Object.fromEntries(timers.map(o => [o.step, { left: o.left, end: o.end, run: !!o.iv }]));
    lang = b.dataset.lang;
    localStorage.setItem('cookbook-lang', lang);
    stayY = scrollY;
    route();
  });
}

// back link + language switch, then the page title (the home page puts its brand title in the bar)
function pageHead(book, title, back) {
  if (!back) return `<div class="top"><h1 class="brand" tabindex="-1"><img src="icons/icon.svg" width="32" height="32" alt="">${esc(title)}</h1>${langSwitch(book.hasEs)}</div>`;
  return `<div class="top"><a class="back" href="${esc(back[0])}">${icon('arrow-left')}${esc(back[1])}</a>${langSwitch(book.hasEs)}</div>
    <h1 tabindex="-1">${esc(title)}</h1>`;
}
const btn = (href, ico, text, attrs = '') => (href
  ? `<a class="btn" href="${esc(href)}"${attrs}>${ico ? icon(ico) : ''}<span>${text}</span></a>`
  : `<button class="btn"${attrs}>${ico ? icon(ico) : ''}<span>${text}</span></button>`);
const actions = (...items) => `<nav class="actions">${items.filter(Boolean).join('')}</nav>`;
const iconBtn = (ico, label, attrs) => `<button class="btn-icon" aria-label="${esc(label)}"${attrs}>${icon(ico)}</button>`;

// servings control: a label (often the recipe), −, the number, +, and optionally ×
function stepper({ key, value, label, name, remove }) {
  const t = T[lang];
  return `<div class="stepper" role="group" aria-label="${esc(name)}"><span class="stepper-l">${label}</span><span class="stepper-c">
    ${iconBtn('minus', `${t.fewer}: ${name}`, ` data-dec="${key}"`)}<output>${value}</output>${iconBtn('plus', `${t.more}: ${name}`, ` data-inc="${key}"`)}
    ${remove ? iconBtn('x', `${t.remove}: ${name}`, ` data-rm="${key}"`) : ''}</span></div>`;
}
const bindSteppers = change => app.querySelectorAll('[data-inc],[data-dec]').forEach(b =>
  b.onclick = () => change(b.dataset.inc ?? b.dataset.dec, b.dataset.inc != null ? 1 : -1));

const tiles = xs => `<div class="tiles">${xs.map(x => `<div><div class="l">${x.label}</div><div class="v">${x.value}</div>${x.sub ? `<div class="s${x.warn ? ' w' : ''}">${x.sub}</div>` : ''}</div>`).join('')}</div>`;
const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
const pill = (ico, text, cls = '', title = '') => `<span class="pill ${cls}"${title ? ` title="${esc(title)}"` : ''}>${icon(ico)}${text}</span>`;

// recipe facts, three to a row: the same cells on the recipe list, Cook together and the recipe page
function facts(book, x, full) {
  const t = T[lang], r = x.en, N = r.nutrition || {};
  const cells = [
    pill('clock', esc(x.loc.time.replace(/\s*[(+].*$/, '')), '', x.loc.time),
    r.difficulty ? pill('chef-hat', t.difficulty[r.difficulty], DIFF_CLASS[r.difficulty]) : '',
    r.leftovers ? pill('fridge', t.nextShort[r.leftovers.rating], NEXT_DAY_CLASS[r.leftovers.rating], t.nextDay[r.leftovers.rating]) : '',
  ];
  if (full) cells.push(N.cost != null ? pill('coin', money(N.cost * book.conv)) : '', N.kcal != null ? pill('flame', `${Math.round(N.kcal)} kcal`) : '',
    N.protein != null ? pill('meat', `${Math.round(N.protein)} g prot.`, '', t.protein) : '');
  return `<div class="cells">${cells.map(c => c || '<span></span>').join('')}</div>`;
}
const card = (book, x, href) => `<a class="item" href="${esc(href)}"><h2>${esc(x.title)}</h2><p>${inline(x.loc.desc)}</p>${facts(book, x, true)}</a>`;

// one ingredient: name, then the amount (household measure first, grams after) and any note
function line({ name, main, sub, extra, check, got }) {
  const q = [main && `<b>${main}</b>`, sub].filter(Boolean).join(' · ');
  const body = `<span class="line-b"><span class="line-n">${name}</span>${q ? `<span class="line-q">${q}</span>` : ''}${extra ? `<span class="line-x">${extra}</span>` : ''}</span>`;
  return check ? `<label class="line${got ? ' got' : ''}"><input type="checkbox" data-got="${check}"${got ? ' checked' : ''}>${body}</label>` : `<div class="line">${body}</div>`;
}

const LIMIT = ['sugars', 'fat', 'sat_fat', 'sodium_mg', 'salt'];  // only these get the warning colour
function nutritionHTML(N, l, n) {
  const t = T[l], di = DI[l];
  const pct = k => Math.round(N[k] / di[k] * 100);
  const salty = l === 'es' ? ['salt', v => dec(v, l) + ' g'] : ['sodium_mg', v => Math.round(v) + ' mg'];
  const rows = [
    ['kcal', v => Math.round(v) + ' kcal', t.energy], ['protein', v => dec(v, l) + ' g'], ['carbs', v => dec(v, l) + ' g'],
    ['sugars', v => dec(v, l) + ' g'], ['fat', v => dec(v, l) + ' g'], ['sat_fat', v => dec(v, l) + ' g'],
    ['fibre', v => dec(v, l) + ' g'], salty,
  ].filter(([k]) => N[k] != null);
  let html = tiles([
    ...(N.cost != null ? [{ label: t.cost, value: money(N.cost, l), sub: t.total(money(N.cost * n, l), n) }] : []),
    ...rows.map(([k, f, label]) => ({ label: label || t[k], value: f(N[k]), sub: `${pct(k)}% ${t.di}`, warn: LIMIT.includes(k) && pct(k) >= 50 })),
  ]);
  if (N.protein != null && N.carbs != null && N.fat != null) {
    const e = [[t.protein, N.protein * 4, 'mac-p'], [t.carbs, N.carbs * 4, 'mac-c'], [t.fat, N.fat * 9, 'mac-f']];
    const s = e.reduce((a, x) => a + x[1], 0);
    html += `<div class="bar" aria-hidden="true">${e.map(x => `<div class="${x[2]}" style="width:${x[1] / s * 100}%"></div>`).join('')}</div>
      <div class="muted">${t.calFrom}:${e.map(x => `<span class="sw ${x[2]}"></span>${x[0].toLowerCase()} ${Math.round(x[1] / s * 100)}%`).join('')}</div>`;
  }
  return html;
}

function scalingHTML(md) {
  return md.split('\n').filter(l => l.trim()).map(l => (l.startsWith('- ') ? `<li>${inline(l.slice(2))}</li>` : `<p>${inline(l)}</p>`))
    .join('').replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
}

// ---- home ----
async function home() {
  const t = T[lang], book = await loadBook();
  document.title = t.home;
  app.innerHTML = `${pageHead(book, t.home)}
    ${actions(btn('#/week', 'calendar', W[lang].week), btn('#/together', 'tools-kitchen-2', t.together))}
    <div class="list">${book.recipes.map(x => card(book, x, `#/${x.slug}`)).join('')}</div>`;
  bindLang();
}

// ---- timers ----
let timers = [];
let audio;
function beep() {
  try {
    audio = audio || new AudioContext();
    [0, 0.35, 0.7].forEach(d => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.25, audio.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d + 0.3);
      o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.3);
    });
  } catch (e) { /* no audio available: the timer still shows Done */ }
}

let wake = null;
// keep the phone screen on while any timer runs; the system drops the lock when the app is hidden
async function keepAwake() {
  const on = timers.some(o => o.iv);
  try {
    if (on && !wake) { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => { wake = null; }); }
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch (e) { wake = null; /* not supported or not allowed */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

function bindTimers(t) {
  timers.forEach(o => o.stop());
  timers = [];
  app.querySelectorAll('.tmr').forEach(el => {
    const o = { total: +el.dataset.s, left: +el.dataset.s, iv: null, end: 0, step: el.dataset.n };
    el.innerHTML = `<span class="t"></span><button class="btn-icon"></button>${iconBtn('refresh', `${t.reset} ${o.step}`, '')}`;
    const [txt, play, rst] = [el.querySelector('.t'), ...el.querySelectorAll('button')];
    o.draw = () => {
      txt.textContent = o.left > 0 ? mmss(o.left) : t.done;
      play.innerHTML = icon(`player-${o.iv ? 'pause' : 'play'}`);
      play.setAttribute('aria-label', `${o.iv ? t.pause : t.start} ${o.step}`);
      el.closest('.st')?.classList.toggle('st-done', o.left <= 0);
      el.classList.toggle('run', !!o.iv);
      el.classList.toggle('done', o.left <= 0);
    };
    o.stop = () => { clearInterval(o.iv); o.iv = null; keepAwake(); };
    o.run = () => {
      o.iv = setInterval(() => {
        o.left = Math.max(0, Math.round((o.end - Date.now()) / 1000));
        if (o.left <= 0) { o.stop(); beep(); navigator.vibrate?.([300, 150, 300]); say(t.doneSay(o.step)); }
        o.draw();
      }, 250);
      keepAwake();
    };
    play.onclick = () => {
      try { audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch (e) { /* no audio */ }
      if (o.iv) o.stop();
      else {
        if (o.left <= 0) o.left = o.total;
        o.end = Date.now() + o.left * 1000;
        o.run();
      }
      o.draw();
    };
    rst.onclick = () => { o.stop(); o.left = o.total; o.draw(); };
    const c = carry?.[o.step];
    if (c) { o.left = c.left; o.end = c.end; if (c.run) o.run(); }
    o.draw();
    timers.push(o);
  });
  carry = null;
}

// ---- recipe ----
const servingsOf = {};  // servings chosen per recipe, kept across views and a language switch
// optional extras are in unless the cook switched them off for that recipe; the alternative is off
// unless switched on (both kept in the browser)
const optOn = slug => (store('cookbook-opt') || {})[slug] !== false;
const altOn = slug => (store('cookbook-alt') || {})[slug] === true;
const cookable = (slug, r) => asCooked(r, { optional: optOn(slug), alt: altOn(slug) });
// nutrition and cost per serving as cooked: the calc block is the standard recipe with its optional
// extras, so take off what is left out and add the alternative (l: the calc block's language)
function cookedNutrition(book, slug, full, l) {
  const r = cookable(slug, full);
  const off = full.ingredients.filter(i => i.variant !== 'alt' && !r.ingredients.includes(i));
  const add = r.ingredients.filter(i => i.variant === 'alt');
  if (!r.nutrition || !(off.length || add.length)) return r.nutrition;
  const m = macrosOf(add, full.servings, book.names, book.price), d = macrosOf(off, full.servings, book.names, book.price), o = { ...r.nutrition };
  const delta = k => m[k] - d[k];
  for (const k of MACROS) if (o[k] != null) o[k] = Math.max(0, o[k] + delta(k));
  if (o.salt != null) o.salt = Math.max(0, o.salt + delta('sodium_mg') * 2.5 / 1000);
  if (o.cost != null) o.cost = Math.max(0, o.cost + delta('cost') * (l === 'es' ? book.fx : 1));
  return o;
}
async function recipe(slug) {
  const book = await loadBook();
  const x = book.bySlug[slug];
  if (!x) throw new Error(`recipes/${slug}.md`);
  const full = x.loc, l = x.l, t = T[l], names = book.names;
  const opts = full.ingredients.filter(i => i.optional && i.variant !== 'alt'), on = optOn(slug), alt = altOn(slug);
  const r = cookable(slug, full), N = cookedNutrition(book, slug, full, l);
  document.documentElement.lang = l;
  document.title = r.title;
  let n = servingsOf[slug] || r.servings;
  const intro = r.stepsIntro.split(/(?<=\.)\s+/).filter(s => !/gas stove|in brackets|cocina de gas|entre paréntesis/i.test(s)).join(' ');

  const raw = [];  // step texts and tips, rescaled in place so running timers survive a servings change
  const stepHTML = r.steps.map((s, k) => `
    <div class="st"><span class="n">${k + 1}</span><div>
      <div class="stt">${esc(s.title)}${s.optional ? pill('circle-plus', t.optional, 'mw') : ''}${s.heat && s.heat !== 'none' ? pill(s.heat === 'microwave' ? 'microwave' : 'flame', t.heat[s.heat], HEAT_CLASS[s.heat]) : ''}</div>
      ${s.text ? `<p data-x="${raw.push(s.text) - 1}"></p>` : ''}
      ${s.tips.map(tip => `<div class="tip">${icon('bulb')}<span data-x="${raw.push(tip) - 1}"></span></div>`).join('')}
    </div>${s.secs ? `<div class="tmr" data-s="${s.secs}" data-n="${s.n}"></div>` : '<div></div>'}</div>`).join('');

  const ingHTML = k => r.ingredients.map(i => {
    const name = names[i.id]?.[l === 'es' ? 'display_es' : 'display_en'] || i.id.replace(/_/g, ' ');
    const g = k === 1 ? i.g : roundQty(i.g * k);
    let a = approx(i.id, g, names, l);
    // "≈ 2 carrots" next to "Carrots": the count is enough
    const unit = (names[i.id]?.[`unit_${l}`] || '').split('|').map(w => w.toLowerCase());
    if (a && unit.some(u => u && name.toLowerCase().includes(u.slice(0, -1) || u))) a = a.split(' ').slice(0, 2).join(' ');
    return line({ name: esc(name) + (i.optional ? pill('circle-plus', t.optional, 'mw') : ''), main: a || `${num(g, l)} g`, sub: [a ? `${num(g, l)} g` : '', i.note ? inline(i.note) : ''].filter(Boolean).join(' · ') });
  }).join('');

  const lo = r.leftovers;
  app.innerHTML = `${pageHead(book, r.title, ['#/', T[lang].home])}
    <p class="desc">${inline(r.desc)}</p>
    ${facts(book, x, false)}
    ${actions(btn(`#/together/${slug}`, 'tools-kitchen-2', t.together), btn(`#/list?${slug}:${n}`, 'shopping-cart', t.shop, ' id="shopl"'))}
    ${stepper({ key: 'n', value: n, label: `${icon('users')}${t.people}`, name: t.people })}
    ${full.alternative ? `<label class="opt"><input type="checkbox" id="alt"${alt ? ' checked' : ''}><span>${t.useAlt}: ${inline(full.alternative)}</span></label>` : ''}
    ${opts.length ? `<label class="opt"><input type="checkbox" id="opt"${on ? ' checked' : ''}><span>${t.withOptional}: ${opts.map(i => esc(names[i.id]?.[l === 'es' ? 'display_es' : 'display_en'] || i.id)).join(', ')}</span></label>` : ''}
    ${r.scaling ? `<details class="scale" id="scale"><summary>${t.scaling}</summary>${scalingHTML(r.scaling)}</details>` : ''}

    <h2 class="sec">${t.ingredients}</h2>
    <div class="lines" id="ing"></div>
    ${r.also ? `<p class="muted" id="also"></p>` : ''}

    <h2 class="sec">${t.steps}</h2>
    ${intro ? `<p class="intro">${inline(intro)}</p>` : ''}
    <div id="steps">${stepHTML}</div>

    ${lo ? `<h2 class="sec">${t.leftovers}</h2>${kv([[t.keeps, inline(lo.keeps || '—')], ...(lo.reheat ? [[t.reheat, inline(lo.reheat)]] : []), ...(lo.pack ? [[t.pack, inline(lo.pack)]] : [])])}` : ''}
    ${r.nutrition ? `<h2 class="sec">${t.nutrition}</h2><div id="nut"></div>` : ''}
    ${r.variations.length ? `<h2 class="sec">${t.variations}</h2><ul class="nt">${r.variations.map(v => `<li>${inline(v)}</li>`).join('')}</ul>` : ''}`;

  const render = () => {
    const k = n / r.servings;
    servingsOf[slug] = n;
    app.querySelector('.stepper output').textContent = n;
    app.querySelector('#shopl').href = `#/list?${slug}:${n}`;
    app.querySelector('#ing').innerHTML = ingHTML(k);
    const also = app.querySelector('#also');
    if (also) also.innerHTML = inline(annotate(scaleText(r.also, k), r, names, l));
    if (N) app.querySelector('#nut').innerHTML = nutritionHTML(N, l, n);
    app.querySelectorAll('[data-x]').forEach(e => { e.innerHTML = inline(annotate(scaleText(raw[+e.dataset.x], k), r, names, l)); });
    const sc = app.querySelector('#scale');
    if (sc && n !== r.servings) sc.open = true;
  };
  bindTimers(t);
  for (const [id, key] of [['#opt', 'cookbook-opt'], ['#alt', 'cookbook-alt']]) {
    const box = app.querySelector(id);
    if (box) box.onchange = () => {
      store(key, { ...(store(key) || {}), [slug]: box.checked });
      carry = Object.fromEntries(timers.map(o => [o.step, { left: o.left, end: o.end, run: !!o.iv }]));
      stayY = scrollY;
      route();
    };
  }
  bindSteppers((_, d) => { const m = clampServings(n + d); if (m !== n) { n = m; render(); say(`${n} ${t.servings}`); } });
  render();
  bindLang();
}

// ---- Cook together: pick recipes for one cooking session (docs/proposals/batch-cooking.md) ----
const tg = { serv: {}, perMeal: 2 };
const minutes = time => (time.match(/(\d+)\s*(h|min)/g) || []).reduce((a, m) => a + parseInt(m, 10) * (/h/.test(m) ? 60 : 1), 0);
const listHref = (items, from) => `#/list?${items.map(s => `${s.slug}:${s.servings}`).join(',')}${from ? `&from=${from}` : ''}`;

async function together(slugs) {
  const t = T[lang], book = await loadBook();
  const { bySlug, name } = book;
  document.title = t.together;
  slugs = [...new Set(slugs)].filter(s => bySlug[s]);
  const go = list => { location.hash = '#/together' + (list.length ? '/' + list.join(',') : ''); };
  const title = slug => `<a href="#/${slug}">${esc(bySlug[slug].title)}</a>`;
  const head = pageHead(book, t.together, ['#/', t.home]);

  if (!slugs.length) {
    app.innerHTML = `${head}<h2 class="sec">${t.pickFirst}</h2><div class="list">${book.recipes.map(x => card(book, x, `#/together/${x.slug}`)).join('')}</div>`;
    bindLang();
    return;
  }

  const sel = slugs.map(s => ({ slug: s, recipe: cookable(s, bySlug[s].loc), servings: tg.serv[s] || bySlug[s].loc.servings }));
  const grams = aggregate(sel);
  const cands = book.recipes.filter(c => !slugs.includes(c.slug)).map(c => ({ slug: c.slug, recipe: c.loc }));
  const ranked = rank(sel, cands);
  const st = stove(sel.map(s => s.recipe));

  // what a candidate opens and leaves half full
  const opens = c => {
    const r = bySlug[c.slug].loc;
    const after = aggregate([...sel, { recipe: r, servings: r.servings }]);
    return Object.keys(after).filter(id => isPerishable(id) && packs(id, after[id]).packs > packs(id, grams[id] || 0).packs && packs(id, after[id]).leftover_g >= 1)
      .map(id => t.opens(name(id), Math.round(packs(id, after[id]).leftover_g)));
  };
  const candHTML = c => {
    const notes = [];
    if (c.shared.length) notes.push(`${t.shares}: ${c.shared.map(name).join(', ')}`);
    if (c.gain > 0) notes.push(t.usesUp);
    notes.push(...opens(c));
    if (c.stove.clash) notes.push(c.stove.over.length ? c.stove.over.map(t.busy).join(' · ') : t.burners(c.stove.burners, KITCHEN.burners));
    else if (c.stove.unknown) notes.push(t.noEquip);
    return `<div class="row">${iconBtn('plus', `${t.add}: ${bySlug[c.slug].title}`, ` data-add="${c.slug}"`)}
      <div><div class="stt">${title(c.slug)}</div><div class="muted">${notes.map(esc).join(' · ')}</div></div></div>`;
  };
  const shared = ranked.filter(c => c.shared.length), rest = ranked.filter(c => !c.shared.length);

  const stoveTxt = Object.entries(st.counts).map(([v, n]) => t.vessel(v, n)).concat(t.burners(st.burners, KITCHEN.burners)).join(' · ')
    + (st.clash ? ` · <span class="pill hi">${st.over.map(t.busy).join(' · ') || t.burners(st.burners, KITCHEN.burners)}</span>` : '');

  const leftIds = Object.keys(grams).filter(id => isPerishable(id) && packs(id, grams[id]).leftover_g > 0.5);
  const leftHTML = leftIds.length ? leftIds.map(id => {
    const p = packs(id, grams[id]);
    const b = bump(sel, id);
    const also = cands.filter(c => c.recipe.ingredients.some(i => i.id === id));
    return `<div class="row-plain"><div><strong>${esc(name(id))}</strong>: ${t.left(Math.round(p.leftover_g), book.names[id].pack_g, p.fridge_days)}</div>
      ${b ? `<div class="row-act"><span>→ ${esc(t.bump(bySlug[b.slug].title, b.servings, Math.round(b.leftover_g)))}</span>${btn('', '', t.apply, ` data-bump="${b.slug}:${b.servings}"`)}</div>` : ''}
      ${also.length ? `<div class="muted">${t.alsoIn}: ${also.map(c => title(c.slug)).join(', ')}</div>` : ''}
      ${p.fridge_days <= 2 ? `<div class="muted">${t.freeze(p.fridge_days)}</div>` : ''}</div>`;
  }).join('') : `<p class="muted">${t.allUsed}</p>`;

  // order: shared prep, then longest recipe first; a recipe that doesn't fit on the stove waits
  const CUT = /slice|dice|strip|chop|minc|grate|floret|cut|corta|pica|ralla|tiras|dados|láminas|juliana|ramillete/i;  // notes that mean knife work
  const prep = Object.keys(grams).map(id => [id, sel.filter(s => s.recipe.ingredients.some(i => i.id === id && CUT.test(i.note)))]).filter(([, u]) => u.length > 1)
    .map(([id, u]) => `<li><strong>${esc(name(id))}</strong> ${num(roundQty(grams[id]))} g: ${u.map(s => `${num(roundQty(s.recipe.ingredients.filter(i => i.id === id).reduce((a, i) => a + i.g, 0) * s.servings / s.recipe.servings))} g ${esc(bySlug[s.slug].title)}`).join(', ')}</li>`).join('');
  const byTime = [...sel].sort((a, b) => minutes(b.recipe.time) - minutes(a.recipe.time));
  const onStove = [];
  const cookList = byTime.map(s => {
    const fits = !stove([...onStove, s.recipe]).clash;
    if (fits) onStove.push(s.recipe);
    return `<li>${title(s.slug)} <span class="muted">${esc(s.recipe.time)}${fits ? '' : ' · ' + t.whenFree}</span></li>`;
  }).join('');

  // meals: eat-fresh recipes first, then shortest keep time
  const queue = [...sel].sort((a, b) => (a.recipe.leftovers?.rating === 'poor' ? 0 : 1) - (b.recipe.leftovers?.rating === 'poor' ? 0 : 1) || keepsDays(a.recipe) - keepsDays(b.recipe))
    .flatMap(s => Array(s.servings).fill(s));
  const meals = [];
  for (let i = 0; i < queue.length; i += tg.perMeal) meals.push(queue.slice(i, i + tg.perMeal));
  const mealRows = meals.map((m, i) => {
    const counts = [...new Set(m)].map(s => `${esc(bySlug[s.slug].title)} × ${m.filter(x => x === s).length}`).join(', ');
    const late = [...new Set(m)].filter(s => Math.floor(i / 2) > keepsDays(s.recipe));
    return [t.meal(i), counts + late.map(s => ` <span class="pill hi">${esc(t.tooLate(keepsDays(s.recipe)))}</span>`).join('')];
  });

  app.innerHTML = `${head}
    ${actions(btn(listHref(sel, 'together'), 'shopping-cart', t.shop))}
    <h2 class="sec">${t.cooking}</h2>
    ${sel.map(s => stepper({ key: s.slug, value: s.servings, label: title(s.slug), name: bySlug[s.slug].title, remove: true })).join('')}
    <p class="muted">${icon('flame')} ${t.stove}: ${stoveTxt}</p>

    ${shared.length ? `<h2 class="sec">${t.goesWith}</h2>${shared.map(candHTML).join('')}` : ''}
    ${rest.length ? `<h2 class="sec">${t.noShared}</h2>${rest.map(candHTML).join('')}` : ''}

    <h2 class="sec">${t.leftRaw}</h2>${leftHTML}

    <h2 class="sec">${t.order}</h2>
    ${prep ? `<p class="stt">${t.prep}</p><ul class="nt">${prep}</ul>` : ''}
    <p class="stt">${t.cookLongest}</p><ol class="nt">${cookList}</ol>

    <h2 class="sec">${t.meals}</h2>
    ${stepper({ key: 'meal', value: tg.perMeal, label: t.perMeal, name: t.perMeal })}
    ${kv(mealRows)}`;

  const rerender = () => { stayY = scrollY; route(); };
  app.querySelectorAll('[data-add]').forEach(b => b.onclick = () => go([...slugs, b.dataset.add]));
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => go(slugs.filter(s => s !== b.dataset.rm)));
  bindSteppers((key, d) => {
    if (key === 'meal') { tg.perMeal = Math.min(6, Math.max(1, tg.perMeal + d)); say(`${tg.perMeal} ${t.servings}`); }
    else { tg.serv[key] = clampServings((tg.serv[key] || bySlug[key].loc.servings) + d); say(`${tg.serv[key]} ${t.servings}`); }
    rerender();
  });
  app.querySelectorAll('[data-bump]').forEach(b => b.onclick = () => { const [s, n] = b.dataset.bump.split(':'); tg.serv[s] = +n; rerender(); });
  bindLang();
}

// ---- Week: a week of lunches and dinners, its nutrition and its shopping list (docs/proposals/weekly-planner.md) ----
async function week(query, listView) {
  const t = T[lang], w = W[lang], l = lang;
  if (!query && store('cookbook-week')) { location.replace('#/week' + (listView ? '/list' : '') + '?' + store('cookbook-week')); return; }
  const book = await loadBook();
  const { recipes, bySlug, names, name } = book;
  const R = Object.fromEntries(recipes.map(x => [x.slug, cookable(x.slug, x.en)]));
  const title = slug => esc(bySlug[slug]?.title || slug);
  const plan = parsePlan(query);
  for (const d of Object.keys(plan.cooks)) { plan.cooks[d] = plan.cooks[d].filter(c => R[c.slug]); if (!plan.cooks[d].length) delete plan.cooks[d]; }
  ['cookbook-profile', 'cookbook-home', 'cookbook-trolley'].forEach(k => localStorage.removeItem(k));  // retired settings
  store('cookbook-week', formatPlan(plan));
  const go = p => { stayY = scrollY; location.hash = '#/week?' + formatPlan(p); };
  const { cooks, days } = layout(plan, R, names);
  const allItems = cooks.flatMap(c => c.items);

  if (listView) return shopList(allItems, { back: [`#/week?${formatPlan(plan)}`, w.week], freezeIds: new Set(cooks.flatMap(c => c.freeze)), fixed: true });

  document.title = w.week;
  // nutrition: one blended serving per planned day (lunch and dinner from the cook that covers it)
  const mixOf = new Map(cooks.map(c => [c, blend(c.items, names)]));
  const planned = days.slice(1).filter(d => d.meals.length).map(d => mixOf.get(d.meals[0]));
  const s = summary(planned);
  const per = Object.fromEntries(recipes.map(x => [x.slug, perServing(x.en, names)]));
  const inPlan = new Set(allItems.map(x => x.slug));
  const freeDay = [1, 2, 3, 4, 5, 6, 7].find(d => !days[d].meals.length && !plan.cooks[d]?.length);
  const help = freeDay ? suggest(planned, recipes.filter(x => !inPlan.has(x.slug)).map(x => ({ slug: x.slug, mix: per[x.slug] }))).filter(x => x.gain > 0 && x.why.length).slice(0, 3) : [];
  const missing = ['fish', 'legume'].filter(k => s.warn.includes(k) && !recipes.some(x => per[x.slug][k] > 0));

  // value and target share one unit, written once: "954 / 1351 kcal"
  const bar = (label, v, target, fmt, unit, over) => {
    const pct = target ? v / target : 0;
    const bad = over ? pct > 1 : pct < 0.9;
    return `<div class="wk-bar"><span>${label}</span><span class="wk-track"><span class="${bad ? 'me' : 'lo'}" style="width:${Math.min(100, pct * 100)}%"></span></span><span class="wk-v">${fmt(v)} / ${fmt(target)}${unit ? ' ' + unit : ''}</span></div>`;
  };
  const sv = v => dec(v, l), whole = v => String(Math.round(v));
  const nutHTML = s.days ? `
    <p class="muted">${w.planned(s.days * 2, 14)} · ${w.perDay}</p>
    ${bar(w.veg, s.daily.veg, s.target.veg, sv)}${bar(w.protein, s.daily.protein, s.target.protein, sv)}${bar(w.grain, s.daily.grain, s.target.grain, sv)}
    ${bar(w.fibre, s.daily.fibre, s.target.fibre, whole, 'g')}
    ${l === 'es' ? bar(w.sodium, s.daily.sodium_mg * 2.5 / 1000, s.target.sodium_mg * 2.5 / 1000, sv, 'g', true) : bar(w.sodium, s.daily.sodium_mg, s.target.sodium_mg, whole, 'mg', true)}
    ${bar(w.energy, s.daily.kcal, s.target.kcal, whole, 'kcal', true)}
    <h2 class="sec">${w.perWeek}</h2>
    ${tiles([
      { label: w.redMeat, value: `${Math.round(s.week.red_meat_g)} g`, sub: `≤ ${WEEK.red_meat_g} g`, warn: s.week.red_meat_g > WEEK.red_meat_g },
      { label: w.fish, value: `${dec(s.week.fish, l)} ${w.serves}`, sub: `≥ ${WEEK.fish}`, warn: s.week.fish < WEEK.fish },
      { label: w.legumeMeals, value: s.week.legume_meals, sub: `≥ ${WEEK.legume_meals}`, warn: s.week.legume_meals < WEEK.legume_meals },
      { label: w.processed, value: `${Math.round(s.week.processed_g)} g`, sub: w.occasional, warn: s.week.processed_g > 0 },
    ])}
    <p class="muted">${w.mealsOf}: ${PROTEIN.map(k => `${w.kinds[k]} ${s.week.meals[k]}`).join(' · ')}</p>
    ${s.warn.length ? `<ul class="nt">${s.warn.map(k => `<li>${w.warn[k]}</li>`).join('')}</ul>` : ''}
    ${missing.map(k => `<p class="muted">${w.noneInBook(w.kinds[k])}</p>`).join('')}` : `<p class="muted">${w.planned(0, 14)}</p>`;

  // raw stock left from earlier cooks, still inside its fridge time, so the add list favours using it
  const stockBefore = new Map();
  let stock = {};
  for (const c of cooks) {
    stock = Object.fromEntries(Object.entries(stock).filter(([id]) => !names[id]?.fridge_days || c.day - 1 < +names[id].fridge_days));
    stockBefore.set(c, stock);
    const g = aggregate(c.items);
    stock = { ...stock };
    for (const id of Object.keys(g)) if (isPerishable(id)) stock[id] = packs(id, g[id], stock[id] || 0).leftover_g;
  }
  const options = (exclude, ranked) => ranked.filter(x => !exclude.includes(x.slug))
    .map(x => `<option value="${x.slug}">${title(x.slug)}${x.gain > 0 && x.label ? ` · ${x.label}` : ''}</option>`).join('');
  const byNutrition = suggest(planned, recipes.map(x => ({ slug: x.slug, mix: per[x.slug] }))).map(x => ({ ...x, label: x.why.map(k => w.why[k]).join(', ') }));
  const dayHTML = d => {
    const c = cooks.find(x => x.day === d), dd = days[d];
    const earlier = dd.meals.filter(m => m !== c);
    const rows = [];
    if (earlier.length) rows.push([w.lunchDinner, earlier.map(m => '↩ ' + m.items.map(x => title(x.slug)).join(' + ')).join(' / ')]);
    // a recipe that is best fresh never fills a lunch box
    const boxes = dd.box.filter(m => !m.freshOnly);
    if (boxes.length) rows.push([w.box, boxes.map(m => '↩ ' + m.items.filter(x => !m.fresh.includes(x.slug)).map(x => title(x.slug)).join(' + ')).join(' / ')]);
    let edit;
    if (c) {
      const ranked = rank(c.items, recipes.map(x => ({ slug: x.slug, recipe: x.en })), stockBefore.get(c)).map(x => ({ ...x, label: w.usesOpen }));
      const notes = c.span > 1 ? [w.covers(c.span)] : [];
      if (c.extra) notes.push(w.extra(c.extra));
      const warns = [...c.tooLong.map(x => w.tooLong(title(x), keepsDays(R[x]))),
        ...(c.freshOnly ? c.fresh.map(x => w.freshOnly(title(x))) : c.fresh.map(x => w.freshNote(title(x)))),
        ...(c.freeze.length ? [w.freeze(c.freeze.map(id => esc(name(id))).join(', '))] : [])];
      edit = `${c.items.map(x => stepper({ key: `${d}:${x.slug}`, value: x.servings, label: `<a href="#/${x.slug}">${title(x.slug)}</a>`, name: bySlug[x.slug].title, remove: true })).join('')}
        <p class="muted">${notes.map(x => x + ' · ').join('')}<a href="#/together/${c.items.map(x => x.slug).join(',')}">${w.openTogether}</a></p>
        ${warns.map(x => `<p class="warn">${x}</p>`).join('')}
        <select data-add="${d}" aria-label="${w.addRecipe} ${w.day(d)}"><option value="">${w.addRecipe}</option>${options(c.items.map(x => x.slug), ranked)}</select>`;
    } else {
      edit = `<select data-add="${d}" aria-label="${w.cookHere} ${w.day(d)}"><option value="">${w.cookHere}</option>${options([], byNutrition)}</select>`;
    }
    return `<div class="item wk-day"><h2>${w.day(d)}${dd.meals.length > 1 ? ` <span class="pill me">${w.overlap}</span>` : ''}</h2>
      ${rows.length ? kv(rows) : ''}${edit}</div>`;
  };
  const saved = store('cookbook-menus') || {};
  app.innerHTML = `${pageHead(book, w.week, ['#/', t.home])}<p class="desc wk-intro">${w.intro}</p>
    ${actions(btn(`#/week/list?${formatPlan(plan)}`, 'shopping-cart', w.list), btn('', 'device-floppy', w.save, ' id="save"'), btn('', 'trash', w.clear, ' id="clear"'))}
    ${Object.keys(saved).length ? `<p class="muted">${w.saved}: ${Object.entries(saved).map(([k, v]) => `<a href="#/week?${esc(formatPlan(parsePlan(v)))}">${esc(k)}</a>`).join(' · ')}</p>` : ''}
    <div class="list">${[1, 2, 3, 4, 5, 6, 7].map(dayHTML).join('')}</div>
    <h2 class="sec">${w.nutrition}</h2>${nutHTML}
    ${help.length ? `<h2 class="sec">${w.help}</h2>${help.map(x => `<div class="row">${iconBtn('plus', `${w.addTo(freeDay)}: ${bySlug[x.slug].title}`, ` data-help="${x.slug}"`)}
      <div><div class="stt"><a href="#/${x.slug}">${title(x.slug)}</a></div><div class="muted">${x.why.map(k => w.why[k]).join(' · ')} · ${w.addTo(freeDay)}</div></div></div>`).join('')}` : ''}`;

  const edit = fn => { fn(); go(plan); };
  const item = v => { const [d, slug] = v.split(':'); return [plan.cooks[d], plan.cooks[d].find(x => x.slug === slug), d]; };
  app.querySelectorAll('select[data-add]').forEach(sel => {
    const add = () => sel.value && edit(() => { (plan.cooks[sel.dataset.add] ||= []).push({ slug: sel.value, servings: null }); });
    let browsing = false;  // arrow keys browse the options; Enter or leaving the list adds
    sel.onkeydown = e => { if (/^Arrow/.test(e.key)) browsing = true; else if (e.key === 'Enter') { browsing = false; add(); } };
    sel.onchange = () => { if (!browsing) add(); };
    sel.onblur = () => { if (browsing) { browsing = false; add(); } };
  });
  app.querySelectorAll('[data-help]').forEach(b => b.onclick = () => edit(() => { plan.cooks[freeDay] = [{ slug: b.dataset.help, servings: null }]; }));
  bindSteppers((key, d) => edit(() => { const [, x] = item(key); x.servings = clampServings((x.servings || R[x.slug].servings) + d); say(`${x.servings} ${t.servings}`); }));
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => edit(() => { const [list, x, d] = item(b.dataset.rm); list.splice(list.indexOf(x), 1); if (!list.length) delete plan.cooks[d]; }));
  app.querySelector('#clear').onclick = () => edit(() => { plan.cooks = {}; });
  app.querySelector('#save').onclick = () => {
    const n = prompt(w.saveName);
    if (n) { saved[n] = formatPlan(plan); store('cookbook-menus', saved); stayY = scrollY; route(); }
  };
  bindLang();
}

// ---- Shopping list for any set of recipes: one recipe, a Cook together selection or the week ----
// back: [href, text]; fixed: the servings are edited elsewhere (the week board)
async function shopList(items, { back, freezeIds = new Set(), fixed = false, from = '' }) {
  const t = T[lang], w = W[lang];
  const book = await loadBook();
  const { recipes, bySlug, names, name, price, bought, conv } = book;
  document.title = w.list;
  const sel = items.filter(x => bySlug[x.slug]).map(x => ({ slug: x.slug, servings: x.servings, recipe: cookable(x.slug, bySlug[x.slug].en) }));
  back ||= from === 'together' || sel.length > 1 ? [`#/together/${sel.map(x => x.slug).join(',')}`, t.together]
    : sel.length ? [`#/${sel[0].slug}`, bySlug[sel[0].slug].title] : ['#/', t.home];
  const grams = aggregate(sel);
  const now = Date.now();
  const have = Object.fromEntries(Object.entries(store('cookbook-have') || {}).filter(([, v]) => Array.isArray(v) && now - v[1] < HAVE_MS));
  const inList = new Set(sel.map(x => x.slug));
  const units = (id, g) => (names[id]?.[`unit_${lang}`] ? approx(id, g, names, lang) : null);  // counts only: '≈ 3 onions'
  const lines = Object.keys(grams).map(id => {
    const g = grams[id], row = names[id] || {};
    // pack size: pack_g, else the size last bought (pantry and sauces); fresh produce is bought by weight
    const size = +row.pack_g || (row.aisle !== 'produce' && bought[id]) || 0;
    const n = size ? Math.max(0, Math.ceil(g / size - 1e-9)) : 0;
    const left = n ? n * size - g : 0;
    // staples (no fridge time, at most half a pack used) start ticked: usually already at home
    const got = have[id]?.[0] ?? (!row.fridge_days && size > 0 && g <= size / 2);
    const main = n ? t.packOf(n, size) : `${num(roundQty(g))} g`;
    const sub = units(id, n ? n * size : g);
    const also = left > 0.5 ? recipes.filter(x => !inList.has(x.slug) && x.en.ingredients.some(i => i.id === id)) : [];
    const lu = units(id, left);
    const extra = got ? '' : [left > 0.5 ? w.left(lu ? `${Math.round(left)} g, ${lu}` : Math.round(left)) : '', freezeIds.has(id) ? w.freezeArrive : '',
      also.length ? `${w.alsoIn} ${also.map(x => `<a href="#/${x.slug}">${esc(x.title)}</a>`).join(', ')}` : ''].filter(Boolean).join(' · ');
    return { id, main, sub, extra, got, cost: (n ? n * size : g) * (price[id] || 0) * conv, aisle: row.aisle || '' };
  });
  const lineHTML = x => line({ name: esc(name(x.id)), main: x.main, sub: x.sub, extra: x.extra, check: x.id, got: x.got });
  const byName = xs => xs.sort((a, b) => name(a.id).localeCompare(name(b.id)));
  const buy = lines.filter(x => !x.got), got = byName(lines.filter(x => x.got));
  const groups = AISLES.map(a => [a, byName(buy.filter(x => x.aisle === a))]).filter(([, xs]) => xs.length);
  const cooked = sel.reduce((a, x) => a + (cookedNutrition(book, x.slug, bySlug[x.slug].en, 'en')?.cost || 0) * x.servings, 0) * conv;
  const servings = sel.reduce((a, x) => a + x.servings, 0);
  // plain text for a chat app: *bold* headings, one dash per item, only what is still to buy
  const text = () => [`*${w.list}*`, `_${sel.map(x => `${bySlug[x.slug].title} (${x.servings})`).join(' · ')}_`,
    ...groups.flatMap(([a, xs]) => ['', `*${w.aisle[a]}*`, ...xs.map(x => `- ${name(x.id)}: ${x.main}${x.sub ? ` (${x.sub})` : ''}`)])].join('\n');

  app.innerHTML = `${pageHead(book, w.list, back)}
    ${sel.length ? `
    ${fixed ? '' : sel.map(x => stepper({ key: x.slug, value: x.servings, label: sel.length > 1 ? `<a href="#/${x.slug}">${esc(bySlug[x.slug].title)}</a>` : `${icon('users')}${t.people}`, name: sel.length > 1 ? bySlug[x.slug].title : t.people })).join('')}
    ${tiles([{ label: w.costTill, value: money(buy.reduce((a, x) => a + x.cost, 0)) }, { label: w.costCooked, value: money(cooked), sub: `${money(cooked / servings)} ${w.perMeal}` }])}
    ${buy.length ? actions(btn('', 'copy', w.copy, ' id="copy"')) : ''}
    ${groups.map(([a, xs]) => `<h2 class="sec">${w.aisle[a]}</h2><div class="lines">${xs.map(lineHTML).join('')}</div>`).join('')}
    ${got.length ? `<h2 class="sec">${w.atHome}</h2><div class="lines">${got.map(lineHTML).join('')}</div>
      <p><button class="btn-link" id="untick">${w.clearTicks}</button></p>` : ''}` : `<p class="muted">${w.emptyList}</p>`}`;

  app.querySelectorAll('[data-got]').forEach(b => b.onchange = () => {
    const all = store('cookbook-have') || {};
    all[b.dataset.got] = [b.checked, Date.now()];
    store('cookbook-have', all);
    stayY = scrollY;
    route();
  });
  bindSteppers((slug, d) => {
    const x = sel.find(y => y.slug === slug);
    x.servings = clampServings(x.servings + d);
    if (from === 'together' || sel.length > 1) tg.serv[slug] = x.servings; else servingsOf[slug] = x.servings;
    say(`${x.servings} ${t.servings}`);
    stayY = scrollY;
    location.replace(listHref(sel, from));
  });
  const cp = app.querySelector('#copy');
  if (cp) cp.onclick = async () => {
    try { await navigator.clipboard.writeText(text()); cp.querySelector('span').textContent = w.copied; say(w.copied); }
    catch { say(w.copyFailed); }
    setTimeout(() => { cp.querySelector('span').textContent = w.copy; }, 2000);
  };
  const un = app.querySelector('#untick');
  if (un) un.onclick = () => { store('cookbook-have', {}); stayY = scrollY; route(); };
  bindLang();
}

// ---- router ----
// the control that had focus, as an attribute selector, so a re-render can give focus back to its twin
function focusKey() {
  const a = document.activeElement;
  if (!a || a === document.body || !app.contains(a)) return null;
  const k = [...a.attributes].find(x => x.name === 'id' || x.name.startsWith('data-'));
  return k && `${a.tagName.toLowerCase()}[${k.name}="${CSS.escape(k.value)}"]`;
}

let lastView = null;
async function route() {
  const keep = focusKey();
  timers.forEach(o => o.stop());  // leaving a recipe stops its timers (a language switch hands them over)
  document.documentElement.lang = lang;
  if (location.protocol === 'file:') {
    app.innerHTML = `<p>${T[lang].fileProto}</p>`;
    return;
  }
  try {
    const path = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const view = path.replace(/[?:].*$/, '');
    const wk = /^week(\/list)?(?:\?(.*))?$/.exec(path);
    const sl = /^list\?([^&]*)(?:&from=(\w+))?$/.exec(path);
    if (wk) await week(wk[2] || '', !!wk[1]);
    else if (sl) {
      const items = sl[1].split(',').map(x => x.split(':')).filter(([s]) => SLUG.test(s)).map(([s, n]) => ({ slug: s, servings: clampServings(n) }));
      await shopList(items, { from: sl[2] === 'together' ? 'together' : '' });
    }
    else if (path === 'together' || path.startsWith('together/')) await together(path.slice(9).split(',').filter(s => SLUG.test(s)));
    else if (path) await recipe(path); else await home();
    window.scrollTo(0, stayY ?? 0);
    stayY = null;
    if (keep) app.querySelector(keep)?.focus({ preventScroll: true });
    else if (view !== lastView && lastView !== null) app.querySelector('h1')?.focus({ preventScroll: true });  // a new page: start reading at its title
    lastView = view;
  } catch (e) {
    app.innerHTML = `<p>${T[lang].missing}: <code>${esc(e.message)}</code></p><p><a href="#/">${T[lang].home}</a></p>`;
  }
}

window.addEventListener('hashchange', route);
// installable and usable offline (site/sw.js)
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
route();
