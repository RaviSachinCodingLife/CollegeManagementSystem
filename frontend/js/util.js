// ---------------------------------------------------------------------
// Small helpers: API, icons, SQL highlighting, formatting, toasts, modal
// ---------------------------------------------------------------------

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- API base URL ----------
// The backend (python run.py) serves this page itself, so normally the API is
// on the same origin and a relative path works. If the page is opened some
// other way (VS Code Live Server on :5500, a file:// path, ...), the API is
// looked up on the backend directly. Override with ?api=http://host:port
// (remembered) or by setting window.CMS_API_BASE before app.js loads.
const DEFAULT_BACKEND = 'http://127.0.0.1:8000';
let apiBasePromise = null;

function storedBase() {
  try {
    const fromUrl = new URLSearchParams(location.search).get('api');
    if (fromUrl) { localStorage.setItem('cms-api-base', fromUrl); return fromUrl; }
    return localStorage.getItem('cms-api-base');
  } catch { return null; }
}

async function looksLikeOurApi(base) {
  try {
    const r = await fetch(base + '/api/health', { cache: 'no-store' });
    if (!r.ok) return false;
    const j = await r.json();
    return typeof j === 'object' && j !== null && 'connected' in j;
  } catch { return false; }
}

export function apiBase() {
  if (!apiBasePromise) apiBasePromise = (async () => {
    const forced = window.CMS_API_BASE || storedBase();
    if (forced) return String(forced).replace(/\/+$/, '');
    if (location.protocol.startsWith('http') && await looksLikeOurApi('')) return '';
    const host = ['localhost', '127.0.0.1'].includes(location.hostname) ? location.hostname : '127.0.0.1';
    const guess = host === '127.0.0.1' ? DEFAULT_BACKEND : `http://${host}:8000`;
    return guess;
  })();
  return apiBasePromise;
}

export async function api(path, opts = {}) {
  const base = await apiBase();
  const url = base + path;
  let res;
  try {
    res = await fetch(url, {
      method: opts.method || (opts.body ? 'POST' : 'GET'),
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    const e = new Error(`Cannot reach the backend at ${base || location.origin}. Start it with "python run.py" and open http://127.0.0.1:8000`);
    e.backendDown = true; e.status = 0; throw e;
  }
  let data, notJson = false;
  try { data = await res.json(); } catch {
    notJson = true;
    data = { error: res.status === 404
      ? `The API was not found at ${url} (HTTP 404). This page is not being served by the Python backend. Start it with "python run.py" and open http://127.0.0.1:8000`
      : `Server returned ${res.status}` };
  }
  if (!res.ok) {
    const e = new Error(data.error || 'Request failed'); e.data = data; e.status = res.status;
    if (res.status === 404 && notJson) e.backendDown = true;
    throw e;
  }
  return data;
}

// ---------- icons (stroke icons, 24x24 grid) ----------
const P = {
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 10v10"/>',
  share: '<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="3" width="7" height="6" rx="1.5"/><path d="M10 6h4M17.5 9v6"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5Z" fill="currentColor" stroke="none"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  book: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6.5A2.5 2.5 0 0 0 4 20.5 2.5 2.5 0 0 0 6.5 23H20v-5"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.3L3 16M3 12a9 9 0 0 1 15.5-6.3L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7l10-5Z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  external: '<path d="M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  braces: '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"/>',
  wand: '<path d="m15 4 5 5L9 20H4v-5L15 4Z"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z"/><path d="M14 3v6h6"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
};
export function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}
export function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach((el) => { el.innerHTML = icon(el.dataset.icon, el.classList.contains('brand-logo') ? 22 : 18); });
}

// ---------- SQL syntax highlighting ----------
const KW = new Set(('select from where and or not in is null as on join inner left right full outer cross group by order having limit offset fetch first next rows row only with ties ' +
  'insert into values update set delete create table alter add column drop rename to modify default constraint primary key foreign references unique check ' +
  'comment comments distinct union all except intersect case when then else end between like ilike exists asc desc nulls last any some begin commit rollback ' +
  'truncate vacuum full index view sequence grant revoke cascade restrict if type using explain analyze returning over partition window lateral true false').split(' '));
const TYPES = new Set('numeric number varchar varchar2 char date timestamp integer int bigint smallint text boolean decimal serial interval'.split(' '));
const FN = new Set('count sum avg min max round coalesce to_char date_trunc extract upper lower length concat now current_date nullif greatest least row_number rank dense_rank format_type pg_get_constraintdef obj_description col_description to_regclass split_part string_agg json_agg'.split(' '));

export function highlight(sql) {
  const re = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*'?)|("(?:[^"]|"")*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_$]*)|(<>|<=|>=|!=|::|[=<>*+\-/%,;()|])/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(sql))) {
    out += esc(sql.slice(last, m.index));
    const [tok, cmt, str, ident, num, word, op] = m;
    if (cmt) out += `<span class="tok-cmt">${esc(tok)}</span>`;
    else if (str) out += `<span class="tok-str">${esc(tok)}</span>`;
    else if (ident) out += esc(tok);
    else if (num) out += `<span class="tok-num">${tok}</span>`;
    else if (word) {
      const lw = word.toLowerCase();
      if (KW.has(lw)) out += `<span class="tok-kw">${word}</span>`;
      else if (TYPES.has(lw)) out += `<span class="tok-type">${word}</span>`;
      else if (FN.has(lw) && sql[re.lastIndex] === '(') out += `<span class="tok-fn">${word}</span>`;
      else out += esc(word);
    } else if (op) out += `<span class="tok-op">${esc(op)}</span>`;
    last = re.lastIndex;
  }
  return out + esc(sql.slice(last));
}

export function codeBlock(sql, { copy = true } = {}) {
  const el = h(`<div class="code-wrap"><pre class="code">${highlight(sql)}</pre>${copy ? `<button class="btn sm copy" title="Copy SQL">${icon('copy', 14)}Copy</button>` : ''}</div>`);
  if (copy) el.querySelector('.copy').onclick = () => copyText(sql);
  return el;
}

export async function copyText(text, msg = 'Copied to clipboard') {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove(); toast(msg);
  }
}

// ---------- formatting ----------
const MONEY = /(fee|fees|salary|amount|collected|paid|revenue|total_salary|total_fees|payment_amount)/i;
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const isMoneyCol = (name) => MONEY.test(name) && !/_id$/i.test(name);
export const fmtNum = (v) => nf.format(v);
export const fmtMoney = (v, compact = false) => {
  if (compact && Math.abs(v) >= 100000) return '₹' + nf.format(Math.round(v / 1000) / 100) + 'L';
  if (compact && Math.abs(v) >= 1000) return '₹' + nf.format(Math.round(v / 100) / 10) + 'k';
  return (compact ? inr0 : inr).format(v);
};
export function fmtCell(name, v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isMoneyCol(name) ? fmtMoney(v) : (/_id$|^id$|year|attnum|position|port/i.test(name) ? String(v) : fmtNum(v));
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
export const prettyDate = (s) => {
  const d = new Date(s + (String(s).length === 10 ? 'T00:00:00' : ''));
  return isNaN(d) ? s : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
export const timeAgo = (t) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};

// ---------- storage ----------
export const store = {
  get(k, d) { try { const v = localStorage.getItem('cms-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cms-' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};

// ---------- toasts ----------
export function toast(msg, type = 'ok') {
  const el = h(`<div class="toast glass ${type}">${icon(type === 'ok' ? 'check' : 'alert')}<span>${esc(msg)}</span></div>`);
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2800);
}

// ---------- modal ----------
export function modal(contentEl) {
  const back = $('#modalBack');
  const box = $('#modal');
  box.innerHTML = '';
  box.appendChild(contentEl);
  back.classList.add('show');
  const close = () => { back.classList.remove('show'); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  back.onclick = (e) => { if (e.target === back) close(); };
  return close;
}

// ---------- tooltip ----------
const tip = () => $('#tooltip');
export function showTip(e, html) {
  const t = tip();
  t.innerHTML = html;
  t.classList.add('show');
  const x = Math.min(e.clientX + 14, window.innerWidth - t.offsetWidth - 10);
  t.style.left = x + 'px';
  t.style.top = (e.clientY - t.offsetHeight - 12) + 'px';
}
export const hideTip = () => tip().classList.remove('show');

export function download(filename, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
