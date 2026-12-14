import { parseRecipe, scaleText, parseCSV, parseIndex, inline } from './parse.js';
import { useIngredients, aggregate, packs, keepsDays, isPerishable, stove, rank, bump, KITCHEN } from './packs.js';
import { perServing, blend, summary, suggest, PROTEIN, WEEK } from './nutrition.js';
import { parsePlan, formatPlan, layout } from './week.js';
import { approx, annotate } from './units.js';

const ROOT = '../';  // the page lives in site/, recipes and data are siblings
const app = document.getElementById('app');

const T = {
  en: {
    home: 'Cookbook',
    back: 'All recipes', people: 'Servings', fewer: 'One serving fewer', more: 'One serving more',
    ingredients: 'Ingredients', nutrition: 'Nutrition and cost per serving', steps: 'Steps',
    variations: 'Variations and substitutions', scaling: 'Cooking more or fewer servings',
    perServing: 'per serving', servings: 'servings',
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
    together: 'Cook together',
    pickFirst: 'Start with a recipe', cooking: 'Cooking', goesWith: 'Goes with', noShared: 'No shared perishables',
    shares: 'shares', usesUp: 'uses up open packs', opens: (x, g) => `${x}: opens a pack, ${g} g left`,
    add: 'Add', remove: 'Remove', stove: 'Stove',
    vessel: (v, n) => `${n} ${v}${n > 1 ? 's' : ''}`, burners: (n, m) => `${n} of ${m} burners`,
    busy: v => `${v} busy: cook it after`, noEquip: 'pans not listed',
    leftRaw: 'Left raw', left: (g, p, d) => `${g} g of ${p} g left · keeps ${d} days raw`,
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
    back: 'Todas las recetas', people: 'Raciones', fewer: 'Una ración menos', more: 'Una ración más',
    ingredients: 'Ingredientes', nutrition: 'Nutrición y coste por ración', steps: 'Pasos',
    variations: 'Variantes y sustituciones', scaling: 'Si cocinas más o menos raciones',
    perServing: 'por ración', servings: 'raciones',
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
    together: 'Cocinar a la vez',
    pickFirst: 'Empieza por una receta', cooking: 'Vas a cocinar', goesWith: 'Combina con', noShared: 'Sin perecederos en común',
    shares: 'comparte', usesUp: 'aprovecha paquetes abiertos', opens: (x, g) => `${x}: abre un paquete, sobran ${g} g`,
    add: 'Añadir', remove: 'Quitar', stove: 'Fuegos',
    vessel: (v, n) => `${n} ${{ 'frying pan': n > 1 ? 'sartenes' : 'sartén', pot: n > 1 ? 'ollas' : 'olla', oven: n > 1 ? 'hornos' : 'horno' }[v] || v}`,
    burners: (n, m) => `${n} de ${m} fuegos`,
    busy: v => `${{ 'frying pan': 'sartén', pot: 'olla', oven: 'horno' }[v] || v} ${v === 'oven' ? 'ocupado' : 'ocupada'}: después`, noEquip: 'recipientes sin indicar',
    leftRaw: 'Sobra crudo', left: (g, p, d) => `sobran ${g} g de ${p} g · aguanta ${d} días crudo`,
    bump: (x, n, g) => `${x} a ${n} raciones: sobran ${g} g`, apply: 'Aplicar', alsoIn: 'También en',
    freeze: d => `Congélalo crudo hoy si no lo vas a cocinar en ${d} días.`, allUsed: 'Se aprovechan todos los paquetes perecederos.',
    shop: 'Lista de la compra', packOf: (n, g) => `${n} × paquete de ${g} g`,
    order: 'Orden', prep: 'Primero, preparar lo compartido', cookLongest: 'Después, cocinar de la más larga a la más corta',
    whenFree: 'cuando quede libre su sartén u olla', meals: 'Comidas', perMeal: 'Raciones por comida',
    meal: i => `${['Hoy', 'Mañana'][Math.floor(i / 2)] || `Día ${Math.floor(i / 2) + 1}`}, ${i % 2 ? 'cena' : 'comida'}`,
    tooLate: d => `pasa su límite de ${d} días en nevera: cómela antes o congélala`,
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
const diffPill = (d, l) => (d ? `<span class="pill ${DIFF_CLASS[d]}"><i class="ti ti-chef-hat" aria-hidden="true"></i>${T[l].difficulty[d]}</span>` : '');
const nextDayPill = (lo, l) => (lo ? `<span class="pill ${NEXT_DAY_CLASS[lo.rating]}"><i class="ti ti-fridge" aria-hidden="true"></i>${T[l].nextDay[lo.rating]}</span>` : '');
const HEAT_CLASS = { high: 'hi', medium: 'me', 'medium-low': 'lo', low: 'lo', microwave: 'mw', none: '' };

let lang = localStorage.getItem('cookbook-lang') === 'es' ? 'es' : 'en';
const cache = new Map();

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (v, l) => new Intl.NumberFormat(LOCALE[l], { style: 'currency', currency: CURRENCY[l] }).format(v);
const dec = (v, l, d = 1) => v.toLocaleString(LOCALE[l], { minimumFractionDigits: d, maximumFractionDigits: d });
const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const roundQty = v => (v >= 20 ? Math.round(v / 5) * 5 : Math.max(1, Math.round(v)));

async function get(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(ROOT + path, { cache: 'no-cache' }).then(r => {  // revalidate: edited recipes show on reload
      if (!r.ok) throw new Error(`${r.status} ${path}`);
      return r.text();
    }).catch(e => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}

const loadIndex = async () => parseIndex(await get('recipes/README.md'));
const loadNames = async () => Object.fromEntries(parseCSV(await get('data/ingredients.csv')).map(r => [r.id, r]));
// Spanish file when Spanish is chosen and it exists; English otherwise
const pick = entry => (lang === 'es' && entry.es ? 'es' : 'en');
const pathOf = (slug, l) => (l === 'es' ? `recipes/es/${slug}.md` : `recipes/${slug}.md`);

function langSwitch(available) {
  if (!available) return '';
  return `<div class="lang" role="group" aria-label="${T[lang].lang}">` +
    ['en', 'es'].map(l => `<button data-lang="${l}" aria-pressed="${lang === l}">${l.toUpperCase()}</button>`).join('') + '</div>';
}

function bindLang() {
  app.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
    lang = b.dataset.lang;
    localStorage.setItem('cookbook-lang', lang);
    route();
  });
}

async function home() {
  const t = T[lang];
  document.documentElement.lang = lang;
  document.title = t.home;
  const index = await loadIndex();
  const recipes = await Promise.all(index.map(async e => {
    const l = pick(e);
    return { slug: e.slug, l, r: parseRecipe(await get(pathOf(e.slug, l))) };
  }));
  app.innerHTML = `<div class="top"><h1 class="brand"><img src="icons/icon.svg" width="32" height="32" alt="">${t.home}</h1>${langSwitch(index.some(e => e.es))}</div>
    <nav class="home-nav"><a href="#/week"><i class="ti ti-calendar" aria-hidden="true"></i>${W[lang].week}</a><a href="#/together"><i class="ti ti-tools-kitchen-2" aria-hidden="true"></i>${t.together}</a></nav>
    <div class="list">${recipes.map(({ slug, l, r }) => `
      <a class="item" href="#/${slug}">
        <h2>${esc(r.title)}</h2>
        <p>${inline(r.desc)}</p>
        <div class="cells">
          <span class="pill"><i class="ti ti-clock" aria-hidden="true"></i>${esc(r.time.replace(/\s*[(+].*$/, ''))}</span>
          ${r.difficulty ? `<span class="pill ${DIFF_CLASS[r.difficulty]}"><i class="ti ti-chef-hat" aria-hidden="true"></i>${T[l].difficulty[r.difficulty]}</span>` : '<span></span>'}
          ${r.leftovers ? `<span class="pill ${NEXT_DAY_CLASS[r.leftovers.rating]}" title="${T[l].nextDay[r.leftovers.rating]}"><i class="ti ti-fridge" aria-hidden="true"></i>${T[l].nextShort[r.leftovers.rating]}</span>` : '<span></span>'}
          ${r.nutrition?.cost != null ? `<span class="pill"><i class="ti ti-coin" aria-hidden="true"></i>${money(r.nutrition.cost, l)}</span>` : '<span></span>'}
          ${r.nutrition?.kcal != null ? `<span class="pill"><i class="ti ti-flame" aria-hidden="true"></i>${Math.round(r.nutrition.kcal)} kcal</span>` : '<span></span>'}
        </div>
      </a>`).join('')}</div>`;
  bindLang();
}

const LIMIT = ['sugars', 'fat', 'sat_fat', 'sodium_mg', 'salt'];  // only these get the warning colour
function nutritionHTML(N, l, n) {
  const t = T[l], di = DI[l];
  const pct = k => Math.round(N[k] / di[k] * 100);
  const tile = (label, v, s, warn) => `<div><div class="l">${label}</div><div class="v">${v}</div><div class="s${warn ? ' w' : ''}">${s}</div></div>`;
  const salty = l === 'es' ? ['salt', v => dec(v, l) + ' g'] : ['sodium_mg', v => Math.round(v) + ' mg'];
  const rows = [
    ['kcal', v => Math.round(v) + ' kcal', t.energy], ['protein', v => dec(v, l) + ' g'], ['carbs', v => dec(v, l) + ' g'],
    ['sugars', v => dec(v, l) + ' g'], ['fat', v => dec(v, l) + ' g'], ['sat_fat', v => dec(v, l) + ' g'],
    ['fibre', v => dec(v, l) + ' g'], salty,
  ].filter(([k]) => N[k] != null);
  let html = '<div class="nut">';
  if (N.cost != null) html += tile(t.cost, money(N.cost, l), t.total(money(N.cost * n, l), n));
  html += rows.map(([k, f, label]) => tile(label || t[k], f(N[k]), `${pct(k)}% ${t.di}`, LIMIT.includes(k) && pct(k) >= 50)).join('') + '</div>';
  if (N.protein != null && N.carbs != null && N.fat != null) {
    const e = [[t.protein, N.protein * 4, '#1D9E75'], [t.carbs, N.carbs * 4, '#7F77DD'], [t.fat, N.fat * 9, '#D85A30']];
    const s = e.reduce((a, x) => a + x[1], 0);
    html += `<div class="bar" aria-hidden="true">${e.map(x => `<div style="width:${x[1] / s * 100}%;background:${x[2]}"></div>`).join('')}</div>
      <div class="muted" style="color:var(--text-secondary)">${t.calFrom}:${e.map(x => `<span class="sw" style="background:${x[2]}"></span>${x[0].toLowerCase()} ${Math.round(x[1] / s * 100)}%`).join('')}</div>`;
  }
  return html;
}

function scalingHTML(md) {
  return md.split('\n').filter(l => l.trim()).map(l => (l.startsWith('- ') ? `<li>${inline(l.slice(2))}</li>` : `<p style="margin:6px 0 0">${inline(l)}</p>`))
    .join('').replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
}

let timers = [];
const servingsOf = {};  // servings chosen per recipe, kept across a language switch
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
const say = msg => { const s = document.getElementById('status'); if (s) s.textContent = msg; };
// keep the phone screen on while any timer runs
async function keepAwake() {
  const on = timers.some(o => o.iv);
  try {
    if (on && !wake) wake = await navigator.wakeLock?.request('screen');
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch (e) { wake = null; /* not supported or not allowed */ }
}

function bindTimers(t) {
  timers.forEach(o => o.stop());
  timers = [];
  app.querySelectorAll('.tmr').forEach(el => {
    const o = { total: +el.dataset.s, left: +el.dataset.s, iv: null, end: 0 }, step = el.dataset.n;
    el.innerHTML = `<span class="t"></span><button></button><button aria-label="${t.reset} ${step}"><i class="ti ti-refresh" aria-hidden="true"></i></button>`;
    const [txt, play, rst] = [el.querySelector('.t'), ...el.querySelectorAll('button')];
    o.draw = () => {
      txt.textContent = o.left > 0 ? mmss(o.left) : t.done;
      play.innerHTML = `<i class="ti ti-player-${o.iv ? 'pause' : 'play'}" aria-hidden="true"></i>`;
      play.setAttribute('aria-label', `${o.iv ? t.pause : t.start} ${step}`);
      el.closest('.st')?.classList.toggle('st-done', o.left <= 0);
      el.classList.toggle('run', !!o.iv);
      el.classList.toggle('done', o.left <= 0);
    };
    o.stop = () => { clearInterval(o.iv); o.iv = null; keepAwake(); };
    play.onclick = () => {
      try { audio = audio || new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch (e) { /* no audio */ }
      if (o.iv) o.stop();
      else {
        if (o.left <= 0) o.left = o.total;
        o.end = Date.now() + o.left * 1000;
        o.iv = setInterval(() => {
          o.left = Math.max(0, Math.round((o.end - Date.now()) / 1000));
          if (o.left <= 0) { o.stop(); beep(); navigator.vibrate?.([300, 150, 300]); say(t.doneSay(step)); }
          o.draw();
        }, 250);
        keepAwake();
      }
      o.draw();
    };
    rst.onclick = () => { o.stop(); o.left = o.total; o.draw(); };
    o.draw();
    timers.push(o);
  });
}

async function recipe(slug) {
  const index = await loadIndex();
  const entry = index.find(e => e.slug === slug);
  if (!entry) throw new Error(`recipes/${slug}.md`);
  const l = pick(entry), t = T[l];
  const [r, names] = await Promise.all([get(pathOf(slug, l)).then(parseRecipe), loadNames()]);
  document.documentElement.lang = l;
  document.title = r.title;
  let n = servingsOf[slug] || r.servings;
  const intro = r.stepsIntro.split(/(?<=\.)\s+/).filter(s => !/gas stove|in brackets|cocina de gas|entre paréntesis/i.test(s)).join(' ');

  const raw = [];  // step texts and tips, rescaled in place so running timers survive a servings change
  const stepHTML = () => r.steps.map(s => `
    <div class="st"><span class="n">${s.n}</span><div>
      <div class="stt">${esc(s.title)}${s.heat && s.heat !== 'none' ? `<span class="pill ${HEAT_CLASS[s.heat]}"><i class="ti ti-${s.heat === 'microwave' ? 'microwave' : 'flame'}" aria-hidden="true"></i>${t.heat[s.heat]}</span>` : ''}</div>
      ${s.text ? `<p data-x="${raw.push(s.text) - 1}"></p>` : ''}
      ${s.tips.map(tip => `<div class="tip"><i class="ti ti-bulb" aria-hidden="true"></i><span data-x="${raw.push(tip) - 1}"></span></div>`).join('')}
    </div>${s.secs ? `<div class="tmr" data-s="${s.secs}" data-n="${s.n}"></div>` : '<div></div>'}</div>`).join('');

  const ingHTML = k => r.ingredients.map(i => {
    const name = names[i.id]?.[l === 'es' ? 'display_es' : 'display_en'] || i.id.replace(/_/g, ' ');
    const g = k === 1 ? i.g : roundQty(i.g * k);
    let a = approx(i.id, g, names, l);
    // "≈ 2 carrots" next to "Carrots": the count is enough
    const unit = (names[i.id]?.[`unit_${l}`] || '').split('|').map(w => w.toLowerCase());
    if (a && unit.some(u => u && name.toLowerCase().includes(u.slice(0, -1) || u))) a = a.split(' ').slice(0, 2).join(' ');
    const extra = [a ? `${g} g` : '', i.note ? inline(i.note) : ''].filter(Boolean).join(' · ');
    return `<span class="q">${a || `${g} g`}</span><span>${esc(name)}${extra ? `<span class="note"> · ${extra}</span>` : ''}</span>`;
  }).join('');

  app.innerHTML = `
    <div class="top"><a class="back" href="#/"><i class="ti ti-arrow-left" aria-hidden="true"></i>${t.back}</a>${langSwitch(!!entry.es)}</div>
    <article class="rc"><div class="bd">
      <h1>${esc(r.title)}</h1>
      <p class="desc">${inline(r.desc)}</p>
      <div class="pills">
        <span class="pill"><i class="ti ti-clock" aria-hidden="true"></i>${esc(r.time)}</span>
        ${diffPill(r.difficulty, l)}
        ${nextDayPill(r.leftovers, l)}
        <a class="pill mw" href="#/together/${slug}"><i class="ti ti-tools-kitchen-2" aria-hidden="true"></i>${t.together}</a>
        <a class="pill mw" id="shopl" href="#/list?${slug}:${n}"><i class="ti ti-shopping-cart" aria-hidden="true"></i>${t.shop}</a>
      </div>
      <div class="sel" role="group" aria-label="${t.people}">
        <i class="ti ti-users" style="font-size:18px" aria-hidden="true"></i>
        <span style="font-size:14px">${t.people}</span>
        <button id="dec" aria-label="${t.fewer}"><i class="ti ti-minus" aria-hidden="true"></i></button>
        <span id="nlab" style="font-size:18px;font-weight:600;min-width:24px;text-align:center">${n}</span>
        <button id="inc" aria-label="${t.more}"><i class="ti ti-plus" aria-hidden="true"></i></button>
      </div>
      ${r.scaling ? `<details class="scale" id="scale"><summary>${t.scaling}</summary>${scalingHTML(r.scaling)}</details>` : ''}

      <h2 class="sec">${t.ingredients}</h2>
      <div class="ing" id="ing"></div>
      ${r.also ? `<p class="muted" id="also" style="margin:8px 0 0"></p>` : ''}

      <h2 class="sec">${t.steps}</h2>
      ${intro ? `<p class="intro">${inline(intro)}</p>` : ''}
      <div id="steps">${stepHTML()}</div>

      ${r.leftovers ? `<h2 class="sec">${t.leftovers}</h2><div class="nut lo-box">
        <div><div class="l">${t.keeps}</div><div>${inline(r.leftovers.keeps || '—')}</div></div>
        ${r.leftovers.reheat ? `<div><div class="l">${t.reheat}</div><div>${inline(r.leftovers.reheat)}</div></div>` : ''}
        ${r.leftovers.pack ? `<div><div class="l">${t.pack}</div><div>${inline(r.leftovers.pack)}</div></div>` : ''}
      </div>` : ''}
      ${r.nutrition ? `<h2 class="sec">${t.nutrition}</h2><div id="nut"></div>` : ''}
      ${r.variations.length ? `<h2 class="sec">${t.variations}</h2><ul class="nt">${r.variations.map(v => `<li>${inline(v)}</li>`).join('')}</ul>` : ''}
    </div></article>`;

  const render = () => {
    const k = n / r.servings;
    app.querySelector('#nlab').textContent = n;
    servingsOf[slug] = n;
    app.querySelector('#shopl').href = `#/list?${slug}:${n}`;
    app.querySelector('#ing').innerHTML = ingHTML(k);
    const also = app.querySelector('#also');
    if (also) also.innerHTML = inline(annotate(scaleText(r.also, k), r, names, l));
    if (r.nutrition) app.querySelector('#nut').innerHTML = nutritionHTML(r.nutrition, l, n);
    app.querySelectorAll('[data-x]').forEach(e => { e.innerHTML = inline(annotate(scaleText(raw[+e.dataset.x], k), r, names, l)); });
    const sc = app.querySelector('#scale');
    if (sc && n !== r.servings) sc.open = true;
  };
  bindTimers(t);
  app.querySelector('#dec').onclick = () => { if (n > 1) { n--; render(); say(`${n} ${t.servings}`); } };
  app.querySelector('#inc').onclick = () => { if (n < 12) { n++; render(); say(`${n} ${t.servings}`); } };
  render();
  bindLang();
}

// Cook together: pick recipes for one cooking session (docs/proposals/batch-cooking.md)
const tg = { serv: {}, perMeal: 2 };
const minutes = time => (time.match(/(\d+)\s*(h|min)/g) || []).reduce((a, m) => a + parseInt(m, 10) * (/h/.test(m) ? 60 : 1), 0);

async function loadPrices() {
  const rankOf = { estimated: 0, 'coles-online': 1 };
  const rows = parseCSV(await get('data/purchases.csv')).filter(p => p.unit === 'g')
    .sort((a, b) => a.date.localeCompare(b.date) || (rankOf[a.receipt] ?? 2) - (rankOf[b.receipt] ?? 2));
  const price = {};
  for (const p of rows) price[p.product_id] = +p.price / +p.quantity;  // $/g, most recent wins
  const fx = parseCSV(await get('data/fx.csv')).sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return { price, fx: +fx.rate };
}

async function together(slugs) {
  const t = T[lang], l = lang;
  document.documentElement.lang = l;
  document.title = t.together;
  const [index, names] = await Promise.all([loadIndex(), loadNames()]);
  useIngredients(names);
  const all = await Promise.all(index.map(async e => ({ slug: e.slug, recipe: parseRecipe(await get(pathOf(e.slug, pick(e)))) })));
  const bySlug = Object.fromEntries(all.map(x => [x.slug, x]));
  slugs = [...new Set(slugs)].filter(s => bySlug[s]);
  const go = list => { location.hash = '#/together' + (list.length ? '/' + list.join(',') : ''); };
  const name = id => names[id]?.[l === 'es' ? 'display_es' : 'display_en'] || id.replace(/_/g, ' ');
  const title = slug => `<a href="#/${slug}">${esc(bySlug[slug].recipe.title)}</a>`;
  const head = `<div class="top"><a class="back" href="#/"><i class="ti ti-arrow-left" aria-hidden="true"></i>${t.back}</a>${langSwitch(index.some(e => e.es))}</div>
    <h1 style="margin:0 0 4px">${t.together}</h1>`;

  if (!slugs.length) {
    app.innerHTML = `${head}<h2 class="sec">${t.pickFirst}</h2><div class="list">${all.map(({ slug, recipe: r }) => `
      <a class="item" href="#/together/${slug}"><h2>${esc(r.title)}</h2><div class="pills">
        <span class="pill"><i class="ti ti-clock" aria-hidden="true"></i>${esc(r.time)}</span>${nextDayPill(r.leftovers, l)}</div></a>`).join('')}</div>`;
    bindLang();
    return;
  }

  const sel = slugs.map(s => ({ ...bySlug[s], servings: tg.serv[s] || bySlug[s].recipe.servings }));
  const grams = aggregate(sel);
  const cands = all.filter(c => !slugs.includes(c.slug));
  const ranked = rank(sel, cands);
  const st = stove(sel.map(s => s.recipe));

  // what a candidate opens and leaves half full
  const opens = c => {
    const after = aggregate([...sel, { recipe: bySlug[c.slug].recipe, servings: bySlug[c.slug].recipe.servings }]);
    return Object.keys(after).filter(id => isPerishable(id) && packs(id, after[id]).packs > packs(id, grams[id] || 0).packs && packs(id, after[id]).leftover_g >= 1)
      .map(id => t.opens(name(id), Math.round(packs(id, after[id]).leftover_g)));
  };
  const candHTML = c => {
    const r = bySlug[c.slug].recipe;
    const notes = [];
    if (c.shared.length) notes.push(`${t.shares}: ${c.shared.map(name).join(', ')}`);
    if (c.gain > 0) notes.push(t.usesUp);
    notes.push(...opens(c));
    if (c.stove.clash) notes.push(c.stove.over.length ? c.stove.over.map(t.busy).join(' · ') : t.burners(c.stove.burners, KITCHEN.burners));
    else if (c.stove.unknown) notes.push(t.noEquip);
    return `<div class="tg-row"><button class="tg-add" data-add="${c.slug}" aria-label="${t.add}: ${esc(r.title)}"><i class="ti ti-plus" aria-hidden="true"></i></button>
      <div><div class="stt">${title(c.slug)} ${nextDayPill(r.leftovers, l)}</div><div class="muted">${notes.map(esc).join(' · ')}</div></div></div>`;
  };
  const shared = ranked.filter(c => c.shared.length), rest = ranked.filter(c => !c.shared.length);

  const stoveTxt = Object.entries(st.counts).map(([v, n]) => t.vessel(v, n)).concat(t.burners(st.burners, KITCHEN.burners)).join(' · ')
    + (st.clash ? ` · <span class="pill hi">${st.over.map(t.busy).join(' · ') || t.burners(st.burners, KITCHEN.burners)}</span>` : '');

  const leftIds = Object.keys(grams).filter(id => isPerishable(id) && packs(id, grams[id]).leftover_g > 0.5);
  const leftHTML = leftIds.length ? leftIds.map(id => {
    const p = packs(id, grams[id]);
    const b = bump(sel, id);
    const also = cands.filter(c => c.recipe.ingredients.some(i => i.id === id));
    return `<div class="tg-left"><div><strong>${esc(name(id))}</strong>: ${t.left(Math.round(p.leftover_g), names[id].pack_g, p.fridge_days)}</div>
      ${b ? `<div>→ ${esc(t.bump(bySlug[b.slug].recipe.title, b.servings, Math.round(b.leftover_g)))} <button class="tg-btn" data-bump="${b.slug}:${b.servings}">${t.apply}</button></div>` : ''}
      ${also.length ? `<div class="muted">${t.alsoIn}: ${also.map(c => title(c.slug)).join(', ')}</div>` : ''}
      ${p.fridge_days <= 2 ? `<div class="muted">${t.freeze(p.fridge_days)}</div>` : ''}</div>`;
  }).join('') : `<p class="muted">${t.allUsed}</p>`;

  // order: shared prep, then longest recipe first; a recipe that doesn't fit on the stove waits
  const CUT = /slice|dice|strip|chop|minc|grate|floret|cut|corta|pica|ralla|tiras|dados|láminas|juliana|ramillete/i;  // notes that mean knife work
  const prep = Object.keys(grams).map(id => [id, sel.filter(s => s.recipe.ingredients.some(i => i.id === id && CUT.test(i.note)))]).filter(([, u]) => u.length > 1)
    .map(([id, u]) => `<li><strong>${esc(name(id))}</strong> ${roundQty(grams[id])} g: ${u.map(s => `${roundQty(s.recipe.ingredients.filter(i => i.id === id).reduce((a, i) => a + i.g, 0) * s.servings / s.recipe.servings)} g ${esc(s.recipe.title)}`).join(', ')}</li>`).join('');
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
  const mealHTML = meals.map((m, i) => {
    const counts = [...new Set(m)].map(s => `${esc(s.recipe.title)} × ${m.filter(x => x === s).length}`).join(', ');
    const late = [...new Set(m)].filter(s => Math.floor(i / 2) > keepsDays(s.recipe));
    return `<div class="l">${t.meal(i)}</div><div>${counts}${late.map(s => ` <span class="pill hi">${esc(t.tooLate(keepsDays(s.recipe)))}</span>`).join('')}</div>`;
  }).join('');

  app.innerHTML = `${head}<article class="rc" style="margin-top:12px"><div class="bd">
    <h2 class="sec" style="margin-top:0">${t.cooking}</h2>
    ${sel.map(s => `<div class="sel tg-sel"><span class="stt" style="flex:1">${title(s.slug)}</span>
      <button data-dec="${s.slug}" aria-label="${t.fewer}"><i class="ti ti-minus" aria-hidden="true"></i></button>
      <span aria-live="polite" style="min-width:24px;text-align:center;font-weight:600">${s.servings}</span>
      <button data-inc="${s.slug}" aria-label="${t.more}"><i class="ti ti-plus" aria-hidden="true"></i></button>
      <button data-rm="${s.slug}" aria-label="${t.remove}: ${esc(s.recipe.title)}"><i class="ti ti-x" aria-hidden="true"></i></button></div>`).join('')}
    <p class="muted"><i class="ti ti-flame" aria-hidden="true"></i> ${t.stove}: ${stoveTxt}</p>

    ${shared.length ? `<h2 class="sec">${t.goesWith}</h2>${shared.map(candHTML).join('')}` : ''}
    ${rest.length ? `<h2 class="sec">${t.noShared}</h2>${rest.map(candHTML).join('')}` : ''}

    <h2 class="sec">${t.leftRaw}</h2>${leftHTML}

    <h2 class="sec">${t.shop}</h2>
    <p><a class="tg-btn" style="margin-left:0" href="#/list?${sel.map(s => `${s.slug}:${s.servings}`).join(',')}"><i class="ti ti-shopping-cart" aria-hidden="true"></i> ${t.shop}</a></p>

    <h2 class="sec">${t.order}</h2>
    ${prep ? `<p class="stt" style="margin:0">${t.prep}</p><ul class="nt">${prep}</ul>` : ''}
    <p class="stt" style="margin:8px 0 0">${t.cookLongest}</p><ol class="nt">${cookList}</ol>

    <h2 class="sec">${t.meals}</h2>
    <div class="sel"><span style="font-size:14px">${t.perMeal}</span>
      <button id="pmdec" aria-label="${t.fewer}"><i class="ti ti-minus" aria-hidden="true"></i></button>
      <span style="min-width:24px;text-align:center;font-weight:600">${tg.perMeal}</span>
      <button id="pminc" aria-label="${t.more}"><i class="ti ti-plus" aria-hidden="true"></i></button></div>
    <div class="nut lo-box tg-meals" style="margin-top:8px">${mealHTML}</div>

  </div></article>`;

  const keepScroll = fn => () => { const y = scrollY; fn(); requestAnimationFrame(() => scrollTo(0, y)); };
  const rerender = () => together(slugs).then(() => {});
  app.querySelectorAll('[data-add]').forEach(b => b.onclick = () => go([...slugs, b.dataset.add]));
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => go(slugs.filter(s => s !== b.dataset.rm)));
  app.querySelectorAll('[data-inc],[data-dec]').forEach(b => b.onclick = keepScroll(() => {
    const s = b.dataset.inc || b.dataset.dec, n = tg.serv[s] || bySlug[s].recipe.servings;
    tg.serv[s] = Math.min(12, Math.max(1, n + (b.dataset.inc ? 1 : -1)));
    rerender();
  }));
  app.querySelectorAll('[data-bump]').forEach(b => b.onclick = keepScroll(() => {
    const [s, n] = b.dataset.bump.split(':');
    tg.serv[s] = +n;
    rerender();
  }));
  app.querySelector('#pminc').onclick = keepScroll(() => { tg.perMeal = Math.min(6, tg.perMeal + 1); rerender(); });
  app.querySelector('#pmdec').onclick = keepScroll(() => { tg.perMeal = Math.max(1, tg.perMeal - 1); rerender(); });
  bindLang();
}

// Week: explore a week of lunches and dinners, its nutrition and its shopping list (docs/proposals/weekly-planner.md)
const W = {
  en: {
    week: 'Weekly menu', intro: 'Each cook covers that day\'s lunch and dinner and the next day\'s lunch box.',
    day: d => `Day ${d}`, lunchDinner: 'Lunch and dinner', box: 'Lunch box', none: '—', cookHere: 'Cook here…',
    addRecipe: 'Add a recipe…', usesOpen: 'uses open packs', planned: (n, m) => `${n} of ${m} meals planned`,
    list: 'Shopping list', save: 'Save as…', saveName: 'Name for this menu',
    clear: 'Clear', saved: 'Saved menus', openTogether: 'Open in Cook together', covers: n => `covers ${n} day${n > 1 ? 's' : ''}`,
    extra: n => (n > 0 ? `${n} extra serving${n > 1 ? 's' : ''}` : `${-n} serving${n < -1 ? 's' : ''} short of the lunch box`),
    tooLong: (x, d) => `${x} keeps ${d} days: fewer servings or freeze some`, freshOnly: x => `${x} is best fresh: the lunch box needs another recipe`,
    freshNote: x => `eat ${x} fresh; the lunch box comes from the rest`, freeze: x => `freeze on arrival: ${x}`, overlap: 'two cooks feed this day',
    nutrition: 'Nutrition', perDay: 'average per planned day, lunch + dinner, estimate', perWeek: 'This week',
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
    board: 'Back to the week', atHome: 'Got it', copy: 'Copy list', copied: 'List copied', copyFailed: 'Couldn\'t copy the list', clearTicks: 'Untick all',
    left: g => `${typeof g === 'number' ? g + ' g' : g} left`, freezeArrive: 'freeze on arrival, thaw in the fridge the night before', alsoIn: 'also in',
    costTill: 'Still to buy', costCooked: 'Cooked', perMeal: 'per meal', empty: 'Plan a cook first.',
    aisle: { produce: 'Fruit and veg', meat: 'Meat', deli: 'Deli', 'dairy-eggs': 'Dairy and eggs', bakery: 'Bakery', international: 'International', pantry: 'Pantry', frozen: 'Frozen', '': 'Other' },
  },
  es: {
    week: 'Menú semanal', intro: 'Cada cocinado da la comida y la cena de ese día y el táper del siguiente.',
    day: d => `Día ${d}`, lunchDinner: 'Comida y cena', box: 'Táper', none: '—', cookHere: 'Cocinar aquí…',
    addRecipe: 'Añadir receta…', usesOpen: 'aprovecha paquetes abiertos', planned: (n, m) => `${n} de ${m} comidas planificadas`,
    list: 'Lista de la compra', save: 'Guardar como…', saveName: 'Nombre del menú',
    clear: 'Vaciar', saved: 'Menús guardados', openTogether: 'Abrir en Cocinar a la vez', covers: n => `cubre ${n} día${n > 1 ? 's' : ''}`,
    extra: n => (n > 0 ? `${n} ${n > 1 ? 'raciones' : 'ración'} de más` : `faltan ${-n} ${n < -1 ? 'raciones' : 'ración'} para el táper`),
    tooLong: (x, d) => `${x} aguanta ${d} días: menos raciones o congela una parte`, freshOnly: x => `${x} es mejor recién hecha: el táper necesita otra receta`,
    freshNote: x => `come ${x} recién hecha; el táper sale del resto`, freeze: x => `congelar al llegar: ${x}`, overlap: 'dos cocinados para este día',
    nutrition: 'Nutrición', perDay: 'media por día planificado, comida + cena, estimación', perWeek: 'Esta semana',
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
    board: 'Volver a la semana', atHome: 'Ya lo tengo', copy: 'Copiar lista', copied: 'Lista copiada', copyFailed: 'No se pudo copiar la lista', clearTicks: 'Desmarcar todo',
    left: g => `sobran ${typeof g === 'number' ? g + ' g' : g}`, freezeArrive: 'congelar al llegar y descongelar en la nevera la noche antes', alsoIn: 'también en',
    costTill: 'Por comprar', costCooked: 'Cocinado', perMeal: 'por comida', empty: 'Planifica primero algún cocinado.',
    aisle: { produce: 'Fruta y verdura', meat: 'Carne', deli: 'Charcutería', 'dairy-eggs': 'Lácteos y huevos', bakery: 'Panadería', international: 'Internacional', pantry: 'Despensa', frozen: 'Congelados', '': 'Otros' },
  },
};
const AISLES = ['produce', 'meat', 'deli', 'dairy-eggs', 'bakery', 'international', 'pantry', 'frozen', ''];
const store = (k, v) => (v === undefined ? JSON.parse(localStorage.getItem(k) || 'null') : localStorage.setItem(k, JSON.stringify(v)));
let stayY = null;  // keep the scroll position when the week re-renders after an edit

async function week(query, listView) {
  const t = T[lang], w = W[lang], l = lang;
  document.documentElement.lang = l;
  if (!query && store('cookbook-week')) { location.replace('#/week' + (listView ? '/list' : '') + '?' + store('cookbook-week')); return; }
  const [index, names] = await Promise.all([loadIndex(), loadNames()]);
  useIngredients(names);
  // numbers from the English files (AUD, sodium); titles in the chosen language
  const recipes = await Promise.all(index.map(async e => ({ slug: e.slug, r: parseRecipe(await get(pathOf(e.slug, 'en'))), title: parseRecipe(await get(pathOf(e.slug, pick(e)))).title })));
  const R = Object.fromEntries(recipes.map(x => [x.slug, x.r]));
  const title = slug => esc(recipes.find(x => x.slug === slug)?.title || slug);
  const name = id => names[id]?.[l === 'es' ? 'display_es' : 'display_en'] || id.replace(/_/g, ' ');
  const plan = parsePlan(query);
  ['cookbook-profile', 'cookbook-home', 'cookbook-trolley'].forEach(k => localStorage.removeItem(k));  // retired settings
  store('cookbook-week', formatPlan(plan));
  const go = (p, list = listView) => { stayY = scrollY; location.hash = '#/week' + (list ? '/list' : '') + '?' + formatPlan(p); };
  const { cooks, days } = layout(plan, R, names);
  const head = `<div class="top"><a class="back" href="#/"><i class="ti ti-arrow-left" aria-hidden="true"></i>${t.back}</a>${langSwitch(index.some(e => e.es))}</div>`;
  const allItems = cooks.flatMap(c => c.items);

  if (listView) return shopList(allItems, `#/week?${formatPlan(plan)}`, w.board, new Set(cooks.flatMap(c => c.freeze)));

  document.title = w.week;
  // nutrition: one blended serving per planned day (lunch and dinner from the cook that covers it)
  const mixOf = new Map(cooks.map(c => [c, blend(c.items, names)]));
  const planned = days.slice(1).filter(d => d.meals.length).map(d => mixOf.get(d.meals[0]));
  const s = summary(planned);
  const per = Object.fromEntries(recipes.map(x => [x.slug, perServing(x.r, names)]));
  const freeDay = [1, 2, 3, 4, 5, 6, 7].find(d => !days[d].meals.length && !plan.cooks[d]?.length);
  const help = freeDay ? suggest(planned, recipes.map(x => ({ slug: x.slug, mix: per[x.slug] }))).filter(x => x.gain > 0 && x.why.length).slice(0, 3) : [];
  const missing = ['fish', 'legume'].filter(k => s.warn.includes(k) && !recipes.some(x => per[x.slug][k] > 0));

  const salt = l === 'es';
  const bar = (label, v, target, fmt, over) => {
    const pct = target ? v / target : 0;
    const bad = over ? pct > 1 : pct < 0.9;
    return `<div class="wk-bar"><span>${label}</span><span class="wk-track"><span class="${bad ? 'me' : 'lo'}" style="width:${Math.min(100, pct * 100)}%"></span></span><span class="q">${fmt(v)} / ${fmt(target)}</span></div>`;
  };
  const sv = v => dec(v, l);
  const nutHTML = s.days ? `
    <p class="muted" style="margin:0 0 8px">${w.planned(s.days * 2, 14)} · ${w.perDay}</p>
    ${bar(`${w.veg} (${w.serves})`, s.daily.veg, s.target.veg, sv)}${bar(`${w.protein} (${w.serves})`, s.daily.protein, s.target.protein, sv)}${bar(`${w.grain} (${w.serves})`, s.daily.grain, s.target.grain, sv)}
    ${bar(w.fibre, s.daily.fibre, s.target.fibre, v => Math.round(v) + ' g')}
    ${salt ? bar(w.sodium, s.daily.sodium_mg * 2.5 / 1000, s.target.sodium_mg * 2.5 / 1000, v => dec(v, l) + ' g', true) : bar(w.sodium, s.daily.sodium_mg, s.target.sodium_mg, v => Math.round(v) + ' mg', true)}
    ${bar(w.energy, s.daily.kcal, s.target.kcal, v => Math.round(v) + ' kcal', true)}
    <h2 class="sec">${w.perWeek}</h2>
    <div class="nut">
      <div><div class="l">${w.redMeat}</div><div class="v">${Math.round(s.week.red_meat_g)} g</div><div class="s${s.week.red_meat_g > WEEK.red_meat_g ? ' w' : ''}">≤ ${WEEK.red_meat_g} g</div></div>
      <div><div class="l">${w.fish}</div><div class="v">${dec(s.week.fish, l)}</div><div class="s${s.week.fish < WEEK.fish ? ' w' : ''}">≥ ${WEEK.fish} ${w.serves}</div></div>
      <div><div class="l">${w.legumeMeals}</div><div class="v">${s.week.legume_meals}</div><div class="s${s.week.legume_meals < WEEK.legume_meals ? ' w' : ''}">≥ ${WEEK.legume_meals}</div></div>
      <div><div class="l">${w.processed}</div><div class="v">${Math.round(s.week.processed_g)} g</div><div class="s${s.week.processed_g ? ' w' : ''}">${s.week.processed_g ? '⚠' : '✓'}</div></div>
    </div>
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
  const cookOf = d => cooks.find(c => c.day === d);
  const dayHTML = d => {
    const c = cookOf(d), dd = days[d];
    const earlier = dd.meals.filter(m => m !== c);
    const mealTxt = earlier.length ? earlier.map(m => '↩ ' + m.items.map(x => title(x.slug)).join(' + ')).join(' / ') : w.none;
    // a recipe that is best fresh never fills a lunch box
    const boxes = dd.box.filter(m => !m.freshOnly);
    const boxTxt = boxes.length ? boxes.map(m => '↩ ' + m.items.filter(x => !m.fresh.includes(x.slug)).map(x => title(x.slug)).join(' + ')).join(' / ') : w.none;
    let edit;
    if (c) {
      const ranked = rank(c.items, recipes.map(x => ({ slug: x.slug, recipe: x.r })), stockBefore.get(c)).map(x => ({ ...x, label: w.usesOpen }));
      const notes = c.span > 1 ? [w.covers(c.span)] : [];
      if (c.extra) notes.push(w.extra(c.extra));
      const warns = [...c.tooLong.map(x => w.tooLong(title(x), keepsDays(R[x]))),
        ...(c.freshOnly ? c.fresh.map(x => w.freshOnly(title(x))) : c.fresh.map(x => w.freshNote(title(x)))),
        ...(c.freeze.length ? [w.freeze(c.freeze.map(id => esc(name(id))).join(', '))] : [])];
      edit = `${c.items.map(x => `<div class="sel tg-sel"><span class="stt" style="flex:1"><a href="#/${x.slug}">${title(x.slug)}</a></span>
          <button data-dec="${d}:${x.slug}" aria-label="${t.fewer}"><i class="ti ti-minus" aria-hidden="true"></i></button>
          <span style="min-width:24px;text-align:center;font-weight:600">${x.servings}</span>
          <button data-inc="${d}:${x.slug}" aria-label="${t.more}"><i class="ti ti-plus" aria-hidden="true"></i></button>
          <button data-rm="${d}:${x.slug}" aria-label="${t.remove}: ${title(x.slug)}"><i class="ti ti-x" aria-hidden="true"></i></button></div>`).join('')}
        <p class="muted" style="margin:6px 0">${notes.map(x => x + ' · ').join('')}<a href="#/together/${c.items.map(x => x.slug).join(',')}">${w.openTogether}</a></p>
        ${warns.map(x => `<div style="margin:0 0 4px"><span class="pill me" style="margin:0">${x}</span></div>`).join('')}
        <select data-add="${d}" aria-label="${w.addRecipe}"><option value="">${w.addRecipe}</option>${options(c.items.map(x => x.slug), ranked)}</select>`;
    } else {
      edit = `<select data-add="${d}" aria-label="${w.cookHere} ${w.day(d)}"><option value="">${w.cookHere}</option>${options([], byNutrition)}</select>`;
    }
    return `<div class="wk-day"><h2 class="wk-h">${w.day(d)}${dd.meals.length > 1 ? ` <span class="pill me">${w.overlap}</span>` : ''}</h2>
      <div class="wk-meals">${c && !earlier.length ? '' : `<span class="l">${w.lunchDinner}</span><span>${mealTxt}</span>`}<span class="l">${w.box}</span><span>${boxTxt}</span></div>${edit}</div>`;
  };
  const saved = store('cookbook-menus') || {};
  app.innerHTML = `${head}
    <h1 style="margin:0 0 4px">${w.week}</h1><p class="desc wk-intro">${w.intro}</p>
    <div class="sel wk-tools">
      <a class="tg-btn" href="#/week/list?${formatPlan(plan)}"><i class="ti ti-shopping-cart" aria-hidden="true"></i> ${w.list}</a>
      <button class="tg-btn" id="save">${w.save}</button><button class="tg-btn" id="clear">${w.clear}</button>
    </div>
    ${Object.keys(saved).length ? `<p class="muted">${w.saved}: ${Object.entries(saved).map(([k, v]) => `<a href="#/week?${esc(v)}">${esc(k)}</a>`).join(' · ')}</p>` : ''}
    <div class="wk-board">${[1, 2, 3, 4, 5, 6, 7].map(dayHTML).join('')}</div>
    <article class="rc" style="margin-top:12px"><div class="bd">
      <h2 class="sec" style="margin-top:0">${w.nutrition}</h2>${nutHTML}
      ${help.length ? `<h2 class="sec">${w.help}</h2>${help.map(x => `<div class="tg-row"><button class="tg-add" data-help="${x.slug}" aria-label="${w.addTo(freeDay)}: ${title(x.slug)}"><i class="ti ti-plus" aria-hidden="true"></i></button>
        <div><div class="stt"><a href="#/${x.slug}">${title(x.slug)}</a></div><div class="muted">${x.why.map(k => w.why[k]).join(' · ')} · ${w.addTo(freeDay)}</div></div></div>`).join('')}` : ''}
    </div></article>`;

  const edit = fn => { fn(); go(plan); };
  const item = v => { const [d, slug] = v.split(':'); return [plan.cooks[d], plan.cooks[d].find(x => x.slug === slug), d]; };
  app.querySelectorAll('select[data-add]').forEach(sel => {
    const add = () => sel.value && edit(() => { (plan.cooks[sel.dataset.add] ||= []).push({ slug: sel.value, servings: null }); });
    let browsing = false;
    sel.onkeydown = e => { if (/^Arrow/.test(e.key)) browsing = true; else if (e.key === 'Enter') { browsing = false; add(); } };
    sel.onchange = () => { if (!browsing) add(); };
    sel.onblur = () => { if (browsing) { browsing = false; add(); } };
  });
  app.querySelectorAll('[data-help]').forEach(b => b.onclick = () => edit(() => { plan.cooks[freeDay] = [{ slug: b.dataset.help, servings: null }]; }));
  app.querySelectorAll('[data-inc],[data-dec]').forEach(b => b.onclick = () => edit(() => {
    const [, x] = item(b.dataset.inc || b.dataset.dec);
    x.servings = Math.max(1, Math.min(24, (x.servings || R[x.slug].servings) + (b.dataset.inc ? 1 : -1)));
  }));
  app.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => edit(() => { const [list, x, d] = item(b.dataset.rm); list.splice(list.indexOf(x), 1); if (!list.length) delete plan.cooks[d]; }));
  app.querySelector('#clear').onclick = () => edit(() => { plan.cooks = {}; });
  app.querySelector('#save').onclick = () => {
    const n = prompt(w.saveName);
    if (n) { saved[n] = formatPlan(plan); store('cookbook-menus', saved); route(); }
  };
  bindLang();
}

// the control that had focus, as an attribute selector, so a re-render can give focus back to its twin
function focusKey() {
  const a = document.activeElement;
  if (!a || a === document.body || !app.contains(a)) return null;
  const k = [...a.attributes].find(x => x.name === 'id' || x.name.startsWith('data-'));
  return k && `${a.tagName.toLowerCase()}[${k.name}="${CSS.escape(k.value)}"]`;
}

async function route() {
  const keep = focusKey();
  timers.forEach(o => o.stop());  // leaving a recipe stops its timers
  if (location.protocol === 'file:') {
    app.innerHTML = `<p>${T[lang].fileProto}</p>`;
    return;
  }
  const slug = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  try {
    const wk = /^week(\/list)?(?:\?(.*))?$/.exec(slug);
    const sl = /^list\?(.*)$/.exec(slug);
    if (wk) await week(wk[2] || '', !!wk[1]);
    else if (sl) {
      const items = sl[1].split(',').filter(Boolean).map(x => { const [s, n] = x.split(':'); return { slug: s, servings: Math.max(1, +n || 1) }; });
      await shopList(items, items.length === 1 ? `#/${items[0].slug}` : `#/together/${items.map(x => x.slug).join(',')}`);
    }
    else if (slug === 'together' || slug.startsWith('together/')) await together(slug.slice(9).split(',').filter(Boolean));
    else if (slug) await recipe(slug); else await home();
    window.scrollTo(0, stayY ?? 0);
    stayY = null;
    if (keep) app.querySelector(keep)?.focus({ preventScroll: true });
  } catch (e) {
    app.innerHTML = `<p>${T[lang].missing}: <code>${esc(e.message)}</code></p><p><a href="#/">${T[lang].back}</a></p>`;
  }
}

// Shopping list for any set of recipes: one recipe, a Cook together selection or the week
async function shopList(items, backHref, backText, freezeIds = new Set()) {
  const t = T[lang], w = W[lang], l = lang;
  document.documentElement.lang = l;
  document.title = w.list;
  const [index, names, { price, fx }] = await Promise.all([loadIndex(), loadNames(), loadPrices()]);
  useIngredients(names);
  const recipes = await Promise.all(index.map(async e => ({ slug: e.slug, r: parseRecipe(await get(pathOf(e.slug, 'en'))), title: parseRecipe(await get(pathOf(e.slug, pick(e)))).title })));
  const R = Object.fromEntries(recipes.map(x => [x.slug, x.r]));
  const title = slug => esc(recipes.find(x => x.slug === slug)?.title || slug);
  const name = id => names[id]?.[l === 'es' ? 'display_es' : 'display_en'] || id.replace(/_/g, ' ');
  const conv = l === 'es' ? fx : 1;
  backText ??= items.length === 1 ? title(items[0].slug) : t.together;  // back to the recipe or to Cook together
  const sel = items.filter(x => R[x.slug]).map(x => ({ slug: x.slug, servings: x.servings, recipe: R[x.slug] }));
  const grams = aggregate(sel);
  const have = store('cookbook-have') || {};
  const inList = new Set(sel.map(x => x.slug));
  // pack size: pack_g, else the size last bought (pantry and sauces); fresh produce is bought by weight
  const bought = {};
  for (const p of parseCSV(await get('data/purchases.csv')).filter(p => p.unit === 'g').sort((a, b) => a.date.localeCompare(b.date))) bought[p.product_id] = +p.quantity;
  const units = (id, g) => (names[id]?.[`unit_${l}`] ? approx(id, g, names, l) : null);  // counts only: '≈ 3 onions'
  const lines = Object.keys(grams).map(id => {
    const g = grams[id], row = names[id] || {};
    const size = +row.pack_g || (row.aisle !== 'produce' && bought[id]) || 0;
    const n = size ? Math.max(0, Math.ceil(g / size - 1e-9)) : 0;
    const left = n ? n * size - g : 0;
    // staples (no fridge time, at most half a pack used) start ticked: usually already at home
    const got = have[id] ?? (!row.fridge_days && size > 0 && g <= size / 2);
    const u = units(id, n ? n * size : g);
    const qty = (n ? t.packOf(n, size) : `${roundQty(g)} g`) + (u ? ` · ${u}` : '');
    const cost = (n ? n * size : g) * (price[id] || 0) * conv;
    const also = left > 0.5 ? recipes.filter(x => !inList.has(x.slug) && x.r.ingredients.some(i => i.id === id)).map(x => x.slug) : [];
    const lu = units(id, left);
    return { id, qty, cost, got, left: left > 0.5 ? (lu ? `${Math.round(left)} g, ${lu}` : Math.round(left)) : 0, also, aisle: row.aisle || '' };
  });
  const lineHTML = x => `<div class="wk-line${x.got ? ' got' : ''}">
    <label><input type="checkbox" data-got="${x.id}"${x.got ? ' checked' : ''}> <span><span class="wk-n">${esc(name(x.id))}</span><span class="wk-q">${esc(x.qty)}</span></span></label>
    ${!x.got && (x.left || freezeIds.has(x.id)) ? `<div class="muted">${[x.left ? w.left(x.left) : '', freezeIds.has(x.id) ? w.freezeArrive : '', x.also.length ? `${w.alsoIn} ${x.also.map(s => `<a href="#/${s}">${title(s)}</a>`).join(', ')}` : ''].filter(Boolean).join(' · ')}</div>` : ''}</div>`;
  const byName = xs => xs.sort((a, b) => name(a.id).localeCompare(name(b.id)));
  const buy = lines.filter(x => !x.got), got = byName(lines.filter(x => x.got));
  const groups = AISLES.map(a => [a, byName(buy.filter(x => x.aisle === a))]).filter(([, xs]) => xs.length);
  const cooked = sel.reduce((a, x) => a + (x.recipe.nutrition?.cost || 0) * x.servings, 0) * conv;
  const servings = sel.reduce((a, x) => a + x.servings, 0);
  const toBuy = buy.reduce((a, x) => a + x.cost, 0);
  // plain text for a chat app: *bold* headings, one dash per item, only what is still to buy
  const text = () => [`*${w.list}*`, `_${sel.map(x => `${recipes.find(y => y.slug === x.slug).title} (${x.servings})`).join(' · ')}_`,
    ...groups.flatMap(([a, xs]) => ['', `*${w.aisle[a]}*`, ...xs.map(x => `- ${name(x.id)}: ${x.qty}`)])].join('\n');

  app.innerHTML = `<div class="top"><a class="back" href="${backHref}"><i class="ti ti-arrow-left" aria-hidden="true"></i>${backText}</a>${langSwitch(index.some(e => e.es))}</div>
    <h1 style="margin:0 0 8px">${w.list}</h1>
    ${sel.length ? `<p class="muted" style="margin:0 0 12px">${sel.map(x => `<a href="#/${x.slug}">${title(x.slug)}</a> · ${x.servings} ${t.servings}`).join('<br>')}</p>
    <div class="nut"><div><div class="l">${w.costTill}</div><div class="v">${money(toBuy, l)}</div></div>
      <div><div class="l">${w.costCooked}</div><div class="v">${money(cooked, l)}</div><div class="s">${money(cooked / servings, l)} ${w.perMeal}</div></div></div>
    ${buy.length ? `<p><button class="tg-btn" id="copy" style="margin-left:0"><i class="ti ti-copy" aria-hidden="true"></i> <span>${w.copy}</span></button></p>` : ''}
    ${groups.map(([a, xs]) => `<h2 class="sec">${w.aisle[a]}</h2>${xs.map(lineHTML).join('')}`).join('')}
    ${got.length ? `<h2 class="sec">${w.atHome}</h2>${got.map(lineHTML).join('')}
      <p><button class="link-btn" id="untick">${w.clearTicks}</button></p>` : ''}` : `<p class="muted">${w.empty}</p>`}`;
  app.querySelectorAll('[data-got]').forEach(b => b.onchange = () => { have[b.dataset.got] = b.checked; store('cookbook-have', have); stayY = scrollY; route(); });
  const cp = app.querySelector('#copy');
  if (cp) cp.onclick = async () => {
    try { await navigator.clipboard.writeText(text()); cp.querySelector('span').textContent = w.copied; say(w.copied); }
    catch { say(w.copyFailed); }
    setTimeout(() => { cp.querySelector('span').textContent = w.copy; }, 2000);
  };
  const un = app.querySelector('#untick'); if (un) un.onclick = () => { store('cookbook-have', {}); stayY = scrollY; route(); };
  bindLang();
}

window.addEventListener('hashchange', route);
// installable and usable offline (site/sw.js)
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
route();
