const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const J = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
test('activity: reads the columns by name, skips bad rows', async () => {
  const { parseActivity } = await import('../collect.mjs');
  const day = (i) => new Date(Date.parse('2026-01-01') + i * 864e5).toISOString().slice(0, 10), head = 'report_date,pla_aircraft_sorties,crossed_or_entered,pla_navy_ships,official_ships,mnd_report_url\n';
  const good = Array.from({ length: 330 }, (_, i) => `${day(i)},${i % 30},1,6,1,https://www.mnd.gov.tw/news/plaact/${i}`), now = Date.parse('2026-12-29');
  const r = parseActivity(head + [...good, 'junk,1,1,1,1,', '2030-01-01,5,5,5,5,', '2026-12-05,,,,,', '2026-12-06,0,0,5,,javascript:x'].join('\n'), now);
  assert.equal(r.length, 331); assert.deepEqual(r.at(-1), ['2026-12-06', 0, 0, 5, null, null]);
  assert.throws(() => parseActivity('<html>blocked</html>', now)); assert.throws(() => parseActivity(head + good.slice(0, 9).join('\n'), now));
});
test('odds: only open Taiwan conflict markets', async () => {
  const { pickMarkets } = await import('../collect.mjs'), m = (question, o) => ({ question, outcomes: '["Yes","No"]', clobTokenIds: `["${question.length}","2"]`, bestBid: .03, bestAsk: .05, volumeNum: 5e4, endDate: '2027-12-31', ...o });
  const r = pickMarkets({ events: [{ markets: [m('Will China invade Taiwan by 2027?'), m('Taiwan election winner?'), m('Will China blockade Taiwan?', { closed: true }), m('Will China invade Japan?')] }] }, Date.parse('2026-12-29'));
  assert.deepEqual(r.map((x) => [x.question, x.p]), [['Will China invade Taiwan by 2027?', .04]]);
});
test('hand-kept files are complete', () => {
  const s = J('situation.json'), e = J('events.json'), D = /^\d{4}-\d\d-\d\d$/;
  assert.ok(['none', 'pressure', 'drill', 'blockade', 'conflict'].includes(s.level) && s.summary && /^https:/.test(s.url) && Date.parse(s.checked) <= Date.now() + 6e5);
  assert.ok([1, 2, 3, 4].includes(s.advisory.level) && D.test(s.advisory.issued));
  for (const x of e) assert.ok(D.test(x.date) && Date.parse(x.date) <= Date.now() + 864e5 && x.label.length <= 60 && x.detail.length <= 260 && /^https:/.test(x.url) && ['official', 'reported'].includes(x.basis) && ['military', 'maritime', 'diplomacy', 'flights', 'taiwan'].includes(x.kind) && (!x.time || !Number.isNaN(Date.parse(x.time))), x.label);
  assert.deepEqual(e.map((x) => x.date), e.map((x) => x.date).sort());
});
test('flight areas: keeps recent shapes, drops bad points', async () => {
  const { parseZones } = await import('../collect.mjs'), sq = [[118, 22], [119, 22], [119, 23]], now = Date.parse('2026-12-29');
  const r = parseZones({ _doc: 'days: [report_day_offset_from_2026-10-31, ...', days: [[-200, 'a', []], [59, 'c', [['0830-1635', 'FU', 4, 2, 'm', [sq, sq], ''], ['0920-1110', 'F', 2, 0, 'p', sq, ''], ['0845-1610', 'U', 1, 0, null, null, ''], ['x', '<b>', 1, 0, 'p', [[1, 2], [3, 4], [5, 6]], '']]]] }, now);
  assert.equal(r.length, 1); assert.equal(r[0][0], '2026-12-29'); assert.deepEqual(r[0][1].map((b) => b[4].length), [2, 1, 0, 0]); assert.deepEqual(r[0][1][3].slice(0, 2), ['', '']);
  assert.throws(() => parseZones({ days: [] }, now));
});
