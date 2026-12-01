// Compares our tithi (at sunrise) and nakshatra end-times for every day of 2026
// against Drik Panchang (Vijayawada) month tables saved in drik-2026-vijayawada.txt.
// Run: node tests/verify-2026.js   (exits with code 1 on any mismatch)
const P = require('../src/core.js');
const fs = require('fs');
P.setLoc('vijayawada');
let tOk = 0, nOk = 0; const bad = [];
for (const line of fs.readFileSync(__dirname + '/drik-2026-vijayawada.txt', 'utf8').trim().split('\n')) {
  const [m, rest] = line.split('|');
  rest.split(',').forEach((e, i) => {
    const d = i + 1, [t, ne] = e.trim().split(' '), x = P.detail(2026, m - 1, d);
    const mine = x.paksha[0] + x.tNum;
    if (mine === t) tOk++; else bad.push(`${d}/${m} tithi: drik ${t}, ours ${mine}`);
    if (ne !== '-') {
      const [h, mi] = ne.split(':').map(Number);
      const ours = Math.round((+x.nEnd + 330 * 6e4 - Date.UTC(2026, m - 1, d)) / 6e4);
      if (Math.abs(ours - (h * 60 + mi)) <= 3) nOk++; else bad.push(`${d}/${m} nakshatra end: drik ${ne}, ours ${P.fmt(x.nEnd)}`);
    }
  });
}
console.log(`tithi match ${tOk}, nakshatra match ${nOk}, mismatches ${bad.length}`);
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
