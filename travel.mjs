// US travel advice from the State Department's public feeds. Free, no key. The same file is used by the Cuba, Taiwan and Middle East trackers.
export const FEED = 'https://travel.state.gov/_res/rss/TAsTWs.xml';
const H = 3600e3, NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—' };
const decode = (s) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : NAMED[n] ?? m);
export const plain = (html) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').replace(/ ([.,;:])/g, '$1').trim();
const field = (item, name) => { const m = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)); return m ? m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim() : ''; };
const items = (xml) => xml.match(/<item>[\s\S]*?<\/item>/g) || [];
const sentences = (s) => s.split(/(?<=[a-z\d)]\.)\s+(?=[A-Z])/);
const upper = (s) => s && s[0].toUpperCase() + s.slice(1);

function staffOrder(text) {
  const now = sentences(text).filter((s) => !/\b(lifted|ended|terminated|rescinded|no longer|may return)\b/i.test(s) && /\b(employees|personnel|staff|family members|departure)\b/i.test(s));
  if (now.some((s) => /\border(?:ed|s)?\b.{0,160}\b(?:leave|depart|departure)\b/i.test(s))) return 'ordered departure';
  return now.some((s) => /\bauthorized\b.{0,30}\bdeparture\b|\b(?:authorized|allowed)\b.{0,120}\bto (?:leave|depart) (?:the country|[A-Z])/.test(s)) ? 'authorized departure' : 'none found';
}
// places: { 'name in the feed': 'name to show' }. Refuses a feed that is old, empty or in a new format.
export function parseAdvisories(xml, places, now = Date.now()) {
  const all = items(xml), made = Date.parse(field(xml.split('<item>')[0], 'pubDate')), out = {};
  if (all.length < 150) throw new Error(`State Department feed: only ${all.length} advisories`);
  if (!(now - made < 72 * H)) throw new Error('State Department feed is out of date');
  for (const it of all) {
    const t = decode(field(it, 'title')).match(/^(.+?) - Level ([1-4]):/), show = t && places[t[1].trim()], issued = Date.parse(field(it, 'pubDate') + ' 12:00:00 GMT');
    if (!show || !Number.isFinite(issued) || issued > now + 24 * H) continue;
    const html = field(it, 'description'), why = plain(html.split(/<\/p>/i)[0]).match(/\bdue to (?:the )?(?:risk of )?(.+)$/i)?.[1].split(/\.\s+(?=Some |Read |Please |The |There )/)[0].replace(/\.$/, '') || '';
    out[show] = { level: +t[2], issued: new Date(issued).toISOString().slice(0, 10), reason: upper(why.length > 220 ? why.slice(0, 217).replace(/\s\S*$/, '') + '…' : why), staff: staffOrder(plain(html)) };
  }
  const missing = Object.values(places).filter((p) => !out[p]);
  if (missing.length > Object.keys(places).length / 3) throw new Error(`State Department feed: not found: ${missing.join(', ')}`);
  return { published: new Date(made).toISOString(), places: out, missing };
}
// Alerts posted by one embassy. Travel advisory posts are left out, because the advisory itself is shown.
export function parseEmbassy(xml, now = Date.now()) {
  if (!/<channel>/.test(xml)) throw new Error('Embassy feed: unexpected reply');
  const out = [];
  for (const it of items(xml)) {
    const raw = plain(field(it, 'title')), url = field(it, 'link'), at = Date.parse(field(it, 'pubDate'));
    if (/travel advisory/i.test(raw) || !/^https:\/\/[a-z]+\.usembassy\.gov\//.test(url) || !(now - at < 45 * 24 * H) || at > now + H) continue;
    const title = raw.replace(/\s*\(?(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}\)?/g, '').replace(/U\.S\. Embassy Havana(?:, Cuba)?/g, '').replace(/^[\s,:–-]+|[\s,:–-]+$/g, '').replace(/([:–-])\s*[:–-]\s*/g, '$1 ').replace(/\s+/g, ' ');
    const blocks = field(it, 'content:encoded').split(/<\/?(?:p|div|li|ul|ol|h\d|section|br)\b[^>]*>/i).map((b) => plain(b).replace(/^Event:\s*/i, '')).filter((b) => b.length >= 60 && /[.!]$/.test(b) && !b.startsWith('The post '));
    let detail = ''; for (const s of sentences(blocks[0] || '')) { if (detail && (detail + ' ' + s).length > 240) break; detail = (detail + ' ' + s).trim(); }
    out.push({ date: new Date(at).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), title: title || 'Embassy message', detail: detail.length > 320 ? detail.slice(0, 317).replace(/\s\S*$/, '') + '…' : detail, url });
  }
  return out.slice(0, 5);
}
const read = async (url, agent) => { const r = await fetch(url, { headers: { 'user-agent': agent }, signal: AbortSignal.timeout(40000) }); if (!r.ok) throw new Error(`${new URL(url).host} answered HTTP ${r.status}`); return r.text(); };
// Returns the new file contents. Each part keeps its last good data, with its own time, if its feed fails.
export async function collectTravel(old, { places, embassy, agent }) {
  const out = { ...old }, bad = [], now = () => new Date().toISOString();
  try { const r = parseAdvisories(await read(FEED, agent), places); Object.assign(out, { checked: now(), published: r.published, places: { ...old.places, ...r.places } }); if (r.missing.length) bad.push(`Not in the feed: ${r.missing.join(', ')}`); } catch (e) { bad.push(e.message); }
  if (embassy) try { out.alerts = parseEmbassy(await read(embassy, agent)); out.alertsChecked = now(); } catch (e) { bad.push(e.message); }
  if (bad.length) out.error = bad.join('. ').slice(0, 300); else delete out.error;
  return { out, bad };
}
