// ---------------------------------------------------------------------
// Reusable UI: data grid, charts (pure SVG), result viewer, plan tree
// ---------------------------------------------------------------------
import { h, esc, icon, fmtCell, fmtMoney, fmtNum, isMoneyCol, showTip, hideTip, copyText, download, highlight } from './util.js';

const PALETTE = ['#22d3ee', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#60a5fa', '#fb7185', '#2dd4bf'];
export const color = (i) => PALETTE[i % PALETTE.length];
let gid = 0;

// ---------- analysis of a result set ----------
export function shape(fields, rows) {
  const names = fields.map((f) => f.name);
  const numeric = names.filter((n) => rows.length && rows.every((r) => r[n] === null || typeof r[n] === 'number') && rows.some((r) => typeof r[n] === 'number'));
  const metric = numeric.filter((n) => !/(_id|^id|attnum|position|ordinal|port)$/i.test(n));
  const label = names.find((n) => !numeric.includes(n)) || names.find((n) => /_id$/i.test(n));
  const isStat = rows.length === 1 && names.length <= 4 && names.every((n) => numeric.includes(n));
  const chartable = !!label && metric.length > 0 && rows.length >= 2 && rows.length <= 40;
  return { names, numeric, metric, label, isStat, chartable };
}

export function toCSV(fields, rows) {
  const q = (v) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [fields.map((f) => q(f.name)).join(','), ...rows.map((r) => fields.map((f) => q(r[f.name])).join(','))].join('\n');
}

// ---------- data grid ----------
// opts.serverSort: { sort, dir, onSort(col) }  -> sorting handled by caller
// opts.filter: text to highlight / filter (client side)
export function dataGrid(fields, rows, opts = {}) {
  const wrap = h('<div class="grid-wrap"></div>');
  let sort = opts.serverSort ? { col: opts.serverSort.sort, dir: opts.serverSort.dir } : { col: null, dir: 'asc' };
  const { numeric } = shape(fields, rows);
  const offset = opts.offset || 0;

  const render = () => {
    let data = rows;
    const f = (opts.filter || '').toLowerCase();
    if (f && !opts.serverFilter) data = data.filter((r) => fields.some((c) => String(r[c.name] ?? '').toLowerCase().includes(f)));
    if (sort.col && !opts.serverSort) {
      const c = sort.col;
      const m = sort.dir === 'asc' ? 1 : -1;
      data = [...data].sort((a, b) => {
        const x = a[c]; const y = b[c];
        if (x === y) return 0;
        if (x === null) return 1;
        if (y === null) return -1;
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * m;
      });
    }
    const hl = (text) => {
      const s = esc(text);
      if (!f) return s;
      const i = s.toLowerCase().indexOf(esc(f));
      return i < 0 ? s : s.slice(0, i) + '<mark>' + s.slice(i, i + esc(f).length) + '</mark>' + s.slice(i + esc(f).length);
    };
    const head = fields.map((c) => {
      const on = sort.col === c.name;
      const arrow = on ? (sort.dir === 'asc' ? '▲' : '▼') : '↕';
      const ty = opts.types?.[c.name] ? `<span class="ty">${esc(opts.types[c.name])}</span>` : '';
      return `<th class="${on ? 'sorted' : ''}" data-col="${esc(c.name)}">${esc(c.name)}<span class="arrow">${arrow}</span>${ty}</th>`;
    }).join('');
    const body = data.length ? data.map((r, i) => `<tr><td class="rn">${offset + i + 1}</td>${fields.map((c) => {
      const v = r[c.name];
      if (v === null || v === undefined) return '<td><span class="null">NULL</span></td>';
      if (typeof v === 'boolean') return `<td class="${v ? 'bool-t' : 'bool-f'}">${v ? '✓ true' : '✗ false'}</td>`;
      const isNum = numeric.includes(c.name);
      const isDate = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);
      return `<td class="${isNum ? 'num' : isDate ? 'date' : ''}">${hl(fmtCell(c.name, v))}</td>`;
    }).join('')}</tr>`).join('') : `<tr><td colspan="${fields.length + 1}" style="text-align:center;padding:28px" class="muted">No rows</td></tr>`;
    wrap.innerHTML = `<table class="grid"><thead><tr><th class="rn">#</th>${head}</tr></thead><tbody>${body}</tbody></table>`;
    wrap.querySelectorAll('th[data-col]').forEach((th) => {
      th.onclick = () => {
        const col = th.dataset.col;
        if (opts.serverSort) return opts.serverSort.onSort(col);
        sort = sort.col === col ? { col, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'asc' };
        render();
      };
    });
  };
  render();
  wrap.setFilter = (text) => { opts.filter = text; render(); };
  return wrap;
}

// ---------- tooltips for chart marks ----------
function bindTips(svg) {
  svg.querySelectorAll('[data-tip]').forEach((el) => {
    el.addEventListener('mousemove', (e) => showTip(e, el.dataset.tip));
    el.addEventListener('mouseleave', hideTip);
  });
}

const fmtV = (v, money, compact) => (money ? fmtMoney(v, compact) : fmtNum(v));

// ---------- horizontal bar chart ----------
export function barChart(data, { money = false, series = null } = {}) {
  // data: [{label, value}] or with series: [{label, values: {name: v}}]
  const keys = series || ['value'];
  const rows = data.map((d) => ({ label: String(d.label ?? '—'), vals: keys.map((k) => (series ? d.values[k] : d.value) || 0) }));
  const max = Math.max(1, ...rows.flatMap((r) => r.vals));
  const W = 640;
  const labelW = Math.min(220, Math.max(70, ...rows.map((r) => r.label.length * 6.6))) + 10;
  const barH = keys.length > 1 ? 12 : 20;
  const rowH = keys.length * (barH + 4) + 14;
  const H = rows.length * rowH + 26;
  const chartW = W - labelW - 70;
  const id = ++gid;
  const grads = keys.map((k, i) => `<linearGradient id="bg${id}-${i}" x1="0" x2="1"><stop offset="0" stop-color="${color(i)}" stop-opacity=".55"/><stop offset="1" stop-color="${color(i)}"/></linearGradient>`).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const x = labelW + t * chartW;
    return `<g class="grid"><line x1="${x}" x2="${x}" y1="0" y2="${H - 22}" stroke-dasharray="3 4"/></g><text x="${x}" y="${H - 6}" text-anchor="middle" style="fill:var(--text-3)">${fmtV(max * t, money, true)}</text>`;
  }).join('');
  const bars = rows.map((r, i) => {
    const y0 = i * rowH + 8;
    const label = r.label.length > 32 ? r.label.slice(0, 31) + '…' : r.label;
    return `<text x="${labelW - 10}" y="${y0 + (keys.length * (barH + 4)) / 2 + 2}" text-anchor="end" dominant-baseline="middle">${esc(label)}</text>` +
      r.vals.map((v, k) => {
        const w = Math.max(2, (v / max) * chartW);
        const y = y0 + k * (barH + 4);
        return `<rect class="bar" x="${labelW}" y="${y}" width="${w}" height="${barH}" rx="${barH / 2.6}" fill="url(#bg${id}-${k})" data-tip="<b>${esc(r.label)}</b><br>${esc(keys[k])}: ${esc(fmtV(v, money))}">
          <animate attributeName="width" from="0" to="${w}" dur=".6s" fill="freeze" calcMode="spline" keySplines=".2 .8 .2 1" keyTimes="0;1"/></rect>
          <text class="val" x="${labelW + w + 8}" y="${y + barH / 2 + 1}" dominant-baseline="middle">${esc(fmtV(v, money, true))}</text>`;
      }).join('');
  }).join('');
  const legend = keys.length > 1 ? `<div class="legend" style="flex-direction:row;flex-wrap:wrap;gap:14px;margin-top:8px">${keys.map((k, i) => `<span class="li"><span class="sw" style="background:${color(i)}"></span>${esc(k)}</span>`).join('')}</div>` : '';
  const el = h(`<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img"><defs>${grads}</defs>${ticks}${bars}</svg>${legend}</div>`);
  bindTips(el.querySelector('svg'));
  return el;
}

// ---------- area / line chart ----------
export function areaChart(data, { money = false } = {}) {
  const W = 640; const H = 240; const pl = 56; const pr = 16; const pt = 18; const pb = 30;
  const max = Math.max(1, ...data.map((d) => d.value)) * 1.15;
  const n = data.length;
  const x = (i) => pl + (n === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (n - 1));
  const y = (v) => pt + (1 - v / max) * (H - pt - pb);
  const pts = data.map((d, i) => [x(i), y(d.value)]);
  const path = pts.map((p, i) => {
    if (i === 0) return `M${p[0]},${p[1]}`;
    const [px, py] = pts[i - 1];
    const cx = (px + p[0]) / 2;
    return `C${cx},${py} ${cx},${p[1]} ${p[0]},${p[1]}`;
  }).join(' ');
  const id = ++gid;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const yy = pt + t * (H - pt - pb);
    return `<g class="grid"><line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke-dasharray="3 4"/></g><text x="${pl - 8}" y="${yy + 4}" text-anchor="end" style="fill:var(--text-3)">${fmtV(max * (1 - t), money, true)}</text>`;
  }).join('');
  const dots = pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="var(--bg-0)" stroke="#22d3ee" stroke-width="2.5" data-tip="<b>${esc(data[i].label)}</b><br>${esc(fmtV(data[i].value, money))}"/>
    <text x="${p[0]}" y="${H - 8}" text-anchor="middle">${esc(data[i].label)}</text>`).join('');
  const el = h(`<div class="chart"><svg viewBox="0 0 ${W} ${H}">
    <defs><linearGradient id="ag${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity=".45"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></linearGradient>
    <linearGradient id="al${id}" x1="0" x2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs>
    ${grid}
    ${n > 1 ? `<path d="${path} L${pts[n - 1][0]},${H - pb} L${pts[0][0]},${H - pb} Z" fill="url(#ag${id})"/>` : ''}
    <path d="${path}" fill="none" stroke="url(#al${id})" stroke-width="3" stroke-linecap="round"/>
    ${dots}</svg></div>`);
  bindTips(el.querySelector('svg'));
  return el;
}

// ---------- donut chart ----------
export function donut(data, { money = false, center = 'Total' } = {}) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const R = 70; const r = 48; const C = 80;
  let a0 = -Math.PI / 2;
  const arcs = data.map((d, i) => {
    const frac = d.value / total;
    const a1 = a0 + frac * Math.PI * 2 - (data.length > 1 ? 0.025 : 0);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad, a) => `${C + rad * Math.cos(a)},${C + rad * Math.sin(a)}`;
    const dPath = frac >= 0.999
      ? `M${C},${C - R} A${R},${R} 0 1 1 ${C - 0.01},${C - R} L${C - 0.01},${C - r} A${r},${r} 0 1 0 ${C},${C - r} Z`
      : `M${p(R, a0)} A${R},${R} 0 ${large} 1 ${p(R, a1)} L${p(r, a1)} A${r},${r} 0 ${large} 0 ${p(r, a0)} Z`;
    a0 += frac * Math.PI * 2;
    return `<path class="bar" d="${dPath}" fill="${color(i)}" data-tip="<b>${esc(d.label)}</b><br>${esc(fmtV(d.value, money))} · ${(frac * 100).toFixed(1)}%"/>`;
  }).join('');
  const el = h(`<div class="donut-wrap"><div class="chart"><svg viewBox="0 0 160 160">${arcs}
      <text class="donut-center" x="80" y="80" text-anchor="middle">${esc(fmtV(total, money, true))}</text>
      <text class="donut-sub" x="80" y="98" text-anchor="middle">${esc(center)}</text></svg></div>
    <div class="legend">${data.map((d, i) => `<div class="li"><span class="sw" style="background:${color(i)}"></span><span>${esc(d.label)}</span><span class="v">${esc(fmtV(d.value, money, true))}</span></div>`).join('')}</div></div>`);
  bindTips(el.querySelector('svg'));
  return el;
}

// ---------- result viewer (table / chart / stat / JSON) ----------
export function resultView(result, opts = {}) {
  const { fields = [], rows = [] } = result;
  const s = shape(fields, rows);
  const el = h('<div class="result"></div>');
  const hasRows = fields.length > 0;
  let mode = opts.mode || (s.isStat ? 'stat' : 'table');

  const bar = h(`<div class="result-bar">
    <div class="seg">
      ${s.isStat ? `<button data-m="stat">${icon('sparkle', 14)}Value</button>` : ''}
      <button data-m="table" ${hasRows ? '' : 'disabled'}>${icon('table', 14)}Table</button>
      <button data-m="chart" ${s.chartable ? '' : 'disabled title="Needs a text column and a number column"'}>${icon('chart', 14)}Chart</button>
      <button data-m="json" ${hasRows ? '' : 'disabled'}>${icon('braces', 14)}JSON</button>
    </div>
    <div class="meta">
      <span class="badge ok">${icon('check', 12)}${result.command || 'OK'}</span>
      <span>${hasRows ? `${result.totalRows ?? rows.length} row${(result.totalRows ?? rows.length) === 1 ? '' : 's'}` : `${result.rowCount ?? 0} row(s) affected`}</span>
      ${result.ms !== undefined ? `<span>· ${result.ms < 1 ? '<1' : Math.round(result.ms)} ms</span>` : ''}
      ${result.truncated ? '<span class="badge write">first 1000 shown</span>' : ''}
    </div>
    <div class="spacer"></div>
    ${hasRows ? `<div class="search" style="width:160px">${icon('search', 14)}<input class="input" placeholder="Filter rows" style="height:30px"></div>
    <button class="btn sm icon" data-a="copy" title="Copy as CSV">${icon('copy', 14)}</button>
    <button class="btn sm icon" data-a="csv" title="Download CSV">${icon('download', 14)}</button>` : ''}
  </div>`);
  const body = h('<div></div>');
  el.append(bar, body);

  let grid;
  const draw = () => {
    bar.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
    const search = bar.querySelector('.search');
    if (search) search.style.display = mode === 'table' ? '' : 'none';
    body.innerHTML = '';
    if (!hasRows) {
      body.appendChild(h(`<div class="note ok">${icon('check')}<div>Statement executed: <b>${esc(result.command || '')}</b>${result.rowCount != null ? `, ${result.rowCount} row(s) affected` : ''}.</div></div>`));
      return;
    }
    if (mode === 'stat') {
      body.appendChild(h(`<div class="stat-big">${fields.map((f) => `<div><div class="lbl">${esc(f.name)}</div><div class="v">${esc(fmtCell(f.name, rows[0][f.name]) ?? 'NULL')}</div></div>`).join('')}</div>`));
    } else if (mode === 'chart') {
      const money = s.metric.some(isMoneyCol);
      const metrics = s.metric.length > 1 && !s.metric.every(isMoneyCol) && s.metric.some(isMoneyCol) ? [s.metric.find(isMoneyCol)] : s.metric.slice(0, 3);
      const wrap = h('<div class="card glass" style="padding:18px"></div>');
      const isTime = /month|date|year/i.test(s.label);
      if (isTime && metrics.length === 1) wrap.appendChild(areaChart(rows.map((r) => ({ label: r[s.label], value: r[metrics[0]] || 0 })), { money: isMoneyCol(metrics[0]) }));
      else if (metrics.length === 1) wrap.appendChild(barChart(rows.map((r) => ({ label: r[s.label], value: r[metrics[0]] || 0 })), { money: isMoneyCol(metrics[0]) }));
      else wrap.appendChild(barChart(rows.map((r) => ({ label: r[s.label], values: Object.fromEntries(metrics.map((m) => [m, r[m]])) })), { money, series: metrics }));
      wrap.prepend(h(`<div class="muted" style="font-size:12px;margin-bottom:8px">${esc(metrics.join(', '))} by ${esc(s.label)}</div>`));
      body.appendChild(wrap);
    } else if (mode === 'json') {
      body.appendChild(h(`<pre class="code json-view">${highlightJSON(JSON.stringify(rows, null, 2))}</pre>`));
    } else {
      grid = dataGrid(fields, rows, { filter: bar.querySelector('.search input')?.value || '' });
      body.appendChild(grid);
    }
  };
  bar.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { if (!b.disabled) { mode = b.dataset.m; draw(); } }));
  const inp = bar.querySelector('.search input');
  if (inp) inp.oninput = () => grid?.setFilter(inp.value);
  bar.querySelector('[data-a="copy"]')?.addEventListener('click', () => copyText(toCSV(fields, rows), 'Copied rows as CSV'));
  bar.querySelector('[data-a="csv"]')?.addEventListener('click', () => download(`${opts.filename || 'result'}.csv`, toCSV(fields, rows), 'text/csv'));
  draw();
  return el;
}

function highlightJSON(json) {
  return esc(json).replace(/(&quot;[^&]*?&quot;)(\s*:)?|\b(-?\d+(?:\.\d+)?)\b|\b(null|true|false)\b/g, (m, str, colon, num, lit) => {
    if (str) return colon ? `<span class="tok-kw">${str}</span>${colon}` : `<span class="tok-str">${str}</span>`;
    if (num) return `<span class="tok-num">${num}</span>`;
    return `<span class="tok-cmt">${lit}</span>`;
  });
}

// ---------- error view ----------
export function errorView(err, sql) {
  const d = err.data || err;
  let pointer = '';
  if (d.position && sql) {
    const before = sql.slice(0, d.position - 1);
    const line = before.split('\n').length;
    const col = before.length - before.lastIndexOf('\n');
    const text = sql.split('\n')[line - 1] || '';
    pointer = `<pre class="code" style="margin-top:10px">${highlight(text)}\n<span style="color:var(--danger)">${' '.repeat(Math.max(0, col - 1))}^ line ${line}, column ${col}</span></pre>`;
  }
  return h(`<div class="note err">${icon('alert')}<div style="min-width:0;flex:1">
    <div><b>${esc(d.error || err.message)}</b>${d.code ? ` <span class="badge danger" style="margin-left:6px">SQLSTATE ${esc(d.code)}</span>` : ''}</div>
    ${d.detail ? `<div class="muted" style="margin-top:4px">${esc(d.detail)}</div>` : ''}
    ${d.hint ? `<div style="margin-top:4px">Hint: ${esc(d.hint)}</div>` : ''}
    ${pointer}</div></div>`);
}

// ---------- EXPLAIN plan tree ----------
export function planView(plan) {
  const total = plan['Execution Time'] || plan.Plan['Actual Total Time'] || 1;
  const node = (n) => {
    const t = n['Actual Total Time'];
    const pct = t !== undefined ? Math.min(100, (t / total) * 100) : 0;
    const on = n['Relation Name'] ? `on ${n['Relation Name']}${n.Alias && n.Alias !== n['Relation Name'] ? ' ' + n.Alias : ''}` : (n['Index Name'] ? `using ${n['Index Name']}` : '');
    const cond = n['Filter'] || n['Hash Cond'] || n['Index Cond'] || n['Join Filter'] || n['Merge Cond'] || (n['Sort Key'] ? 'sort: ' + n['Sort Key'].join(', ') : '') || (n['Group Key'] ? 'group: ' + n['Group Key'].join(', ') : '');
    return `<div class="plan-node"><div class="plan-head"><span class="nt">${esc(n['Node Type'])}</span><span class="on">${esc(on)}</span>${n['Join Type'] ? `<span class="badge">${esc(n['Join Type'])} join</span>` : ''}</div>
      <div class="plan-meta">cost ${n['Startup Cost']}..${n['Total Cost']} · est rows ${n['Plan Rows']}${t !== undefined ? ` · actual ${n['Actual Rows']} rows in ${t.toFixed(3)} ms × ${n['Actual Loops']}` : ''}</div>
      ${cond ? `<div class="plan-meta" style="color:var(--text-2)">${esc(cond)}</div>` : ''}
      <div class="plan-bar"><i style="width:${pct}%"></i></div>
      ${(n.Plans || []).map(node).join('')}</div>`;
  };
  return h(`<div><div class="result-bar"><div class="meta">
      <span class="badge cyan">${icon('zap', 12)}Planning ${(plan['Planning Time'] || 0).toFixed(3)} ms</span>
      <span class="badge ok">${icon('clock', 12)}Execution ${(plan['Execution Time'] || 0).toFixed(3)} ms</span>
      <span class="muted">Ran inside a transaction that was rolled back</span></div></div>
    <div class="card glass" style="padding:14px 16px">${node(plan.Plan)}</div></div>`);
}
