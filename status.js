// Status rules and dates. The card on monitoringsituations.xyz uses this file too.
export const TZ = 'America/New_York', H = 3600e3;
export const time = (t, o = { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) => new Date(t).toLocaleString('en-US', { timeZone: TZ, ...o });
export const day = (d, o = { month: 'short', day: 'numeric' }) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
// Data is read straight from the repo, so hourly updates show without republishing the site. The copy on the site is the fallback.
export const DATA = ['https://raw.githubusercontent.com/0xc0le/taiwan-tracker/main/', new URL('./', import.meta.url).href];
const LEVEL = {
  none: ['No major operation', '--good', 'ok'], pressure: ['Pressure operation', '--warning', 'alert'], drill: ['Major drill', '--serious', 'alert'],
  blockade: ['Blockade', '--critical', 'stop'], conflict: ['Under attack', '--critical', 'stop'],
};
export function status(s, now = Date.now()) {
  const age = (now - Date.parse(s.checked)) / H, known = LEVEL[s.level];
  if (!known || !(age < 14)) return { label: 'Not checked recently', color: '--ink2', icon: 'q', why: `The situation was last checked ${time(s.checked)} ET, so it may have changed.${known ? ` Last known status: ${known[0].toLowerCase()}.` : ''}` };
  return { label: known[0], color: known[1], icon: known[2], why: s.summary, url: s.url };
}
export function latest(events) {
  let d = '', at = '';
  return events.map((e, i) => { if (e.date !== d) at = ''; d = e.date; at = e.time || at; return { ...e, at, i }; }).sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at) || b.i - a.i);
}
