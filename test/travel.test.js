const test = require('node:test'), assert = require('node:assert/strict');
const MODULE = '../travel.mjs';
const item = (t, d, p, html) => `<item><title>${t}</title><link>x</link><pubDate>${p}</pubDate><description><![CDATA[ ${html} ]]></description></item>`;
const filler = Array.from({ length: 160 }, (_, i) => item(`Land ${i} - Level 1: Exercise Normal Precautions`, 0, 'Tue, 01 Dec 2026', 'Exercise normal precaution<p>in <b>Land</b>.</p>')).join('');
const feed = (more, made = 'Wed, 30 Dec 2026 01:02:01 GMT') => `<rss><channel><title>T</title><pubDate>${made}</pubDate>${more}${filler}</channel></rss>`, NOW = Date.parse('2026-12-30T01:10:00Z');
test('travel advisories: level, date, reason and staff orders', async () => {
  const { parseAdvisories } = await import(MODULE);
  const x = feed(item('Cuba - Level 3: Reconsider Travel', 0, 'Mon, 28 Dec 2026', 'Reconsider travel<p>to <b>Cuba </b>due to <b>unrest</b>, <b>crime</b>, and the <b>U.S. prohibition on U.S. citizen travel</b>. </p><p>U.S. government employees are not allowed to travel outside of Havana.</p>') + item('The West Bank - Level 4: Do Not Travel', 0, 'Fri, 23 Oct 2026', 'Do not travel<p>to <b>the West Bank</b> due to risk of <b>terrorism &amp; unrest</b>. Some areas have increased risk.</p><p>On October 3, the Department of State ordered non-emergency U.S. government employees to leave the West Bank.</p>') + item('Taiwan - Level 1: Exercise Normal Precautions', 0, 'Tue, 25 Nov 2025', 'Exercise normal precaution<p>in <b>Taiwan</b>.</p>'));
  const r = parseAdvisories(x, { Cuba: 'Cuba', 'The West Bank': 'West Bank', Taiwan: 'Taiwan' }, NOW).places;
  assert.deepEqual(r.Cuba, { level: 3, issued: '2026-12-28', reason: 'Unrest, crime, and the U.S. prohibition on U.S. citizen travel', staff: 'none found' });
  assert.deepEqual(r['West Bank'], { level: 4, issued: '2026-10-23', reason: 'Terrorism & unrest', staff: 'ordered departure' }); assert.deepEqual([r.Taiwan.level, r.Taiwan.reason], [1, '']);
  assert.throws(() => parseAdvisories(x, { Cuba: 'Cuba', Oz: 'Oz' }, NOW), /not found: Oz/); assert.throws(() => parseAdvisories(feed('', 'Wed, 23 Dec 2026 01:02:01 GMT'), {}, NOW), /out of date/); assert.throws(() => parseAdvisories('<html>', {}, NOW), /only 0/);
});
