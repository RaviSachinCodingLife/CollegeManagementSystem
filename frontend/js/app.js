// ---------------------------------------------------------------------
// College Management System  |  single page app
// ---------------------------------------------------------------------
import { $, $$, h, esc, api, icon, hydrateIcons, highlight, codeBlock, copyText, fmtMoney, fmtNum, prettyDate, timeAgo, store, toast, modal, download } from './util.js';
import { resultView, errorView, planView, barChart, areaChart, donut, dataGrid } from './components.js';

const state = { tasks: null, health: null, schema: null };

const VIEWS = {
  dashboard: { title: 'Dashboard', crumb: 'Overview', render: renderDashboard },
  tasks: { title: 'Project Tasks', crumb: 'SQL Mini Project', render: renderTasks },
  explorer: { title: 'Data Explorer', crumb: 'Database', render: renderExplorer },
  schema: { title: 'ER Diagram', crumb: 'Database', render: renderSchema },
  playground: { title: 'SQL Playground', crumb: 'Database', render: renderPlayground },
  setup: { title: 'Setup & Files', crumb: 'Admin', render: renderSetup },
};

// ============================ shell ============================
function route() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const key = VIEWS[name] ? name : 'dashboard';
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${key}`));
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === key));
  $('#pageTitle').textContent = VIEWS[key].title;
  $('#crumb').textContent = VIEWS[key].crumb;
  document.title = `${VIEWS[key].title} · College Management System`;
  $('#sidebar').classList.remove('open');
  VIEWS[key].render($(`#view-${key}`), rest.map(decodeURIComponent));
  window.scrollTo({ top: 0 });
}

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  store.set('theme', t);
  try { localStorage.setItem('cms-theme', t); } catch { /* ignore */ }
  $('#themeBtn').innerHTML = icon(t === 'light' ? 'moon' : 'sun');
}

async function refreshHealth() {
  try { state.health = await api('/api/health'); } catch (e) { state.health = { connected: false, error: e.message, backendDown: !!e.backendDown || e.status === 404 }; }
  const hl = state.health;
  $('#connDot').className = 'dot ' + (hl.connected ? (hl.ready ? 'ok' : 'warn') : 'bad');
  $('#connText').textContent = hl.connected ? (hl.ready ? 'Connected' : 'Connected · not set up') : (hl.backendDown ? 'Backend not running' : 'Disconnected');
  $('#connDb').textContent = hl.connected ? `${hl.user}@${hl.database}` : (hl.backendDown ? 'Run: python run.py' : (hl.error || 'Check DATABASE_URL'));
  return hl;
}

function notReadyCard() {
  const hl = state.health || {};
  return h(`<div class="card glass" style="text-align:center;padding:48px 24px">
    <div style="display:inline-grid;place-items:center;width:64px;height:64px;border-radius:20px;background:rgba(251,191,36,.12);border:1px solid rgba(251,191,36,.35);color:var(--warn);margin-bottom:14px">${icon('db', 28)}</div>
    <h2 style="margin:0 0 6px">${hl.connected ? 'The database is empty' : hl.backendDown ? 'Cannot reach the Python backend' : 'Cannot reach PostgreSQL'}</h2>
    <p class="muted" style="max-width:520px;margin:0 auto 18px">${hl.connected
      ? `Connected to <b>${esc(hl.database)}</b>, but the six project tables are not there yet. Build them with the schema and sample data in one click.`
      : hl.backendDown
        ? `${esc(hl.error || 'The backend did not answer.')}<br><br>In a terminal, from the project folder, run <code>python run.py</code>, then open <a href="http://127.0.0.1:8000" style="color:var(--accent)">http://127.0.0.1:8000</a>.`
        : `The API could not connect: <code>${esc(hl.error || 'unknown error')}</code>. Check <code>DATABASE_URL</code> in your <code>.env</code> file and that PostgreSQL is running.`}</p>
    <a class="btn primary" href="#/setup">${icon('settings', 16)}Open Setup</a></div>`);
}

// ============================ dashboard ============================
async function renderDashboard(root) {
  root.innerHTML = '<div class="kpis">' + '<div class="skeleton" style="height:130px"></div>'.repeat(4) + '</div><div class="skeleton" style="height:300px"></div>';
  let s;
  try { s = await api('/api/stats'); } catch (e) { root.innerHTML = ''; root.appendChild(notReadyCard()); return; }
  if (!s.ready) { root.innerHTML = ''; root.appendChild(notReadyCard()); return; }
  const t = s.totals;
  const kpi = (label, value, foot, ic, c) => `<div class="kpi glass" style="--kpi-c:${c}">
      <div class="ico" style="background:${c}22;color:${c};border:1px solid ${c}55">${icon(ic, 19)}</div>
      <div class="label">${label}</div><div class="value">${value}</div><div class="foot">${foot}</div></div>`;
  root.innerHTML = `
    <div class="hero glass">
      <div><h2>Welcome to the <span>College Management System</span></h2>
        <p>Every requirement from the SQL mini project (DDL, DML, SELECT, JOIN, subqueries and advanced SQL) running live on your PostgreSQL database${state.health?.database ? ` <code>${esc(state.health.database)}</code>` : ''}.</p></div>
      <div class="actions"><a class="btn primary" href="#/tasks">${icon('list', 16)}Browse ${countItems()} tasks</a><a class="btn" href="#/playground">${icon('terminal', 16)}Open playground</a></div>
    </div>
    <div class="kpis">
      ${kpi('Students', fmtNum(t.students), `${t.departments} departments`, 'users', '#22d3ee')}
      ${kpi('Courses', fmtNum(t.courses), `Avg fees ${fmtMoney(t.avg_fees, true)}`, 'book', '#a78bfa')}
      ${kpi('Faculty', fmtNum(t.faculty), `${t.enrollments} enrollments`, 'briefcase', '#f472b6')}
      ${kpi('Fees collected', fmtMoney(t.collected, true), `${t.payments} payments`, 'wallet', '#34d399')}
    </div>
    <div class="dash-grid">
      <div class="card glass span-7"><div class="card-title"><h3>Monthly fee collection</h3><span class="sub">Task 6.4</span></div><div id="c-monthly"></div></div>
      <div class="card glass span-5"><div class="card-title"><h3>Payment modes</h3><span class="sub">by amount</span></div><div id="c-modes"></div></div>
      <div class="card glass span-6"><div class="card-title"><h3>Students per department</h3><span class="sub">Task 6.1</span></div><div id="c-dept"></div></div>
      <div class="card glass span-6"><div class="card-title"><h3>Most popular courses</h3><span class="sub">enrollments</span></div><div id="c-courses"></div></div>
      <div class="card glass span-4"><div class="card-title"><h3>Enrollment status</h3></div><div id="c-status"></div></div>
      <div class="card glass span-4"><div class="card-title"><h3>Faculty salary by department</h3></div><div id="c-salary"></div></div>
      <div class="card glass span-4"><div class="card-title"><h3>Recent payments</h3><a class="btn sm ghost" href="#/explorer/payment">View all</a></div><div id="c-recent"></div></div>
    </div>`;
  $('#c-monthly', root).appendChild(areaChart(s.monthly, { money: true }));
  $('#c-modes', root).appendChild(donut(s.modes, { money: true, center: 'collected' }));
  $('#c-dept', root).appendChild(barChart(s.byDept));
  $('#c-courses', root).appendChild(barChart(s.topCourses));
  $('#c-status', root).appendChild(donut(s.status, { center: 'enrollments' }));
  $('#c-salary', root).appendChild(barChart(s.salary, { money: true }));
  $('#c-recent', root).innerHTML = s.recent.map((p) => `<div class="list-row"><div class="avatar">${esc(p.student_name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</div>
      <div class="grow"><div class="t1">${esc(p.student_name)}</div><div class="t2">${esc(prettyDate(p.payment_date))} · ${esc(p.payment_mode)}</div></div>
      <div class="amount">${esc(fmtMoney(p.amount, true))}</div></div>`).join('');
}

// ============================ tasks ============================
const countItems = () => (state.tasks || []).reduce((n, t) => n + t.items.length, 0);
const doneSet = () => new Set(store.get('done', []));
function markDone(id) { const d = doneSet(); d.add(id); store.set('done', [...d]); }

async function loadTasks() {
  if (!state.tasks) state.tasks = await api('/api/tasks');
  $('#navTaskCount').textContent = countItems();
  return state.tasks;
}

async function renderTasks(root, [taskId, itemId]) {
  const tasks = await loadTasks();
  const task = tasks.find((t) => t.id === taskId) || tasks.find((t) => t.id === store.get('lastTask')) || tasks[2];
  store.set('lastTask', task.id);
  const item = task.items.find((i) => i.id === itemId) || task.items[0];
  const done = doneSet();

  root.innerHTML = '';
  const tabs = h('<div class="tasks-tabs"></div>');
  tasks.forEach((t) => {
    const n = t.items.filter((i) => done.has(i.id)).length;
    const b = h(`<button class="task-tab glass ${t.id === task.id ? 'active' : ''}"><span class="num">${t.number}</span>
      <span style="flex:1;min-width:0"><div class="tt">${esc(t.title)}</div><div class="ts">${t.items.length} items · ${n} run</div>
      <div class="prog"><i style="width:${(n / t.items.length) * 100}%"></i></div></span></button>`);
    b.onclick = () => (location.hash = `#/tasks/${t.id}`);
    tabs.appendChild(b);
  });
  root.appendChild(tabs);

  const split = h('<div class="split"></div>');
  const list = h(`<div class="item-list glass"><div class="search">${icon('search', 15)}<input class="input" placeholder="Search ${task.items.length} items in Task ${task.number}…"></div><div class="items"></div></div>`);
  const detail = h('<div class="detail glass"></div>');
  split.append(list, detail);
  root.appendChild(split);

  const drawList = (filter = '') => {
    const box = $('.items', list);
    box.innerHTML = '';
    let section = null;
    task.items.filter((i) => !filter || `${i.id} ${i.title} ${i.sql}`.toLowerCase().includes(filter.toLowerCase())).forEach((i) => {
      if (i.section && i.section !== section) { section = i.section; box.appendChild(h(`<div class="section-label">${esc(section)}</div>`)); }
      const el = h(`<div class="item ${i.id === item.id ? 'active' : ''} ${doneSet().has(i.id) ? 'done' : ''}" data-id="${i.id}" tabindex="0">
        <span class="id">${i.id}</span><span class="name">${esc(i.title)}</span><span class="tick">${icon('check', 12)}</span></div>`);
      el.onclick = () => (location.hash = `#/tasks/${task.id}/${i.id}`);
      el.onkeydown = (e) => { if (e.key === 'Enter') el.click(); };
      attachPeek(el, i, task);
      box.appendChild(el);
    });
    if (!box.children.length) box.appendChild(h('<div class="muted" style="padding:16px">No matching items</div>'));
  };
  drawList();
  $('input', list).oninput = (e) => drawList(e.target.value);
  $('.item.active', list)?.scrollIntoView({ block: 'nearest' });

  // keyboard navigation through items
  root.onkeydown = (e) => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key) || e.target.tagName === 'INPUT') return;
    const idx = task.items.findIndex((i) => i.id === item.id);
    const next = task.items[idx + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) { e.preventDefault(); location.hash = `#/tasks/${task.id}/${next.id}`; }
  };

  renderItemDetail(detail, task, item);
}

function attachPeek(el, item, task) {
  const peek = $('#peek');
  el.onmouseenter = () => {
    if (window.matchMedia('(max-width: 900px)').matches) return;
    const r = el.getBoundingClientRect();
    peek.innerHTML = `<div class="lbl">${task.kind === 'select' ? 'Query preview' : 'Statement preview'} · ${item.id}</div><pre class="code">${highlight(item.sql)}</pre>`;
    peek.style.left = Math.min(r.right + 12, window.innerWidth - 440) + 'px';
    peek.style.top = Math.max(12, Math.min(r.top - 10, window.innerHeight - 260)) + 'px';
    peek.classList.add('show');
  };
  el.onmouseleave = () => peek.classList.remove('show');
  el.addEventListener('click', () => peek.classList.remove('show'));
}

async function renderItemDetail(root, task, item) {
  const isSelect = task.kind === 'select';
  const idx = task.items.indexOf(item);
  root.innerHTML = `
    <div class="detail-head">
      <div><span class="badge cyan">Task ${task.number} · ${esc(item.id)}</span>${item.section ? ` <span class="badge">${esc(item.section)}</span>` : ''}<h2>${esc(item.title)}</h2></div>
      <div class="acts">
        <button class="btn sm icon" data-a="prev" ${idx === 0 ? 'disabled' : ''} title="Previous (↑)">‹</button>
        <button class="btn sm icon" data-a="next" ${idx === task.items.length - 1 ? 'disabled' : ''} title="Next (↓)">›</button>
        <button class="btn sm" data-a="pg">${icon('terminal', 14)}Open in playground</button>
        <button class="btn sm primary" data-a="run">${icon('play', 13)}${isSelect ? 'Run query' : 'Verify'}</button>
      </div>
    </div>
    <div class="sub-h">${isSelect ? 'SQL query' : task.kind === 'ddl' ? 'DDL statement (PostgreSQL)' : 'DML statement'}</div>
    <div class="code-slot"></div>
    ${item.note ? `<div class="note">${icon('info')}<div>${esc(item.note)}</div></div>` : ''}
    ${!isSelect ? `<div class="sub-h">${icon('check', 13)}Verification query: proves the step was applied</div><div class="verify-slot"></div>` : ''}
    <div class="sub-h">${icon('eye', 13)}Live result preview</div>
    <div class="result-slot"><div class="skeleton"></div></div>`;
  $('.code-slot', root).appendChild(codeBlock(item.sql));
  if (!isSelect) $('.verify-slot', root).appendChild(codeBlock(item.verify));
  const go = (d) => (location.hash = `#/tasks/${task.id}/${task.items[idx + d].id}`);
  $('[data-a="prev"]', root).onclick = () => go(-1);
  $('[data-a="next"]', root).onclick = () => go(1);
  $('[data-a="pg"]', root).onclick = () => { store.set('editor', isSelect ? item.sql : item.verify); location.hash = '#/playground'; };
  const run = async () => {
    const slot = $('.result-slot', root);
    slot.innerHTML = '<div class="skeleton"></div>';
    try {
      const r = await api(`/api/tasks/${encodeURIComponent(item.id)}/run`, { method: 'POST' });
      slot.innerHTML = '';
      const last = r.results[r.results.length - 1];
      slot.appendChild(resultView(last, { filename: `task-${item.id}` }));
      markDone(item.id);
      $(`.item[data-id="${CSS.escape(item.id)}"]`)?.classList.add('done');
    } catch (e) {
      slot.innerHTML = '';
      slot.appendChild(errorView(e, isSelect ? item.sql : item.verify));
      if (state.health && !state.health.ready) slot.appendChild(h(`<div class="note warn">${icon('alert')}<div>The project tables are missing. <a href="#/setup" style="color:var(--accent)">Run the setup</a> first.</div></div>`));
    }
  };
  $('[data-a="run"]', root).onclick = run;
  run();
}

// ============================ explorer ============================
async function renderExplorer(root, [name]) {
  root.innerHTML = '<div class="split"><div class="skeleton" style="height:400px"></div><div class="skeleton" style="height:400px"></div></div>';
  let tables;
  try { tables = await api('/api/tables'); } catch (e) { root.innerHTML = ''; root.appendChild(errorView(e)); return; }
  if (!tables.length) { root.innerHTML = ''; root.appendChild(notReadyCard()); return; }
  const order = ['department', 'student', 'course', 'faculty', 'enrollment', 'payment'];
  tables.sort((a, b) => (order.indexOf(a.name) + 1 || 99) - (order.indexOf(b.name) + 1 || 99) || a.name.localeCompare(b.name));
  const current = tables.find((t) => t.name === name) || tables[0];
  root.innerHTML = '';
  const split = h('<div class="split"></div>');
  const list = h(`<div class="tbl-list glass"><div class="section-label">Tables in schema · ${tables.length}</div></div>`);
  tables.forEach((t) => {
    const el = h(`<div class="tbl ${t.name === current.name ? 'active' : ''}"><span class="ti">${icon(t.core ? 'table' : 'layers', 16)}</span>
      <span style="min-width:0"><div class="tn">${esc(t.name)}</div><div class="tm">${t.column_count} columns${t.core ? '' : ' · extra'}</div></span><span class="tr">${fmtNum(t.rows)}</span></div>`);
    el.onclick = () => (location.hash = `#/explorer/${encodeURIComponent(t.name)}`);
    list.appendChild(el);
  });
  const detail = h('<div class="detail glass"></div>');
  split.append(list, detail);
  root.appendChild(split);
  tableDetail(detail, current.name);
}

async function tableDetail(root, name) {
  const st = { limit: 25, offset: 0, sort: '', dir: 'asc', q: '', tab: store.get('explorerTab', 'data') };
  let data;
  const load = async () => {
    const qs = new URLSearchParams({ limit: st.limit, offset: st.offset, sort: st.sort, dir: st.dir, q: st.q });
    data = await api(`/api/tables/${encodeURIComponent(name)}?${qs}`);
    st.sort = data.data.sort;
  };
  try { await load(); } catch (e) { root.innerHTML = ''; root.appendChild(errorView(e)); return; }

  root.innerHTML = `<div class="detail-head"><div><span class="badge cyan">${icon('table', 12)}table</span>
      <h2 class="mono">${esc(name)}</h2><div class="muted" style="margin-top:4px">${esc(data.comment || 'No table comment')}</div></div>
      <div class="acts"><span class="badge">${fmtNum(data.rows)} rows</span><span class="badge">${data.columns.length} columns</span><span class="badge">${data.constraints.length} constraints</span>
      <button class="btn sm" data-a="pg">${icon('terminal', 14)}Query</button></div></div>
    <div class="tabs"><button data-t="data">${icon('table', 14)}Data</button><button data-t="structure">${icon('layers', 14)}Structure</button><button data-t="constraints">${icon('key', 14)}Constraints</button><button data-t="ddl">${icon('file', 14)}DDL</button></div>
    <div class="tab-body"></div>`;
  $('[data-a="pg"]', root).onclick = () => { store.set('editor', `SELECT *\nFROM ${name}\nLIMIT 50;`); location.hash = '#/playground'; };
  const body = $('.tab-body', root);

  const drawData = () => {
    body.innerHTML = '';
    const bar = h(`<div class="result-bar"><div class="search" style="width:260px">${icon('search', 14)}<input class="input" placeholder="Search every column…" value="${esc(st.q)}"></div>
      <select class="input" style="width:auto">${[10, 25, 50, 100].map((n) => `<option ${n === st.limit ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <div class="spacer"></div><button class="btn sm" data-a="csv">${icon('download', 14)}CSV (this page)</button></div>`);
    body.appendChild(bar);
    const types = Object.fromEntries(data.columns.map((c) => [c.name, c.type]));
    body.appendChild(dataGrid(data.data.fields, data.data.rows, {
      types, offset: st.offset, filter: st.q, serverFilter: true,
      serverSort: { sort: st.sort, dir: st.dir, onSort: async (col) => { st.dir = st.sort === col && st.dir === 'asc' ? 'desc' : 'asc'; st.sort = col; await load(); drawData(); } },
    }));
    const total = data.data.total;
    const pages = Math.max(1, Math.ceil(total / st.limit));
    const page = Math.floor(st.offset / st.limit) + 1;
    const pager = h(`<div class="pager"><span>${total ? `${st.offset + 1}–${Math.min(st.offset + st.limit, total)} of ${fmtNum(total)}` : 'No rows'}</span>
      <button class="btn sm" data-p="-1" ${page <= 1 ? 'disabled' : ''}>‹ Prev</button><span>Page ${page} / ${pages}</span><button class="btn sm" data-p="1" ${page >= pages ? 'disabled' : ''}>Next ›</button></div>`);
    body.appendChild(pager);
    body.appendChild(h('<div class="sub-h">Equivalent SQL</div>'));
    body.appendChild(codeBlock(data.sql));
    pager.querySelectorAll('[data-p]').forEach((b) => (b.onclick = async () => { st.offset += Number(b.dataset.p) * st.limit; await load(); drawData(); }));
    let timer;
    $('input', bar).oninput = (e) => { clearTimeout(timer); timer = setTimeout(async () => { st.q = e.target.value; st.offset = 0; await load(); drawData(); $('input', body).focus(); const v = $('input', body); v.setSelectionRange(v.value.length, v.value.length); }, 250); };
    $('select', bar).onchange = async (e) => { st.limit = Number(e.target.value); st.offset = 0; await load(); drawData(); };
    $('[data-a="csv"]', bar).onclick = () => {
      const f = data.data.fields;
      const csv = [f.map((x) => x.name).join(','), ...data.data.rows.map((r) => f.map((x) => JSON.stringify(r[x.name] ?? '')).join(','))].join('\n');
      download(`${name}.csv`, csv, 'text/csv');
    };
  };

  const drawStructure = () => {
    body.innerHTML = '<div class="col-cards"></div>';
    data.columns.forEach((c) => {
      const tags = [c.primary_key && '<span class="badge write">PK</span>', c.foreign_key && `<span class="badge cyan">FK → ${esc(c.foreign_key)}</span>`, c.unique && '<span class="badge ddl">UNIQUE</span>', c.not_null && '<span class="badge">NOT NULL</span>', c.default_value && `<span class="badge ok">DEFAULT ${esc(c.default_value)}</span>`].filter(Boolean).join('');
      $('.col-cards', body).appendChild(h(`<div class="col-card"><div class="cn">${c.primary_key ? icon('key', 13) : ''}${esc(c.name)}</div><div class="ct">${esc(c.type)}</div>
        ${c.comment ? `<div class="cc">${esc(c.comment)}</div>` : ''}<div class="tags">${tags}</div></div>`));
    });
  };

  const drawConstraints = () => {
    body.innerHTML = '';
    if (!data.constraints.length) { body.appendChild(h('<div class="empty">No constraints on this table</div>')); return; }
    body.appendChild(dataGrid([{ name: 'name' }, { name: 'type' }, { name: 'columns' }, { name: 'definition' }],
      data.constraints.map((c) => ({ ...c, columns: c.columns.join(', ') }))));
  };

  const drawDDL = () => {
    const cols = data.columns.map((c) => `    ${c.name.padEnd(16)} ${c.type}${c.not_null && !c.primary_key ? ' NOT NULL' : ''}${c.default_value ? ` DEFAULT ${c.default_value}` : ''}`);
    const cons = data.constraints.filter((c) => c.type !== 'NOT NULL').map((c) => `    CONSTRAINT ${c.name} ${c.definition}`);
    let ddl = `CREATE TABLE ${name} (\n${[...cols, ...cons].join(',\n')}\n);`;
    if (data.comment) ddl += `\n\nCOMMENT ON TABLE ${name} IS '${data.comment.replace(/'/g, "''")}';`;
    data.columns.filter((c) => c.comment).forEach((c) => { ddl += `\nCOMMENT ON COLUMN ${name}.${c.name} IS '${c.comment.replace(/'/g, "''")}';`; });
    body.innerHTML = '<div class="note">' + icon('info') + '<div>Reconstructed from the PostgreSQL catalog.</div></div>';
    body.appendChild(codeBlock(ddl));
  };

  const tabs = { data: drawData, structure: drawStructure, constraints: drawConstraints, ddl: drawDDL };
  const show = (t) => { st.tab = t; store.set('explorerTab', t); $$('.tabs button', root).forEach((b) => b.classList.toggle('on', b.dataset.t === t)); tabs[t](); };
  $$('.tabs button', root).forEach((b) => (b.onclick = () => show(b.dataset.t)));
  show(tabs[st.tab] ? st.tab : 'data');
}

// ============================ ER diagram ============================
const ER_POS = {
  department: [40, 230], faculty: [40, 470], student: [360, 30], course: [360, 360],
  payment: [690, 20], enrollment: [690, 260], student_archive: [1010, 20],
};
async function renderSchema(root) {
  root.innerHTML = '<div class="skeleton" style="height:600px"></div>';
  let schema;
  try { schema = await api('/api/schema'); } catch (e) { root.innerHTML = ''; root.appendChild(errorView(e)); return; }
  if (!schema.length) { root.innerHTML = ''; root.appendChild(notReadyCard()); return; }
  const saved = store.get('erPos', {});
  const BW = 250; const HH = 34; const RH = 22;
  let extra = 0;
  schema.forEach((t) => {
    const p = saved[t.name] || ER_POS[t.name] || [1010, 20 + (extra++ + 1) * 240];
    t.x = p[0]; t.y = p[1]; t.h = HH + t.columns.length * RH + 10;
  });
  const byName = Object.fromEntries(schema.map((t) => [t.name, t]));
  const links = [];
  schema.forEach((t) => t.constraints.filter((c) => c.type === 'FOREIGN KEY' && byName[c.references_table]).forEach((c) => {
    links.push({ from: t.name, col: c.columns[0], to: c.references_table, name: c.name });
  }));

  root.innerHTML = `<div class="er-wrap glass">
    <div class="er-toolbar"><button class="btn sm" data-a="fit">${icon('maximize', 14)}Fit</button><button class="btn sm" data-a="reset">${icon('refresh', 14)}Reset layout</button><button class="btn sm" data-a="svg">${icon('download', 14)}SVG</button></div>
    <svg class="er-canvas" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="erHead" x1="0" x2="1"><stop offset="0" stop-color="#0891b2"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>
      <marker id="erArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#a78bfa"/></marker>
      <marker id="erDot" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6"><circle cx="5" cy="5" r="4" fill="#22d3ee"/></marker>
    </defs><g class="vp"><g class="links"></g><g class="boxes"></g></g></svg>
    <div class="er-legend"><span>${icon('key', 12)} primary key</span><span style="color:var(--accent)">● foreign key column</span><span>Drag tables to rearrange · scroll to zoom · drag background to pan</span></div></div>`;
  const svg = $('.er-canvas', root);
  const vp = $('.vp', svg);
  const gLinks = $('.links', svg);
  const gBoxes = $('.boxes', svg);
  let view = { x: 0, y: 0, k: 1 };
  const applyView = () => vp.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`);

  const colY = (t, col) => t.y + HH + (Math.max(0, t.columns.findIndex((c) => c.name === col)) + 0.5) * RH + 4;
  const drawLinks = () => {
    gLinks.innerHTML = links.map((l, i) => {
      const a = byName[l.from]; const b = byName[l.to];
      const pkCol = b.columns.find((c) => c.primary_key)?.name;
      const y1 = colY(a, l.col); const y2 = colY(b, pkCol);
      const aRight = a.x + BW; const bRight = b.x + BW;
      let x1, x2, c1, c2;
      if (aRight < b.x) { x1 = aRight; x2 = b.x; } else if (bRight < a.x) { x1 = a.x; x2 = bRight; } else { x1 = a.x; x2 = b.x; }
      const dx = Math.max(40, Math.abs(x2 - x1) / 2);
      c1 = x1 + (x1 === a.x ? -dx : dx); c2 = x2 + (x2 === b.x ? -dx : dx);
      return `<path class="er-link" data-i="${i}" d="M${x1},${y1} C${c1},${y1} ${c2},${y2} ${x2},${y2}" marker-start="url(#erDot)" marker-end="url(#erArrow)"><title>${esc(l.name)}: ${esc(l.from)}.${esc(l.col)} → ${esc(l.to)}.${esc(pkCol)}</title></path>`;
    }).join('');
  };
  const drawBoxes = () => {
    gBoxes.innerHTML = schema.map((t) => `<g class="er-box" data-t="${esc(t.name)}" transform="translate(${t.x},${t.y})">
      <rect class="body" width="${BW}" height="${t.h}" rx="12"/>
      <path d="M0,12 a12,12 0 0 1 12,-12 h${BW - 24} a12,12 0 0 1 12,12 v${HH - 12} h-${BW} z" fill="url(#erHead)"/>
      <text class="title" x="14" y="22">${esc(t.name)}</text><text class="title" x="${BW - 14}" y="22" text-anchor="end" style="font-weight:400;opacity:.8;font-size:10.5px">${fmtNum(t.rows)} rows</text>
      ${t.columns.map((c, i) => `<text x="14" y="${HH + (i + 1) * RH - 4}" class="${c.primary_key ? 'pk' : c.foreign_key ? 'fk' : ''}">${c.primary_key ? '🔑 ' : c.foreign_key ? '● ' : '   '}${esc(c.name)}</text>
        <text class="type" x="${BW - 14}" y="${HH + (i + 1) * RH - 4}" text-anchor="end">${esc(c.type.replace('character varying', 'varchar'))}${c.not_null && !c.primary_key ? ' !' : ''}</text>`).join('')}
    </g>`).join('');
    $$('.er-box', gBoxes).forEach((g) => {
      const t = byName[g.dataset.t];
      g.onmouseenter = () => { g.classList.add('hl'); $$('.er-link', gLinks).forEach((p) => { const l = links[p.dataset.i]; if (l.from === t.name || l.to === t.name) p.classList.add('hl'); }); };
      g.onmouseleave = () => { g.classList.remove('hl'); $$('.er-link.hl', gLinks).forEach((p) => p.classList.remove('hl')); };
      g.onpointerdown = (e) => {
        e.stopPropagation(); g.setPointerCapture(e.pointerId);
        const sx = e.clientX; const sy = e.clientY; const ox = t.x; const oy = t.y;
        g.onpointermove = (m) => { t.x = ox + (m.clientX - sx) / view.k; t.y = oy + (m.clientY - sy) / view.k; g.setAttribute('transform', `translate(${t.x},${t.y})`); drawLinks(); };
        g.onpointerup = () => { g.onpointermove = null; const pos = store.get('erPos', {}); pos[t.name] = [Math.round(t.x), Math.round(t.y)]; store.set('erPos', pos); };
      };
      g.ondblclick = () => (location.hash = `#/explorer/${encodeURIComponent(t.name)}`);
    });
  };
  const fit = () => {
    const minX = Math.min(...schema.map((t) => t.x)) - 30; const minY = Math.min(...schema.map((t) => t.y)) - 30;
    const maxX = Math.max(...schema.map((t) => t.x + BW)) + 30; const maxY = Math.max(...schema.map((t) => t.y + t.h)) + 50;
    const r = svg.getBoundingClientRect();
    const k = Math.min(r.width / (maxX - minX), r.height / (maxY - minY), 1.4);
    view = { k, x: (r.width - (maxX - minX) * k) / 2 - minX * k, y: (r.height - (maxY - minY) * k) / 2 - minY * k };
    applyView();
  };
  svg.onpointerdown = (e) => {
    svg.classList.add('dragging'); svg.setPointerCapture(e.pointerId);
    const sx = e.clientX - view.x; const sy = e.clientY - view.y;
    svg.onpointermove = (m) => { view.x = m.clientX - sx; view.y = m.clientY - sy; applyView(); };
    svg.onpointerup = () => { svg.onpointermove = null; svg.classList.remove('dragging'); };
  };
  svg.onwheel = (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(); const mx = e.clientX - r.left; const my = e.clientY - r.top;
    const k = Math.min(2.5, Math.max(0.3, view.k * (e.deltaY < 0 ? 1.1 : 0.9)));
    view.x = mx - ((mx - view.x) * k) / view.k; view.y = my - ((my - view.y) * k) / view.k; view.k = k; applyView();
  };
  $('[data-a="fit"]', root).onclick = fit;
  $('[data-a="reset"]', root).onclick = () => { store.set('erPos', {}); renderSchema(root); };
  $('[data-a="svg"]', root).onclick = () => {
    const clone = svg.cloneNode(true);
    const css = `text{font-family:monospace;font-size:11.5px;fill:#334}.title{fill:#fff;font-weight:700}.type{fill:#889}.pk{fill:#b45309}.fk{fill:#0e7490}.body{fill:#fff;stroke:#c7cbe6}.er-link{fill:none;stroke:#7c3aed;stroke-width:1.6}`;
    clone.insertAdjacentHTML('afterbegin', `<style>${css}</style>`);
    download('college-er-diagram.svg', clone.outerHTML, 'image/svg+xml');
  };
  drawBoxes(); drawLinks(); requestAnimationFrame(fit);
}

// ============================ playground ============================
const SNIPPETS = [
  ['Students with department', 'SELECT s.student_id, s.student_name, d.dept_name, s.email\nFROM student s\nJOIN department d ON d.dept_id = s.dept_id\nORDER BY s.student_id;'],
  ['Fees due per student', `SELECT s.student_name,\n       SUM(c.fees)                          AS total_fees,\n       COALESCE(p.paid, 0)                  AS paid,\n       SUM(c.fees) - COALESCE(p.paid, 0)    AS balance\nFROM student s\nJOIN enrollment e ON e.student_id = s.student_id AND e.status <> 'Dropped'\nJOIN course c     ON c.course_id  = e.course_id\nLEFT JOIN (SELECT student_id, SUM(amount) AS paid FROM payment GROUP BY student_id) p\n       ON p.student_id = s.student_id\nGROUP BY s.student_name, p.paid\nORDER BY balance DESC;`],
  ['Rank faculty by salary (window)', 'SELECT full_name, dept_id, salary,\n       RANK() OVER (ORDER BY salary DESC)                       AS overall_rank,\n       RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)  AS dept_rank\nFROM faculty\nORDER BY overall_rank;'],
  ['Preview: insert a student', "-- Click Preview to dry-run this. Nothing is saved.\nINSERT INTO student (student_id, student_name, gender, dob, email, dept_id)\nVALUES (119, 'Riya Kapoor', 'Female', DATE '2004-09-14', 'riya.kapoor@college.edu', 1)\nRETURNING *;"],
  ['Preview: 10% fee hike', "-- Dry-run shows the new fees, then everything is rolled back.\nUPDATE course\nSET fees = fees * 1.10\nWHERE dept_id = 1\nRETURNING course_id, course_name, fees;"],
  ['Test the CHECK constraint', '-- Fees must be greater than zero, so this fails\nINSERT INTO course VALUES (299, \'Free Course\', 1, 0, 1);'],
  ['Test the UNIQUE constraint', "-- Email must be unique, so this fails\nINSERT INTO student (student_id, student_name, email, dept_id)\nVALUES (150, 'Copy Cat', 'aarav.sharma@college.edu', 1);"],
];

async function renderPlayground(root) {
  if (root.dataset.ready) { refreshSchemaTree(root); return; }
  root.dataset.ready = '1';
  root.innerHTML = `<div class="pg-grid">
    <div style="min-width:0">
      <div class="editor-card glass">
        <div class="editor-bar">
          <button class="btn primary" data-a="run" title="Ctrl+Enter">${icon('play', 13)}Run <kbd>Ctrl ↵</kbd></button>
          <button class="btn violet" data-a="preview" title="Ctrl+Shift+Enter">${icon('eye', 15)}Preview (dry run)</button>
          <button class="btn" data-a="explain">${icon('zap', 15)}Explain</button>
          <div class="spacer"></div>
          <select class="input" data-a="snip" style="width:200px"><option value="">Insert a sample…</option>${SNIPPETS.map((s, i) => `<option value="${i}">${esc(s[0])}</option>`).join('')}</select>
          <button class="btn icon" data-a="copy" title="Copy SQL">${icon('copy', 15)}</button>
          <button class="btn icon" data-a="clear" title="Clear">${icon('trash', 15)}</button>
        </div>
        <div class="editor"><div class="gutter">1</div><div class="area"><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="SQL editor"></textarea></div></div>
        <div class="analysis"><span class="muted">Type SQL above. Each statement is analysed before it runs.</span></div>
      </div>
      <div class="out" style="margin-top:16px"></div>
    </div>
    <div>
      <div class="side-card glass"><div class="card-title"><h3>Schema</h3><button class="btn sm ghost icon" data-a="reload" title="Reload">${icon('refresh', 14)}</button></div><div class="schema-tree"></div></div>
      <div class="side-card glass"><div class="card-title"><h3>History</h3><button class="btn sm ghost" data-a="clearhist">Clear</button></div><div class="history"></div></div>
    </div></div>`;

  const ta = $('textarea', root); const pre = $('.editor pre', root); const gutter = $('.gutter', root);
  const out = $('.out', root); const analysisEl = $('.analysis', root);
  const sync = () => {
    pre.innerHTML = highlight(ta.value) + '\n';
    gutter.textContent = ta.value.split('\n').map((_, i) => i + 1).join('\n');
    ta.style.height = 'auto'; ta.style.height = Math.max(260, ta.scrollHeight) + 'px';
    ta.style.width = 'auto'; ta.style.width = Math.max(ta.parentElement.clientWidth, ta.scrollWidth) + 'px';
    store.set('editor', ta.value);
  };
  let analyseTimer;
  const analyse = () => {
    clearTimeout(analyseTimer);
    analyseTimer = setTimeout(async () => {
      if (!ta.value.trim()) { analysisEl.innerHTML = '<span class="muted">Editor is empty.</span>'; return; }
      try {
        const r = await api('/api/query', { body: { sql: ta.value, mode: 'analyze' } });
        analysisEl.innerHTML = `<span class="muted">${r.analysis.length} statement${r.analysis.length === 1 ? '' : 's'}:</span>` + r.analysis.map((a) =>
          `<span class="badge ${a.destructive ? 'danger' : a.kind}" title="${esc(a.warnings.join(' '))}">${a.destructive ? icon('alert', 11) : ''}${esc(a.command)} · ${a.kind === 'read' ? 'read only' : a.kind === 'write' ? 'changes data' : a.kind === 'ddl' ? 'changes structure' : a.kind}</span>`).join('') +
          (r.changesData ? `<span class="muted" style="margin-left:auto">Run asks for confirmation after a preview</span>` : `<span class="muted" style="margin-left:auto">Safe to run</span>`);
      } catch { /* ignore */ }
    }, 350);
  };
  ta.value = store.get('editor', SNIPPETS[0][1]);
  ta.addEventListener('input', () => { sync(); analyse(); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.shiftKey ? doPreview() : doRun(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = ta.selectionStart; const en = ta.selectionEnd;
      ta.setRangeText('  ', s, en, 'end'); sync();
    }
  });

  const getSQL = () => {
    const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
    return sel.trim() ? sel : ta.value;
  };
  const busy = (label) => { out.innerHTML = `<div class="card glass" style="display:flex;gap:12px;align-items:center"><span class="spin" style="color:var(--accent)"></span>${esc(label)}</div>`; };
  const addHistory = (sql, ok) => {
    const hist = store.get('history', []).filter((x) => x.sql !== sql);
    hist.unshift({ sql, ok, t: Date.now() });
    store.set('history', hist.slice(0, 30));
    drawHistory();
  };
  const showResults = (results, banner) => {
    out.innerHTML = '';
    if (banner) out.appendChild(banner);
    if (!results.length) return;
    const tabs = h('<div class="result-tabs"></div>');
    const slot = h('<div></div>');
    const pick = (i) => {
      $$('button', tabs).forEach((b, j) => b.classList.toggle('primary', i === j));
      slot.innerHTML = '';
      if (results.length > 1) slot.appendChild(codeBlock(results[i].sql, { copy: false }));
      slot.appendChild(resultView(results[i], { filename: 'query-result' }));
    };
    if (results.length > 1) {
      results.forEach((r, i) => { const b = h(`<button class="btn sm">${i + 1}. ${esc(r.command || r.kind)}${r.fields.length ? ` · ${r.totalRows} rows` : ''}</button>`); b.onclick = () => pick(i); tabs.appendChild(b); });
      out.appendChild(tabs);
    }
    out.appendChild(slot);
    pick(results.length - 1);
  };

  const changesView = (changes) => {
    if (!changes.length) return h(`<div class="note ok">${icon('check')}<div>No table, column or row-count changes. The SQL is read only, or it changes values without adding or removing rows.</div></div>`);
    const el = h('<div class="diff"></div>');
    changes.forEach((c) => {
      let html = '';
      if (c.type === 'rows') html = `<span class="badge write">rows</span><span class="tname">${esc(c.table)}</span><span class="muted">${fmtNum(c.before)} → ${fmtNum(c.after)}</span><span class="delta ${c.delta > 0 ? 'pos' : 'neg'}">${c.delta > 0 ? '+' : ''}${c.delta}</span>`;
      if (c.type === 'columns') html = `<span class="badge ddl">columns</span><span class="tname">${esc(c.table)}</span>${c.added.map((x) => `<span class="badge ok">+ ${esc(x)}</span>`).join('')}${c.removed.map((x) => `<span class="badge danger">− ${esc(x)}</span>`).join('')}`;
      if (c.type === 'created') html = `<span class="badge ok">new table</span><span class="tname">${esc(c.table)}</span><span class="muted">${esc(c.detail)}</span>`;
      if (c.type === 'dropped') html = `<span class="badge danger">dropped</span><span class="tname">${esc(c.table)}</span><span class="muted">${esc(c.detail)}</span>`;
      el.appendChild(h(`<div class="diff-row">${html}</div>`));
    });
    return el;
  };

  async function doPreview() {
    const sql = getSQL();
    if (!sql.trim()) return;
    busy('Dry-running inside a transaction…');
    try {
      const r = await api('/api/query', { body: { sql, mode: 'preview' } });
      const banner = h(`<div class="card glass" style="margin-bottom:14px"><div class="card-title"><h3>${icon('eye', 16)} Preview: what this SQL would do</h3><span class="badge ok">${icon('refresh', 11)}rolled back, nothing saved</span></div></div>`);
      const warn = r.analysis.filter((a) => a.destructive);
      if (warn.length) banner.appendChild(h(`<div class="note warn">${icon('alert')}<div>${warn.flatMap((a) => a.warnings).map(esc).join('<br>')}</div></div>`));
      const affected = r.results.filter((x) => x.kind === 'write' || x.kind === 'ddl');
      if (affected.length) banner.appendChild(h(`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${affected.map((x) => `<span class="badge ${x.kind}">${esc(x.command)}${x.rowCount != null ? ` would affect ${x.rowCount} row${x.rowCount === 1 ? '' : 's'}` : ' would succeed'}</span>`).join('')}</div>`));
      banner.appendChild(changesView(r.changes));
      if (r.analysis.some((a) => a.kind !== 'read')) {
        const apply = h(`<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="btn primary">${icon('check', 15)}Apply these changes</button></div>`);
        $('button', apply).onclick = () => doRun(true, sql);
        banner.appendChild(apply);
      }
      showResults(r.results, banner);
    } catch (e) { out.innerHTML = ''; out.appendChild(errorView(e, sql)); if (e.data?.previewFailed) out.prepend(h(`<div class="note warn">${icon('info')}<div>The dry run stopped at an error, so running it for real would fail the same way. Nothing was changed.</div></div>`)); }
  }

  async function doRun(confirmed = false, sqlArg) {
    const sql = sqlArg || getSQL();
    if (!sql.trim()) return;
    busy('Running…');
    try {
      const r = await api('/api/query', { body: { sql, mode: 'run', confirmed } });
      addHistory(sql, true);
      const changed = r.analysis.some((a) => a.kind !== 'read');
      showResults(r.results, changed ? h(`<div class="note ok">${icon('check')}<div>Changes applied to <b>${esc(state.health?.database || 'the database')}</b>.</div></div>`) : null);
      if (changed) { state.schema = null; refreshSchemaTree(root); refreshHealth(); }
    } catch (e) {
      if (e.status === 409 && e.data?.needsConfirmation) { out.innerHTML = ''; return confirmWrite(sql, e.data.analysis); }
      addHistory(sql, false);
      out.innerHTML = ''; out.appendChild(errorView(e, sql));
    }
  }

  async function confirmWrite(sql, analysis) {
    const box = h(`<div><h3>${icon('alert', 18)} Confirm database changes</h3><p class="muted" style="margin-top:0">This SQL modifies <b>${esc(state.health?.database || 'your database')}</b>. Here is a dry-run preview of the effect:</p>
      <div class="pv"><div class="skeleton" style="height:80px"></div></div>
      <div class="acts"><button class="btn" data-a="cancel">Cancel</button><button class="btn primary" data-a="ok">${icon('check', 15)}Apply changes</button></div></div>`);
    const close = modal(box);
    const pv = $('.pv', box);
    const warn = analysis.filter((a) => a.destructive);
    try {
      const r = await api('/api/query', { body: { sql, mode: 'preview' } });
      pv.innerHTML = '';
      if (warn.length) pv.appendChild(h(`<div class="note warn">${icon('alert')}<div>${warn.flatMap((a) => a.warnings).map(esc).join('<br>')}</div></div>`));
      pv.appendChild(h(`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${analysis.map((a) => `<span class="badge ${a.destructive ? 'danger' : a.kind}">${esc(a.command)}</span>`).join('')}</div>`));
      pv.appendChild(changesView(r.changes));
      const affected = r.results.filter((x) => x.kind === 'write').map((x) => `${x.command}: ${x.rowCount} row(s)`);
      if (affected.length) pv.appendChild(h(`<div class="muted" style="margin-top:10px">${esc(affected.join(' · '))}</div>`));
    } catch (e) {
      pv.innerHTML = '';
      pv.appendChild(errorView(e, sql));
      if (e.data?.previewFailed) $('[data-a="ok"]', box).disabled = true;
    }
    $('[data-a="cancel"]', box).onclick = close;
    $('[data-a="ok"]', box).onclick = () => { close(); doRun(true, sql); };
  }

  async function doExplain() {
    const sql = getSQL();
    if (!sql.trim()) return;
    busy('Collecting the execution plan…');
    try {
      const r = await api('/api/query', { body: { sql, mode: 'explain' } });
      out.innerHTML = ''; out.appendChild(planView(r.plan));
    } catch (e) { out.innerHTML = ''; out.appendChild(errorView(e, sql)); }
  }

  const drawHistory = () => {
    const box = $('.history', root);
    const hist = store.get('history', []);
    box.innerHTML = hist.length ? '' : '<div class="muted" style="font-size:12px">Queries you run appear here.</div>';
    hist.forEach((x) => {
      const el = h(`<div class="history-item" title="${esc(x.sql)}"><span class="when">${x.ok ? '✓' : '✗'} ${timeAgo(x.t)}</span>${esc(x.sql.replace(/\s+/g, ' ').slice(0, 80))}</div>`);
      el.onclick = () => { ta.value = x.sql; sync(); analyse(); ta.focus(); };
      box.appendChild(el);
    });
  };

  $('[data-a="run"]', root).onclick = () => doRun();
  $('[data-a="preview"]', root).onclick = doPreview;
  $('[data-a="explain"]', root).onclick = doExplain;
  $('[data-a="copy"]', root).onclick = () => copyText(ta.value);
  $('[data-a="clear"]', root).onclick = () => { ta.value = ''; sync(); analyse(); ta.focus(); };
  $('[data-a="snip"]', root).onchange = (e) => { if (e.target.value !== '') { ta.value = SNIPPETS[e.target.value][1]; sync(); analyse(); e.target.value = ''; } };
  $('[data-a="clearhist"]', root).onclick = () => { store.set('history', []); drawHistory(); };
  $('[data-a="reload"]', root).onclick = () => { state.schema = null; refreshSchemaTree(root); };
  root._insert = (text) => { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); sync(); analyse(); ta.focus(); };
  root._load = (sql) => { ta.value = sql; sync(); analyse(); };
  new ResizeObserver(sync).observe(ta.parentElement);
  sync(); analyse(); drawHistory(); refreshSchemaTree(root);
}

async function refreshSchemaTree(root) {
  // pick up SQL sent from another view ("Open in playground")
  const pending = store.get('editor', null);
  const ta = $('textarea', root);
  if (ta && pending !== null && pending !== ta.value) root._load?.(pending);
  const box = $('.schema-tree', root);
  if (!box) return;
  try { if (!state.schema) state.schema = await api('/api/schema'); } catch (e) { box.innerHTML = `<div class="muted" style="font-size:12px">${esc(e.message)}</div>`; return; }
  box.innerHTML = state.schema.length ? '' : '<div class="muted" style="font-size:12px">No tables yet.</div>';
  state.schema.forEach((t) => {
    const d = h(`<details><summary>${icon('table', 13)}<span>${esc(t.name)}</span><span class="muted" style="margin-left:auto;font-size:10.5px">${fmtNum(t.rows)}</span></summary>
      ${t.columns.map((c) => `<div class="col" data-c="${esc(c.name)}">${c.primary_key ? '🔑' : c.foreign_key ? '🔗' : '·'} ${esc(c.name)}<span class="t">${esc(c.type.replace('character varying', 'varchar'))}</span></div>`).join('')}</details>`);
    $('summary', d).ondblclick = (e) => { e.preventDefault(); root._insert?.(t.name); };
    $$('.col', d).forEach((c) => (c.onclick = () => root._insert?.(c.dataset.c)));
    box.appendChild(d);
  });
  box.insertAdjacentHTML('beforeend', '<div class="muted" style="font-size:11px;margin-top:8px">Click a column to insert it. Double-click a table name to insert it.</div>');
}

// ============================ setup ============================
async function renderSetup(root) {
  const hl = await refreshHealth();
  root.innerHTML = `<div class="setup-grid">
    <div class="card glass"><div class="card-title"><h3>${icon('db', 16)} Connection</h3><button class="btn sm" data-a="test">${icon('refresh', 14)}Test again</button></div>
      ${hl.connected ? `<div class="note ok">${icon('check')}<div>Connected to PostgreSQL. ${hl.ready ? 'All six project tables are present.' : `<b>${hl.coreTables} of 6</b> project tables found. Run the setup below.`}</div></div>
        <div class="kv"><span class="k">Database</span><span class="v">${esc(hl.database)}</span><span class="k">User</span><span class="v">${esc(hl.user)}</span><span class="k">Schema</span><span class="v">${esc(hl.schema)}</span><span class="k">Server</span><span class="v">${esc(hl.host || 'local socket')}:${esc(hl.port || '')}</span><span class="k">Version</span><span class="v">${esc(hl.version)}</span></div>`
      : `<div class="note err">${icon('alert')}<div><b>Not connected.</b> ${esc(hl.error || '')}</div></div>`}
    </div>
    <div class="card glass"><div class="card-title"><h3>${icon('settings', 16)} Configure your database</h3></div>
      <div class="steps">
        <div class="step"><div>Create an empty database, for example <code>createdb college_db</code> or <code>CREATE DATABASE college_db;</code> in pgAdmin.</div></div>
        <div class="step"><div>Copy <code>.env.example</code> to <code>.env</code> and set <code>DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/college_db</code></div></div>
        <div class="step"><div>Restart <code>python run.py</code>, then build the tables with the button below (or <code>python setup_db.py</code>).</div></div>
      </div></div>
    <div class="card glass" style="grid-column:1/-1"><div class="card-title"><h3>${icon('refresh', 16)} Build / reset the project database</h3>
      <button class="btn danger" data-a="setup" ${hl.connected ? '' : 'disabled'}>${icon('zap', 15)}${hl.ready ? 'Reset to sample data' : 'Create tables and load data'}</button></div>
      <p class="muted" style="margin:0">Runs <code>01_schema.sql</code> (Task 1 DDL), <code>02_seed.sql</code> (Task 2 DML) and <code>03_backup_tasks.sql</code> (CTAS backup, empty copy, rename, drop) in order. It drops and recreates only the project tables: department, student, course, faculty, enrollment, payment, student_archive.</p>
      <div class="setup-log" style="margin-top:12px"></div></div>
    <div class="card glass" style="grid-column:1/-1"><div class="card-title"><h3>${icon('file', 16)} SQL files</h3><div style="display:flex;gap:8px"><button class="btn sm" data-a="dl">${icon('download', 14)}Download file</button></div></div>
      <div class="tabs files-tabs"></div><div class="file-body"></div></div>
  </div>`;
  $('[data-a="test"]', root).onclick = () => renderSetup(root);
  $('[data-a="setup"]', root).onclick = () => {
    const box = h(`<div><h3>${icon('alert', 18)} Rebuild the project tables?</h3>
      <p class="muted">This drops the seven project tables in <b>${esc(hl.database)}</b> and recreates them with the sample data. Any rows you added to them are lost. Other tables are not touched.</p>
      <p style="margin-bottom:6px">Type <code>RESET</code> to confirm:</p><input class="input" style="width:100%" placeholder="RESET">
      <div class="acts"><button class="btn" data-a="c">Cancel</button><button class="btn danger" data-a="ok" disabled>${icon('zap', 15)}Rebuild now</button></div></div>`);
    const close = modal(box);
    const inp = $('input', box); const ok = $('[data-a="ok"]', box);
    inp.oninput = () => (ok.disabled = inp.value !== 'RESET');
    inp.focus();
    $('[data-a="c"]', box).onclick = close;
    ok.onclick = async () => {
      close();
      const logEl = $('.setup-log', root);
      logEl.innerHTML = '<div class="card glass" style="display:flex;gap:12px;align-items:center"><span class="spin" style="color:var(--accent)"></span>Running setup scripts…</div>';
      try {
        const r = await api('/api/setup', { body: { confirm: 'RESET' } });
        logEl.innerHTML = `<div class="note ok">${icon('check')}<div>Database built: ${r.log.length} statements executed.</div></div><div class="log">${r.log.map((l) => `<div><span class="f">${esc(l.file)}</span><span class="c">${esc(l.command)}</span><span class="r">${l.rowCount ?? ''}</span><span>${esc(l.statement)}</span></div>`).join('')}</div>`;
        toast('Database ready');
        state.schema = null;
        store.set('done', []);
        refreshHealth();
      } catch (e) { logEl.innerHTML = ''; logEl.appendChild(errorView(e)); }
    };
  };
  try {
    const { files } = await api('/api/sql-files');
    let cur = files[0];
    const tabs = $('.files-tabs', root); const body = $('.file-body', root);
    const show = (f) => {
      cur = f;
      $$('button', tabs).forEach((b) => b.classList.toggle('on', b.dataset.f === f.name));
      body.innerHTML = ''; const cb = codeBlock(f.content); $('pre', cb).style.maxHeight = '520px'; body.appendChild(cb);
    };
    files.forEach((f) => { const b = h(`<button data-f="${esc(f.name)}">${icon('file', 14)}${esc(f.name)}</button>`); b.onclick = () => show(f); tabs.appendChild(b); });
    $('[data-a="dl"]', root).onclick = () => download(cur.name, cur.content, 'text/sql');
    show(cur);
  } catch { /* ignore */ }
}

// ============================ boot ============================
hydrateIcons();
setTheme(document.documentElement.dataset.theme || store.get('theme', 'dark'));
$('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
$('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
document.addEventListener('click', (e) => { if (window.innerWidth <= 900 && !e.target.closest('#sidebar') && !e.target.closest('#menuBtn')) $('#sidebar').classList.remove('open'); });
window.addEventListener('hashchange', route);
Promise.all([refreshHealth(), loadTasks().catch(() => {})]).finally(route);
setInterval(refreshHealth, 30000);
