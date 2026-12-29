// The map of reported flight areas. Drag, pinch or use the buttons; tap an area for details.
import { day } from './status.js';
const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const LIMIT = [114, 18.6, 127, 30], FLAT = Math.cos(24.3 * Math.PI / 180), HOME = { x: 120.1, y: 23.9, w: 10.6 };
const KIND = { F: 'fighters', B: 'bombers', S: 'support aircraft', U: 'drones', H: 'helicopters', L: 'balloons' };
const MEDIAN = [[122, 27], [118, 23]];   // as published by Taiwan's defense ministry in 2019
const PLACES = [['Taipei', 121.56, 25.04, 1], ['Taichung', 120.68, 24.15], ['Kaohsiung', 120.3, 22.63, 1, 'e'], ['Hualien', 121.6, 23.98, 0, 'e'], ['Penghu', 119.57, 23.57], ['Kinmen', 118.35, 24.44, 1], ['Matsu', 119.94, 26.16, 1, 'e'], ['Pratas', 116.72, 20.7, 1], ['Xiamen', 118.09, 24.62, 0], ['Fuzhou', 119.3, 26.07, 1], ['Hong Kong', 114.17, 22.32, 1, 'e'], ['Batanes', 121.97, 20.45, 0, 'e']];
const clock = (t) => t.split('-').map((x) => `${+x.slice(0, 2) % 12 || 12}:${x.slice(2)} ${+x.slice(0, 2) < 12 ? 'AM' : 'PM'}`).join(' to ');
const kinds = (k) => { const l = [...k].map((c) => KIND[c]); return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || 'type not stated'; };
const count = (n) => n == null ? 'Flights' : `${n} flight${n === 1 ? '' : 's'}`;

const size = (r) => { const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); };
// A point inside a shape, for its number: the middle of the widest stretch, halfway up.
function within(r, isLine) {
  if (isLine) return r[r.length >> 1];
  const ys = r.map((p) => p[1]), y = (Math.min(...ys) + Math.max(...ys)) / 2 + 1e-6, cut = r.flatMap((p, i) => { const q = r[(i + 1) % r.length]; return (p[1] > y) !== (q[1] > y) ? [p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])] : []; }).sort((a, b) => a - b);
  let best = [cut[0], cut[1]]; for (let i = 0; i + 1 < cut.length; i += 2) if (cut[i + 1] - cut[i] > best[1] - best[0]) best = [cut[i], cut[i + 1]];
  return [(best[0] + best[1]) / 2, y];
}

export function setupMap(M) {
  if (!M?.land) return null;
  const pane = $('map'), tip = $('tip'), under = document.createElement('div'), vec = document.createElement('div'); vec.className = 'vec'; pane.append(under, vec);
  const sat = window.satellite(under, LIMIT, { day: 9, night: 21 });   // passes over Taiwan are at about 05:30 and 17:30 UTC
  let V = { ...HOME }, days = [], rows = [], pick = '', tips = [];
  const shape = () => { const W = Math.max(300, pane.clientWidth || 340); return [W, Math.round(Math.min(W * .92, 560))]; };
  const fit = () => { const [W, h] = shape(), r = h / W * FLAT; V.w = Math.max(1.5, Math.min(V.w, LIMIT[2] - LIMIT[0], (LIMIT[3] - LIMIT[1]) / r)); V.x = Math.max(LIMIT[0] + V.w / 2, Math.min(LIMIT[2] - V.w / 2, V.x)); V.y = Math.max(LIMIT[1] + V.w * r / 2, Math.min(LIMIT[3] - V.w * r / 2, V.y)); };

  function draw(moving) {
    fit(); const [W, h] = shape(), k = W / V.w, ky = k / FLAT, x0 = V.x - V.w / 2, x1 = V.x + V.w / 2, y0 = V.y - h / ky / 2, y1 = V.y + h / ky / 2;
    const X = (x) => +((x - x0) * k).toFixed(1), Y = (y) => +((y1 - y) * ky).toFixed(1), line = (r) => 'M' + r.map(([x, y]) => `${X(x)} ${Y(y)}`).join('L');
    pane.classList.toggle('photo', sat.on); sat.place({ x0, x1, y0, y1, W, h }, !moving); tips = [];
    let s = `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Map of the areas where Chinese aircraft were reported. The same flights are listed below.">` + (sat.on ? '' : `<path d="${M.land.map((r) => line(r) + 'Z').join('')}" fill="var(--land)"/>`);
    s += `<path d="${line(MEDIAN)}" fill="none" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="7 5"/>`;
    const many = pick === 'all', shown = days.filter(([d]) => many || d === pick), marks = [];
    for (const [d, batches] of shown) for (const [t, kd, n, , shapes, isLine] of batches) if (shapes.length) {
      const i = tips.push(`<b>${count(n)}</b>${many ? `, ${day(d)}` : ''}<br>${esc(kinds(kd))}${t ? `<br>${clock(t)}, Taiwan time` : ''}`) - 1;
      s += `<path class="z" data-i="${i}" d="${shapes.map((r) => line(r) + (isLine ? '' : 'Z')).join('')}" fill="${isLine ? 'none' : 'var(--c1)'}" fill-opacity="${many ? .13 : .24}" stroke="var(--c1)" stroke-width="${isLine ? 3 : many ? .6 : 1.6}" stroke-opacity="${many ? .45 : 1}"/>`;
      if (!many && n != null) { marks.push([...within(shapes.reduce((a, b) => size(b) > size(a) ? b : a), isLine), n]); }
    }
    const wide = V.w > 7;
    for (const [n, x, y, big, side] of PLACES) if ((big || !wide) && x > x0 && x < x1 && y > y0 && y < y1) { const e = side === 'e' ? X(x) < W - 80 : X(x) < 80; s += `<circle cx="${X(x)}" cy="${Y(y)}" r="3" fill="var(--ink)" pointer-events="none"/><text class="lab" x="${X(x) + (e ? 7 : -7)}" y="${Y(y) + 4}" text-anchor="${e ? 'start' : 'end'}">${n}</text>`; }
    if (wide) s += `<text class="lab" x="${X(121)}" y="${Y(23.55)}" text-anchor="middle" font-weight="650" style="font-size:14px">Taiwan</text>`;
    for (const [x, y, n] of marks) s += `<g pointer-events="none"><circle cx="${X(x)}" cy="${Y(y)}" r="11" fill="var(--c1)" stroke="var(--sea)" stroke-width="2"/><text x="${X(x)}" y="${Y(y) + 4.5}" text-anchor="middle" fill="#fff" style="font-size:13px;font-weight:650">${n}</text></g>`;
    vec.innerHTML = s + '</svg>';
    $('zin').disabled = V.w <= 1.51; $('zout').disabled = V.w >= Math.min(LIMIT[2] - LIMIT[0], (LIMIT[3] - LIMIT[1]) / (h / W * FLAT)) - .01;
  }
  function words() {
    const row = rows.find((r) => r[0] === pick), b = days.find(([d]) => d === pick)?.[1] || [], miss = b.filter((x) => !x[4].length).length;
    const since = rows.slice(-14), sum = since.reduce((a, r) => a + (r[1] || 0), 0);
    $('mapsum').textContent = pick === 'all' ? `Every mapped area from the past 14 daily reports (${sum} flights). Darker blue means aircraft were seen there on more days.` : `Taiwan’s report for the 24 hours to 6 AM on ${day(pick, { weekday: 'short', month: 'short', day: 'numeric' })}, Taiwan time: ${row?.[1] ? `${count(row[1])}${row[2] ? `, ${row[2]} crossed the line or zone` : ''}` : 'no flights reported'}.${row?.[1] && !b.length ? ' No map has been published for this day.' : ''}`;
    $('flights').innerHTML = pick === 'all' ? '' : b.map(([t, kd, n, , shapes]) => `<li><b>${count(n)}</b>: ${esc(kinds(kd))}<br><span>${t ? `${clock(t)}, Taiwan time` : 'Time not stated'}${shapes.length ? '' : '. No area was mapped'}</span></li>`).join('');
  }
  const redraw = () => { draw(); words(); };

  // Moving and zooming. Handlers sit on the container because each redraw replaces the drawing.
  const touch = new Map(); let moved = 0, queued = false, settle;
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(true); }); } clearTimeout(settle); settle = setTimeout(() => { if (!touch.size) draw(); }, 300); };
  function zoom(f, px, py) { const r = pane.getBoundingClientRect(), dx = px == null ? 0 : (px - r.left) / r.width - .5, dy = py == null ? 0 : (py - r.top - r.height / 2) / r.width * FLAT, was = V.w; V.w *= f; fit(); V.x += dx * (was - V.w); V.y -= dy * (was - V.w); tip.hidden = true; soon(); }
  const detail = (e) => {
    const i = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.i; if (i == null || !tips[i]) { tip.hidden = true; return; }
    tip.innerHTML = tips[i]; tip.hidden = false; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX - tip.offsetWidth / 2)) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 16) + 'px';
  };
  pane.onpointerdown = (e) => { if (e.button) return; if (!touch.size) moved = 0; touch.set(e.pointerId, [e.clientX, e.clientY]); pane.setPointerCapture(e.pointerId); };
  pane.onpointermove = (e) => {
    const old = touch.get(e.pointerId); if (!old) { if (e.pointerType === 'mouse') detail(e); return; }
    const mid = (l) => [l.reduce((a, p) => a + p[0], 0) / l.length, l.reduce((a, p) => a + p[1], 0) / l.length], gap = (l) => l.length > 1 ? Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) : 0;
    const a = [...touch.values()], m0 = mid(a), g0 = gap(a); touch.set(e.pointerId, [e.clientX, e.clientY]); const b = [...touch.values()], m1 = mid(b), g1 = gap(b), W = pane.getBoundingClientRect().width;
    moved += Math.hypot(e.clientX - old[0], e.clientY - old[1]); if (moved < 6 && touch.size < 2) return;
    tip.hidden = true; pane.classList.add('drag'); V.x -= (m1[0] - m0[0]) / W * V.w; V.y += (m1[1] - m0[1]) / W * V.w * FLAT;
    if (g0 > 10 && g1 > 10) zoom(g0 / g1, ...m1); else { fit(); soon(); }
  };
  pane.onpointerup = pane.onpointercancel = (e) => { if (!touch.delete(e.pointerId) || touch.size) return; pane.classList.remove('drag'); if (e.type !== 'pointerup' || moved >= 6) return draw(); detail(e); };
  pane.onpointerleave = (e) => { if (e.pointerType === 'mouse' && !touch.size) tip.hidden = true; };
  pane.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(e.deltaY * .004), e.clientX, e.clientY); }, { passive: false });
  pane.onkeydown = (e) => { const p = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (p) { V.x += p[0] * V.w; V.y += p[1] * V.w; soon(); } else if (e.key === '+' || e.key === '=') zoom(.6); else if (e.key === '-') zoom(1 / .6); else return; e.preventDefault(); };
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  $('zin').onclick = () => zoom(.6); $('zout').onclick = () => zoom(1 / .6); $('zhome').onclick = () => { V = { ...HOME }; draw(); };
  $('mapday').onchange = () => { pick = $('mapday').value; tip.hidden = true; redraw(); };
  window.satelliteControls(sat, () => draw());
  let w = 0; new ResizeObserver(() => { const n = pane.clientWidth; if (n && n !== w) { w = n; if (pick) draw(); } }).observe(pane);

  return { show(d, r) {
    rows = r; const last = r.slice(-14).map((x) => x[0]); days = d.filter(([x]) => last.includes(x));
    const auto = !pick || pick === $('mapday').dataset.newest, newest = last.at(-1); if (auto || pick !== 'all' && !last.includes(pick)) pick = newest;
    $('mapday').dataset.newest = newest; $('mapday').innerHTML = `<option value="all">Past 14 days</option>` + last.toReversed().map((x) => { const n = r.find((q) => q[0] === x)[1]; return `<option value="${x}">${day(x)}: ${n || 'no'} flight${n === 1 ? '' : 's'}</option>`; }).join(''); $('mapday').value = pick;
    $('where').hidden = false; if (!touch.size) redraw();
  } };
}
