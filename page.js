import { DATA, H, time, day, status, latest } from './status.js';
import { setupMap } from './map.js';
const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u, t) => /^https:/.test(u || '') ? `<a href="${esc(u)}">${t}</a>` : '';
const PATH = { ok: 'M7 12.5l3.4 3.4L17 9', down: 'M12 7v10M7.5 12.5L12 17l4.5-4.5', stop: 'M8 8l8 8M16 8l-8 8', alert: 'M12 6.5v6.5M12 17.2v.01', q: 'M7 12h10' };
const icon = (k, c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(${c})"/><path d="${PATH[k]}" fill="none" stroke="${/warning|serious/.test(c) ? '#0b0b0b' : '#fff'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
$('theme').onclick = () => {
  const el = document.documentElement, dark = el.dataset.theme ? el.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
  el.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.setItem('theme', el.dataset.theme); } catch {}
};
async function get(f) {
  for (const base of DATA) try { const r = await fetch(base + f, { cache: 'no-cache', signal: AbortSignal.timeout(10e3) }); if (r.ok) return await r.json(); } catch { /* next address */ }
  return null;
}
let S, A, E, M, Z, map;
const mean = (rows, i) => { const v = rows.map((r) => r[i]).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

function head() {
  const v = S ? status(S) : { label: 'Status unavailable', color: '--ink2', icon: 'q', why: 'The latest status didn’t load. Try again in a few minutes.' };
  $('status').style.setProperty('--s', `var(${v.color})`);
  $('status').innerHTML = `<p class="lvl">${icon(v.icon, v.color)}<span>${esc(v.label)}</span></p><p class="why">${esc(v.why)} ${link(v.url, 'Source')}</p>` + (S && v.url ? `<p class="sub">Checked ${time(S.checked)} ET.</p>` : '');
  const a = S?.advisory; $('travel').hidden = !a; if (!a) return;
  const L = { 1: ['Exercise normal precautions', '--good', 'ok'], 2: ['Exercise increased caution', '--warning', 'alert'], 3: ['Reconsider travel', '--serious', 'alert'], 4: ['Do not travel', '--critical', 'stop'] }[a.level];
  $('adv').innerHTML = `<p class="adv">${icon(L[2], L[1])}<b>Level ${a.level} of 4: ${L[0]}</b></p><p class="sub">${esc(a.reason)}. Issued ${day(a.issued, { month: 'short', day: 'numeric', year: 'numeric' })}, checked ${time(a.checked)} ET. ${link(a.url, 'State Department')}</p>`;
}
function activity() {
  const R = A?.rows; $('activity').hidden = !R?.length; if (!R?.length) return;
  const r = R.at(-1), past = R.slice(-31, -1), f = (label, i) => { const m = mean(past, i); return `<div><span>${label}</span><b>${r[i] ?? '–'}</b><small>${m == null ? '' : `30-day average: ${m < 10 ? +m.toFixed(1) : Math.round(m)}`}</small></div>`; };
  const late = Date.now() - Date.parse(r[0]) > 60 * H;
  $('when').innerHTML = `${late ? '<b>Out of date.</b> ' : ''}Taiwan’s report for the 24 hours to 6 AM on ${day(r[0], { weekday: 'short', month: 'short', day: 'numeric' })}, Taiwan time. ${link(r[5], 'Report')}`;
  $('facts').innerHTML = f('Military flights', 1) + f('Crossed the line', 2) + f('Navy ships', 3) + f('Other official ships', 4);
  $('table').innerHTML = '<thead><tr><th>Report</th><th>Flights</th><th>Crossed</th><th>Navy ships</th><th>Official ships</th></tr></thead><tbody>' + R.slice(-14).reverse().map((x) => `<tr><td>${day(x[0])}</td>${[1, 2, 3, 4].map((i) => `<td>${x[i] ?? '–'}</td>`).join('')}</tr>`).join('') + '</tbody>';
  chart();
}
function chart() {
  const n = +$('range').value, end = Date.parse(A.rows.at(-1)[0]), start = end - (n - 1) * 24 * H, rows = A.rows.filter((r) => Date.parse(r[0]) >= start);
  const el = $('chart'), W = Math.max(300, el.clientWidth || 340), h = 210, L = 30, B = 24, T = 10, max = Math.max(10, ...rows.map((r) => r[1])), step = [5, 10, 20, 25, 50, 100].find((s) => max / s <= 4) || 100, top = Math.ceil(max / step) * step;
  const slot = (W - L) / n, w = Math.max(1, Math.min(24, slot - (slot > 5 ? 2 : slot > 2 ? .6 : 0))), x = (d) => L + ((Date.parse(d) - start) / (24 * H) + .5) * slot, y = (v) => h - B - (h - B - T) * v / top;
  let s = ''; for (let v = 0; v <= top; v += step) s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(${v ? '--grid' : '--axis'})"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  const ticks = Math.max(2, Math.min(6, Math.floor(W / 95)));
  for (let i = 0; i < ticks; i++) { const d = new Date(start + Math.round((n - 1) * (i + .5) / ticks) * 24 * H).toISOString().slice(0, 10); s += `<text x="${x(d)}" y="${h - 6}" text-anchor="middle">${day(d, n > 200 ? { month: 'short' } : undefined)}</text>`; }
  s += rows.filter((r) => r[1]).map((r) => { const a = x(r[0]) - w / 2, b = y(r[1]), q = Math.min(w / 2, 4, y(0) - b); return `<path d="M${a} ${y(0)}V${b + q}Q${a} ${b} ${a + q} ${b}H${a + w - q}Q${a + w} ${b} ${a + w} ${b + q}V${y(0)}Z" fill="var(--c1)"/>`; }).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Chinese military flights near Taiwan per day, ${n} days. Recent values are in the table below.">${s}<line class="c" y1="${T}" y2="${h - B}" stroke="var(--ink2)" opacity="0"/></svg>`;
  const svg = el.firstChild, c = svg.querySelector('.c'), tip = $('tip');
  svg.onpointermove = svg.onpointerdown = (e) => {
    const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) * W / b.width - L) / slot))), d = new Date(start + i * 24 * H).toISOString().slice(0, 10), r = rows.find((q) => q[0] === d);
    c.setAttribute('x1', x(d)); c.setAttribute('x2', x(d)); c.setAttribute('opacity', .5);
    tip.innerHTML = `<b>${day(d, { month: 'short', day: 'numeric', year: 'numeric' })}</b><br>` + (r ? `${r[1]} flights${r[2] == null ? '' : `, ${r[2]} crossed`}${r[3] == null ? '' : `<br>${r[3]} navy ships`}` : 'No report on file'); tip.hidden = false;
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(8, b.top - tip.offsetHeight - 4) + 'px';
  };
  svg.onpointerleave = () => { tip.hidden = true; c.setAttribute('opacity', 0); };
}
function rest() {
  $('timeline').hidden = !E?.length;
  const K = { military: 'Military', maritime: 'At sea', diplomacy: 'Diplomacy', flights: 'Flights', taiwan: 'In Taiwan' };
  const row = (e) => `<li><time datetime="${esc(e.time || e.date)}">${day(e.date)}${e.time ? `<small>${time(e.time, { hour: 'numeric', minute: '2-digit' })} ET</small>` : ''}</time><div><b>${esc(e.label)}</b><br><span class="about">${esc(e.detail)}</span><br><span class="about meta">${K[e.kind] || 'Other'} · ${e.basis === 'official' ? 'Officially confirmed' : 'Reported by news media'} <span class="nb">· ${link(e.url, 'Source')}</span></span></div></li>`;
  if (E?.length) { const all = latest(E); $('tl').innerHTML = all.slice(0, 7).map(row).join(''); $('tlmore').hidden = all.length < 8; $('tlold').innerHTML = all.slice(7, 60).map(row).join(''); }
  const L = (M?.markets || []).filter((m) => !m.end || Date.parse(m.end) > Date.now()); $('odds').hidden = !M?.checked; if (!M?.checked) return;
  const pct = (p) => p < .01 ? '<1%' : p > .99 ? '>99%' : `${+(p * 100).toFixed(p < .1 ? 1 : 0)}%`, chg = (w) => { const d = w == null ? null : Math.round(w * 100); return d == null ? '' : d ? `${d > 0 ? 'Up' : 'Down'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'pt' : 'pts'}, 7 days` : 'Flat, 7 days'; };
  $('oddslist').innerHTML = L.map((m) => `<li><div><b>${esc(m.question.replace(/\?+$/, '?'))}</b><span>${m.end ? `Closes ${time(m.end, { month: 'short', day: 'numeric', year: 'numeric' })}. ` : ''}$${m.volume >= 1e6 ? (m.volume / 1e6).toFixed(1) + ' million' : Math.round(m.volume / 1e3) + 'K'} traded.</span></div><div class="p"><b>${esc(pct(m.p))}</b><span>${chg(m.week)}</span></div></li>`).join('') || '<li>No large betting market on this is open right now.</li>';
  $('oddsnote').textContent = `${Date.now() - Date.parse(M.checked) > 14 * H ? 'Out of date. ' : ''}Prices from Polymarket as of ${time(M.checked)} ET. They are bets, not a forecast or official information, and don’t affect the status above. Odds tied to a deadline usually shrink as it nears.`;
}
async function load() {
  const got = await Promise.all(['situation.json', 'data/activity.json', 'events.json', 'data/markets.json', 'data/zones.json', 'data/travel.json'].map(get));
  [S, A, E, M, Z] = [got[0] || S, got[1] || A, got[2] || E, got[3] || M, got[4] || Z];
  // The State Department feed comes first. The copy kept by hand in situation.json is the fallback.
  const T = got[5], t = T?.places?.Taiwan; if (S && t) S.advisory = { ...t, reason: t.reason || 'No particular risk is named', checked: T.checked, url: 'https://travel.state.gov/en/international-travel/travel-advisories/taiwan.html' };
  head(); activity(); rest();
  if (Z?.days && A?.rows) { map ||= setupMap(await get('map.json')); map?.show(Z.days, A.rows); }
}
$('range').onchange = chart; let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; if (A) chart(); } });
load(); setInterval(load, 10 * 60e3);
