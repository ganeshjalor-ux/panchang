// Festival dates 2024-2026 against Drik Panchang (Vijayawada). Holika Dahan 2026 is left out:
// Drik's own pages disagree (Vijayawada list: 3 Mar, main Hindi calendar: 2 Mar).
const P = require('../src/core.js'); const want = require('./festivals.json');
const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
P.setLoc('vijayawada'); const bad = []; let ok = 0;
for (const y of Object.keys(want).filter(k => k[0] !== '_')) {
  const got = {};
  for (let m = 0; m < 12; m++) for (const [d, a] of Object.entries(P.month(+y, m).fest)) for (const f of a) if (f.k === 'f') (got[f.s] = got[f.s] || []).push(MN[m] + ' ' + d);
  for (const [k, v] of Object.entries(want[y])) { if ((got[k] || []).join() === v) ok++; else bad.push(`${y} ${k}: Drik ${v}, ours ${(got[k] || []).join(' + ') || '-'}`); }
}
console.log(`festivals match ${ok}, mismatches ${bad.length}`);
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
