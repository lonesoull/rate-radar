/* Rate Radar dashboard: no libraries, hand-built SVG charts. */
(() => {
'use strict';
const SVGNS = 'http://www.w3.org/2000/svg';
const SLOT = { USD: 1, GBP: 2, AUD: 3, EUR: 4, USA: 1, GBR: 2, AUS: 3, IND: 4 }; // colour follows the entity, never its rank
const NAME = { USD: 'US dollar', GBP: 'British pound', AUD: 'Australian dollar', EUR: 'Euro' };
const SHORT = { USA: 'US', GBR: 'UK', AUS: 'Australia', IND: 'India' };
const RANGES = [['1M', 31], ['3M', 92], ['1Y', 366], ['3Y', 1096], ['All', Infinity]];
const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const inr0 = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const pct = v => v == null ? 'n/a' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%';
const arrow = v => v == null ? '' : v > 0 ? '▲ ' : v < 0 ? '▼ ' : '';
const parseDay = s => new Date(s + 'T00:00:00Z');
const fmtDay = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const colorOf = k => `var(--series-${SLOT[k]})`;
const $ = id => document.getElementById(id);
const el = (tag, attrs = {}, text) => { const n = document.createElement(tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; };
const sv = (tag, attrs = {}) => { const n = document.createElementNS(SVGNS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };

let D, state = { range: '1Y', cur: 'USD' };

/* ---------- theme ---------- */
const themeBtn = $('theme');
const isDark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
const syncThemeBtn = () => { themeBtn.textContent = isDark() ? 'Light mode' : 'Dark mode'; };
themeBtn.addEventListener('click', () => { document.documentElement.dataset.theme = isDark() ? 'light' : 'dark'; syncThemeBtn(); renderAll(); });
syncThemeBtn();

/* ---------- generic line chart ---------- */
function niceTicks(lo, hi, n = 5) {
  const span = hi - lo || 1, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}
function lineChart(host, { series, fmtY, fmtX, xTicksFmt, xTickValues = null, endLabels = false, baseline = null, ariaLabel }) {
  host.textContent = '';
  host.setAttribute('aria-label', ariaLabel);
  const W = host.clientWidth, H = host.clientHeight;
  const m = { l: 52, r: endLabels ? 84 : 16, t: 10, b: 28 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const xs = [...new Set(series.flatMap(s => s.pts.map(p => +p[0])))].sort((a, b) => a - b);
  if (!xs.length) return;
  let ys = series.flatMap(s => s.pts.map(p => p[1])); if (baseline != null) ys.push(baseline);
  let lo = Math.min(...ys), hi = Math.max(...ys); const pad = (hi - lo || Math.abs(hi) || 1) * 0.08; lo -= pad; hi += pad;
  const x0 = xs[0], x1 = xs[xs.length - 1];
  const X = v => m.l + (x1 === x0 ? iw / 2 : (v - x0) / (x1 - x0) * iw);
  const Y = v => m.t + (1 - (v - lo) / (hi - lo)) * ih;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
  // recessive grid + y labels
  for (const t of niceTicks(lo, hi)) {
    svg.append(sv('line', { x1: m.l, x2: m.l + iw, y1: Y(t), y2: Y(t), stroke: 'var(--grid)', 'stroke-width': 1 }));
    const tx = sv('text', { x: m.l - 8, y: Y(t) + 4, 'text-anchor': 'end' }); tx.textContent = fmtY(t); svg.append(tx);
  }
  if (baseline != null) svg.append(sv('line', { x1: m.l, x2: m.l + iw, y1: Y(baseline), y2: Y(baseline), stroke: 'var(--text-secondary)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
  // x labels (~5)
  const nx = Math.max(2, Math.min(6, Math.floor(iw / 110)));
  let tickVals = [];
  if (xTickValues) { const step = Math.ceil(xTickValues.length / nx); tickVals = xTickValues.filter((_, i) => i % step === 0 || i === xTickValues.length - 1); }
  else for (let i = 0; i < nx; i++) tickVals.push(x0 + (x1 - x0) * i / (nx - 1));
  tickVals.forEach((v, i) => {
    const tx = sv('text', { x: X(v), y: H - 8, 'text-anchor': v === x0 ? 'start' : v === x1 ? 'end' : 'middle' });
    tx.textContent = xTicksFmt(new Date(v)); svg.append(tx);
  });
  // lines (2px, round joins)
  for (const s of series) {
    if (!s.pts.length) continue;
    const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(+p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
    svg.append(sv('path', { d, fill: 'none', stroke: colorOf(s.key), 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  }
  // direct end labels (text ink, nudged apart so they never collide)
  if (endLabels) {
    const labs = series.filter(s => s.pts.length).map(s => ({ s, y: Y(s.pts[s.pts.length - 1][1]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 15) labs[i].y = labs[i - 1].y + 15;
    for (const L of labs) {
      const lx = m.l + iw + 8; // all labels at the right edge, even if a series ends early
      svg.append(sv('line', { x1: lx, x2: lx + 10, y1: L.y, y2: L.y, stroke: colorOf(L.s.key), 'stroke-width': 2, 'stroke-linecap': 'round' }));
      const t = sv('text', { x: lx + 14, y: L.y + 4, class: 'lbl' }); t.textContent = L.s.label; svg.append(t);
    }
  }
  // hover layer: crosshair snaps to nearest x; one tooltip lists every series
  const cross = sv('line', { y1: m.t, y2: m.t + ih, stroke: 'var(--text-secondary)', 'stroke-width': 1, visibility: 'hidden' });
  const dots = series.map(s => { const c = sv('circle', { r: 4, fill: colorOf(s.key), stroke: 'var(--surface-1)', 'stroke-width': 2, visibility: 'hidden' }); return c; });
  svg.append(cross, ...dots);
  const hit = sv('rect', { x: m.l, y: 0, width: iw, height: H, fill: 'transparent', tabindex: 0, role: 'presentation' });
  svg.append(hit);
  const maps = series.map(s => new Map(s.pts.map(p => [+p[0], p[1]])));
  const tip = $('tip'); let idx = xs.length - 1;
  const show = (i, clientX, clientY) => {
    idx = Math.max(0, Math.min(xs.length - 1, i)); const xv = xs[idx], px = X(xv);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    tip.textContent = ''; tip.append(el('div', { class: 't' }, fmtX(new Date(xv))));
    series.forEach((s, k) => {
      const v = maps[k].get(xv);
      if (v == null) { dots[k].setAttribute('visibility', 'hidden'); return; }
      dots[k].setAttribute('cx', px); dots[k].setAttribute('cy', Y(v)); dots[k].setAttribute('visibility', 'visible');
      const r = el('div', { class: 'r' }); const left = el('span'); const key = el('i'); key.style.background = colorOf(s.key);
      left.append(key, document.createTextNode(s.label)); r.append(left, el('b', {}, fmtY(v, true))); tip.append(r);
    });
    tip.hidden = false;
    const box = host.getBoundingClientRect();
    const cx = clientX ?? box.left + px, cy = clientY ?? box.top + m.t + 10;
    const tw = tip.offsetWidth; tip.style.left = Math.min(window.innerWidth - tw - 8, cx + 14) + 'px'; tip.style.top = Math.max(8, cy - 20) + 'px';
  };
  const hide = () => { cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); tip.hidden = true; };
  const nearest = px => { const v = x0 + (px - m.l) / iw * (x1 - x0); let lo2 = 0, hi2 = xs.length - 1; while (hi2 - lo2 > 1) { const mid = (lo2 + hi2) >> 1; xs[mid] < v ? lo2 = mid : hi2 = mid; } return Math.abs(xs[lo2] - v) <= Math.abs(xs[hi2] - v) ? lo2 : hi2; };
  hit.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); show(nearest((e.clientX - r.left) * W / r.width), e.clientX, e.clientY); });
  hit.addEventListener('pointerleave', hide);
  hit.addEventListener('focus', () => show(idx));
  hit.addEventListener('blur', hide);
  hit.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { show(idx - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { show(idx + 1); e.preventDefault(); } });
  host.append(svg);
}

function table(host, head, rows) {
  host.textContent = ''; const t = el('table'), thead = el('thead'), tr = el('tr');
  head.forEach(h => tr.append(el('th', {}, h))); thead.append(tr); t.append(thead);
  const tb = el('tbody'); rows.forEach(r => { const row = el('tr'); r.forEach(c => row.append(el('td', {}, c))); tb.append(row); }); t.append(tb);
  host.append(t);
}
function legend(host, keys, labelOf) {
  host.textContent = '';
  keys.forEach(k => { const s = el('span'), i = el('i'); i.style.background = colorOf(k); s.append(i, document.createTextNode(labelOf(k))); host.append(s); });
}

/* ---------- data helpers ---------- */
const lastDate = () => parseDay(D.summary[D.currencies[0]].date);
function inRange(cur) {
  const days = RANGES.find(r => r[0] === state.range)[1];
  const cutoff = days === Infinity ? -Infinity : +lastDate() - days * 864e5;
  return D.fx[cur].map(([d, v]) => [parseDay(d), v]).filter(p => +p[0] >= cutoff);
}
const valueAgo = (cur, n) => { const s = D.fx[cur]; return s.length > n ? s[s.length - 1 - n] : null; };

/* ---------- sections ---------- */
function renderKpis() {
  const host = $('kpis'); host.textContent = '';
  for (const cur of D.currencies) {
    const s = D.summary[cur];
    const b = el('button', { class: 'kpi', type: 'button', 'aria-pressed': String(cur === state.cur) });
    const k = el('div', { class: 'k' }); const i = el('i'); i.style.background = colorOf(cur);
    k.append(i, document.createTextNode(`1 ${cur} · ${NAME[cur]}`));
    const d = el('div', { class: 'd' });
    d.append(el('b', {}, arrow(s.change_5d) + pct(s.change_5d)), document.createTextNode(' 5 days · '),
             el('b', {}, arrow(s.change_30d) + pct(s.change_30d)), document.createTextNode(' ~1 month'));
    b.append(k, el('div', { class: 'v' }, inr.format(s.latest)), d);
    b.addEventListener('click', () => { state.cur = cur; $('currency').value = cur; renderAll(); });
    host.append(b);
  }
}
function renderMain() {
  const pts = inRange(state.cur);
  $('main-title').textContent = `Rupees per 1 ${state.cur}`;
  const first = pts[0], last = pts[pts.length - 1];
  const ch = (last[1] - first[1]) / first[1] * 100;
  $('main-sub').textContent = `${NAME[state.cur]}: ${inr.format(first[1])} on ${fmtDay(first[0])} → ${inr.format(last[1])} on ${fmtDay(last[0])} (${pct(ch)}).`;
  lineChart($('chart-main'), {
    series: [{ key: state.cur, label: `1 ${state.cur}`, pts }],
    fmtY: (v, full) => full ? inr.format(v) : '₹' + (+v.toFixed(2)).toString(), fmtX: fmtDay, xTicksFmt: xFmt(),
    ariaLabel: `Line chart of rupees per ${state.cur}. ${$('main-sub').textContent}`,
  });
  table($('table-main'), ['Date', `₹ per ${state.cur}`], pts.slice().reverse().map(p => [fmtDay(p[0]), p[1].toFixed(4)]));
}
function xFmt() {
  const r = state.range;
  return d => r === '1M' || r === '3M' ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
                                       : d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
function renderIndex() {
  const series = D.currencies.map(cur => { const p = inRange(cur); const base = p[0][1]; return { key: cur, label: cur, pts: p.map(([d, v]) => [d, v / base * 100]) }; });
  legend($('legend-index'), D.currencies, k => `${k} · ${NAME[k]}`);
  const ends = series.map(s => `${s.label} ${s.pts[s.pts.length - 1][1].toFixed(1)}`).join(', ');
  lineChart($('chart-index'), { series, endLabels: true, baseline: 100, fmtY: v => v.toFixed(v % 1 ? 1 : 0), fmtX: fmtDay, xTicksFmt: xFmt(), ariaLabel: `Indexed comparison, start of range = 100. Latest: ${ends}.` });
  const dates = series[0].pts.map(p => p[0]);
  const maps = series.map(s => new Map(s.pts.map(p => [+p[0], p[1]])));
  table($('table-index'), ['Date', ...D.currencies], dates.slice().reverse().map(d => [fmtDay(d), ...maps.map(mp => mp.has(+d) ? mp.get(+d).toFixed(2) : 'n/a')]));
}
function renderInflation() {
  const keys = Object.keys(D.countries);
  const series = keys.map(c => ({ key: c, label: SHORT[c], pts: D.inflation.filter(r => r[1] === c).map(r => [new Date(Date.UTC(r[0], 0, 1)), r[2]]) }));
  legend($('legend-inf'), keys, k => D.countries[k]);
  const yr = d => String(d.getUTCFullYear());
  const yrTicks = [...new Set(D.inflation.map(r => r[0]))].sort((a, b) => a - b).map(y => Date.UTC(y, 0, 1));
  lineChart($('chart-inf'), { series, endLabels: true, xTickValues: yrTicks, fmtY: v => v.toFixed(v % 1 ? 1 : 0) + '%', fmtX: yr, xTicksFmt: yr, ariaLabel: 'Annual consumer price inflation for the US, UK, Australia and India.' });
  const years = [...new Set(D.inflation.map(r => r[0]))].sort((a, b) => b - a);
  table($('table-inf'), ['Year', ...keys.map(k => SHORT[k])], years.map(y => [String(y), ...keys.map(k => { const r = D.inflation.find(x => x[0] === y && x[1] === k); return r ? r[2].toFixed(2) + '%' : 'n/a'; })]));
}
function renderConverter() {
  const amt = parseFloat($('amt').value) || 0, cur = $('conv-cur').value;
  const now = D.summary[cur].latest, host = $('conv-out'); host.textContent = '';
  const rows = [['Today', valueAgo(cur, 0)], ['About 1 month ago', valueAgo(cur, 21)], ['About 1 year ago', valueAgo(cur, 252)]];
  for (const [label, p] of rows) {
    if (!p) continue;
    const tr = el('tr'); tr.append(el('th', {}, `${label} · ${fmtDay(parseDay(p[0]))}`), el('td', {}, inr0.format(amt * p[1]))); host.append(tr);
    if (label !== 'Today') {
      const diff = amt * (now - p[1]);
      const t2 = el('tr'); t2.append(el('td', { class: 'muted', colspan: 2, style: 'text-align:left;border:0;padding-top:0;font-weight:400;font-size:.82rem' },
        Math.abs(diff) < 1 ? 'About the same as today' : `Today you'd get ${inr0.format(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'}`));
      host.append(t2);
    }
  }
}
function renderAlerts() {
  $('alert-rule').textContent = `Triggered by a move of ${D.rules.threshold_pct}% or more over ${D.rules.window_days} trading days, or a new 52-week high or low.`;
  const host = $('alerts'); host.textContent = '';
  if (!D.alerts.length) { host.append(el('li', {}, 'No alerts yet. The rupee has been calm.')); return; }
  const kind = { big_move: ['!', 'Big move', 'var(--status-warning)'], high: ['▲', '52-week high', 'var(--status-good)'], low: ['▼', '52-week low', 'var(--status-critical)'] };
  for (const a of D.alerts.slice(0, 8)) {
    const [icon, label, col] = kind[a.kind] || ['•', 'Alert', 'var(--status-warning)'];
    const li = el('li'); const ic = el('span', { class: 'ic', 'aria-hidden': 'true' }, icon); ic.style.background = col;
    const body = el('div'); body.append(el('div', { class: 'when' }, `${label} · ${fmtDay(parseDay(a.date))}`), el('div', {}, a.message));
    li.append(ic, body); host.append(li);
  }
}
function renderQuality() {
  const q = D.quality, host = $('quality'); host.textContent = '';
  const first = Object.values(q.per_currency).map(c => c.first).sort()[0];
  const items = [['Rows stored', q.rows.toLocaleString('en-IN')], ['History from', fmtDay(parseDay(first))], ['Latest rate date', fmtDay(lastDate())],
                 ['Pipeline last ran', new Date(D.generated_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })],
                 ['Quality flags', String(q.flags.length + q.issues.length)]];
  for (const [k, v] of items) { const d = el('div'); d.append(el('span', { class: 'muted' }, k), el('b', {}, v)); host.append(d); }
}
function renderAll() {
  if (!D) return;
  renderKpis(); renderMain(); renderIndex(); renderInflation(); renderConverter(); renderAlerts(); renderQuality();
  document.querySelectorAll('#ranges button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.r === state.range)));
}

/* ---------- boot ---------- */
fetch('data/dashboard.json', { cache: 'no-cache' }).then(r => r.json()).then(data => {
  D = data;
  $('updated').textContent = `Latest rates: ${fmtDay(lastDate())}.`;
  for (const [r] of RANGES) { const b = el('button', { type: 'button', role: 'radio', 'data-r': r }, r); b.addEventListener('click', () => { state.range = r; document.querySelectorAll('.chart').forEach(c => c.classList.add('dim')); requestAnimationFrame(() => { renderAll(); document.querySelectorAll('.chart').forEach(c => c.classList.remove('dim')); }); }); $('ranges').append(b); }
  for (const id of ['currency', 'conv-cur']) for (const c of D.currencies) $(id).append(el('option', { value: c }, `${c} · ${NAME[c]}`));
  $('currency').addEventListener('change', e => { state.cur = e.target.value; renderAll(); });
  $('conv-cur').addEventListener('change', renderConverter); $('amt').addEventListener('input', renderConverter);
  renderAll();
  let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(renderAll, 120); }).observe(document.querySelector('main'));
}).catch(err => { $('kpis').textContent = 'Could not load data: ' + err.message; });
})();
