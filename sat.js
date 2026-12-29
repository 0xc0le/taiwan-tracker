// Daily NASA satellite pictures under a map (Global Imagery Browse Services: free, no key). The same file is used by the Cuba and Taiwan trackers.
// limit is [west, south, east, north] of the whole map. lag is how many hours after midnight UTC a day's pictures are ready, for the day and the night pass.
window.satellite = (box, limit, lag) => {
  const LAYER = { day: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor', night: 'VIIRS_NOAA20_DayNightBand', heat: 'VIIRS_NOAA20_Thermal_Anomalies_375m_All' };
  const live = new Map(), CELL = 3; let mode = '', heat = false, date = '', failed = false, wait;
  box.className = 'sat'; box.setAttribute('aria-hidden', 'true');
  const newest = () => new Date(Date.now() - (lag[mode === 'night' ? 'night' : 'day']) * 3600e3).toISOString().slice(0, 10);
  const url = (kind, b, w) => `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=${LAYER[kind]}&STYLES=&SRS=EPSG:4326&BBOX=${b.join(',')}&WIDTH=${w}&HEIGHT=${Math.round(w * (b[3] - b[1]) / (b[2] - b[0]))}&FORMAT=image/${kind === 'heat' ? 'png&TRANSPARENT=TRUE' : 'jpeg'}&TIME=${date}`;
  const kindOf = (u) => u.includes('Thermal') ? 'heat' : 'photo';
  function place({ x0, x1, y0, y1, W, h }, settled) {
    const want = new Map(), kinds = [...(mode ? [mode] : []), ...(heat ? ['heat'] : [])], close = x1 - x0 < 9;
    for (const [z, kind] of kinds.entries()) {
      // NASA leaves heat marks out of pictures coarser than about 80 pixels per degree. The style sheet thickens them so they stay visible when shrunk.
      if (kind !== 'heat' || !close) want.set(url(kind, limit, kind === 'heat' ? Math.round(80 * (limit[2] - limit[0])) : 1600), [limit, z * 2]);
      if (close) for (let x = Math.floor(x0 / CELL) * CELL; x < x1; x += CELL) for (let y = Math.floor(y0 / CELL) * CELL; y < y1; y += CELL) want.set(url(kind, [x, y, x + CELL, y + CELL], kind === 'heat' ? 300 : 900), [[x, y, x + CELL, y + CELL], z * 2 + 1]);
    }
    for (const [u, el] of live) if (!want.has(u) && (settled || el.dataset.date !== date || !want.size)) { el.remove(); live.delete(u); }
    for (const [u, [b, z]] of want) {
      let el = live.get(u);
      if (!el) {
        if (!settled && live.size) continue;                      // while dragging, only move what is already there
        el = new Image(); el.alt = ''; el.draggable = false; el.dataset.date = date; if (kindOf(u) === 'heat') el.className = 'heat'; el.style.zIndex = z; el.style.opacity = 0;
        el.onload = () => { el.style.opacity = 1; }; el.onerror = () => { failed = true; el.remove(); clearTimeout(wait); wait = setTimeout(() => api.onfail?.(), 300); };
        el.src = u; live.set(u, el); box.append(el);
      }
      el._b = b;
    }
    for (const el of live.values()) { const b = el._b; el.style.left = `${(b[0] - x0) / (x1 - x0) * W}px`; el.style.top = `${(y1 - b[3]) / (y1 - y0) * h}px`; el.style.width = `${(b[2] - b[0]) / (x1 - x0) * W + .5}px`; el.style.height = `${(b[3] - b[1]) / (y1 - y0) * h + .5}px`; }
  }
  const api = {
    place, get on() { return !!mode; }, get heat() { return heat; }, get date() { return date; }, get failed() { return failed; }, get mode() { return mode; },
    days: () => Array.from({ length: 7 }, (_, i) => new Date(Date.parse(newest()) - i * 864e5).toISOString().slice(0, 10)),
    set(o) { if ('mode' in o) mode = o.mode; if ('heat' in o) heat = o.heat; const d = api.days(); date = d.includes(o.date || date) ? o.date || date : d[0]; failed = false; },
  };
  api.set({}); return api;
};
// Wires the three controls: the picture (#base), its day (#satday) and heat (#heat). note receives the explanation; redraw is called after a change.
window.satelliteControls = (sat, redraw) => {
  const $ = (id) => document.getElementById(id), name = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
  const show = () => {
    $('satday').innerHTML = sat.days().map((d) => `<option value="${d}"${d === sat.date ? ' selected' : ''}>${name(d)}</option>`).join(''); $('satday').hidden = !sat.on && !sat.heat;
    $('satnote').hidden = !sat.on && !sat.heat;
    $('satnote').innerHTML = (sat.failed ? '<b>Some satellite pictures didn’t load.</b> Try another day. ' : '') + (sat.on ? `Satellite pictures for ${name(sat.date)}, UTC. ${sat.mode === 'night' ? 'Towns show as bright spots, but clouds lit by the moon look bright too, so a dark or washed-out area isn’t proof of a blackout. ' : 'Clouds often hide the ground, and nothing as small as a ship or plane is visible. '}` : '') +
      (sat.heat ? `Red dots are heat a satellite picked up on ${name(sat.date)}. Most are farm burning, wildfires or industry, and short fires can be missed. They are not reported strikes. ` : '') + 'Imagery: <a href="https://www.earthdata.nasa.gov/gibs">NASA GIBS</a>.';
  };
  const change = (o) => { sat.set(o); show(); redraw(); };
  $('base').onchange = () => change({ mode: $('base').value }); $('satday').onchange = () => change({ date: $('satday').value }); $('heat').onchange = () => change({ heat: $('heat').checked });
  sat.onfail = show; $('base').value = ''; $('heat').checked = false; show();
};
