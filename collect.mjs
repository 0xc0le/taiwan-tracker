// Collects Taiwan data: daily Chinese military activity and betting odds. No keys and no cost.
import fs from 'node:fs/promises';
import { collectTravel } from './travel.mjs';
import { fileURLToPath } from 'node:url';

const DIR = process.env.DATA_DIR || fileURLToPath(new URL('./data', import.meta.url)), AGENT = 'taiwan-tracker (https://github.com/0xc0le/taiwan-tracker)';
const fetchOk = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered HTTP ${r.status}`);
  return r;
};

// One row per daily report: [date, aircraft, crossed the median line or entered the zone, navy ships, official ships, report link]
export function parseActivity(csv, now = Date.now()) {
  const [head, ...lines] = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(','));
  const at = ['report_date', 'pla_aircraft_sorties', 'crossed_or_entered', 'pla_navy_ships', 'official_ships', 'mnd_report_url'].map((k) => { const i = head.indexOf(k); if (i < 0) throw new Error(`Column ${k} is missing`); return i; });
  const n = (v) => /^\d{1,3}$/.test(v || '') ? +v : null, by = new Map();
  for (const l of lines) {
    const [d, a, z, s, o, u] = at.map((i) => (l[i] || '').trim());
    if (!/^20\d\d-\d\d-\d\d$/.test(d) || Date.parse(d) > now + 864e5 || n(a) == null) continue;
    by.set(d, [d, n(a), n(z), n(s), n(o), /^https:\/\/www\.mnd\.gov\.tw\//.test(u) ? u : null]);
  }
  const rows = [...by.values()].sort((x, y) => x[0].localeCompare(y[0]));
  if (rows.length < 300) throw new Error(`Only ${rows.length} usable rows`);
  return rows.slice(-400);
}

// Areas where flights were seen, traced by Taiwan Strait Watch from the ministry's maps: [date, [[hours, aircraft kinds, flights, crossed, shapes, isLine]]]
export function parseZones(z, now = Date.now()) {
  const base = Date.parse(/from_(20\d\d-\d\d-\d\d)/.exec(z?._doc || '')?.[1]);
  if (!Array.isArray(z?.days) || !base) throw new Error('The flight area file has changed format');
  const point = (p) => Array.isArray(p) && p.length === 2 && p[0] > 105 && p[0] < 135 && p[1] > 10 && p[1] < 40, ring = (r, n) => Array.isArray(r) && r.length >= n && r.every(point);
  return z.days.map(([off, , batches]) => [new Date(base + off * 864e5).toISOString().slice(0, 10), (Array.isArray(batches) ? batches : []).map(([t, kinds, n, crossed, type, c]) => {
    const line = type === 'l', shapes = type === 'm' ? c : c ? [c] : [];
    return [/^\d{4}-\d{4}$/.test(t) ? t : '', /^[FBSUHL]+$/.test(kinds) ? kinds : '', Number.isInteger(n) ? n : null, Number.isInteger(crossed) ? crossed : null, shapes.filter((r) => ring(r, line ? 2 : 3)), line];
  })]).filter(([d]) => Date.parse(d) > now - 35 * 864e5 && Date.parse(d) < now + 864e5);
}

const list = (v) => { try { const a = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(a) ? a : []; } catch { return []; } };
const num = (v) => v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
const TOPIC = /\b(invades?|invasion|blockades?|quarantine|military|clash|attacks?|strikes?|war|exercises?|drills?)\b/i;
export function pickMarkets(search, now = Date.now()) {
  if (!Array.isArray(search?.events)) throw new Error('Unexpected reply from the odds search');
  const by = new Map();
  for (const e of search.events) for (const m of e.markets || []) {
    const q = String(m.question || ''), yes = list(m.outcomes).findIndex((o) => /^yes$/i.test(o)), token = list(m.clobTokenIds)[yes], end = Date.parse(m.endDate || e.endDate);
    if (!/\btaiwan\b/i.test(q) || !TOPIC.test(q) || m.closed || m.active === false || yes < 0 || !/^\d+$/.test(token || '') || end < now) continue;
    const bid = num(m.bestBid), ask = num(m.bestAsk), p = bid != null && ask != null && ask >= bid && ask - bid <= .1 ? (bid + ask) / 2 : num(m.lastTradePrice) ?? num(list(m.outcomePrices)[yes]), volume = num(m.volumeNum) ?? num(m.volume) ?? 0;
    if (p == null || p < 0 || p > 1 || volume < 10000) continue;
    by.set(token, { token, question: q, end: Number.isFinite(end) ? new Date(end).toISOString() : null, p: Math.round(p * 1e4) / 1e4, volume: Math.round(volume), week: num(m.oneWeekPriceChange) });
  }
  return [...by.values()].sort((a, b) => b.volume - a.volume).slice(0, 5);
}

async function save(name, make) {
  const file = `${DIR}/${name}.json`, old = await fs.readFile(file, 'utf8').then(JSON.parse).catch(() => ({}));
  let out;
  try { out = { checked: new Date().toISOString(), ...await make() }; console.log(`${name}: updated`); }
  catch (e) { out = { ...old, error: e.message.slice(0, 200), tried: new Date().toISOString() }; console.log(`${name}: ${e.message}`); process.exitCode = 1; }   // keep the last good data
  await fs.mkdir(DIR, { recursive: true }); await fs.writeFile(file, JSON.stringify(out) + '\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await save('activity', async () => ({ rows: parseActivity(await (await fetchOk('https://taiwanstraitwatch.org/data/daily.csv')).text()) }));
  await save('zones', async () => ({ days: parseZones(await (await fetchOk('https://taiwanstraitwatch.org/data/zones.json')).json()) }));
  await save('markets', async () => ({ markets: pickMarkets(await (await fetchOk('https://gamma-api.polymarket.com/public-search?q=taiwan&events_status=active&limit_per_type=50')).json()) }));
  const old = await fs.readFile(`${DIR}/travel.json`, 'utf8').then(JSON.parse).catch(() => ({})), { out, bad } = await collectTravel(old, { places: { Taiwan: 'Taiwan' }, agent: AGENT });
  await fs.writeFile(`${DIR}/travel.json`, JSON.stringify(out, null, 1) + '\n'); console.log('travel: ' + (bad.join('. ') || 'updated')); if (bad.length) process.exitCode = 1;
}
