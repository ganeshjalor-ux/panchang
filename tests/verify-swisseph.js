// Every day from 11 Mar 2024 to 1 Sep 2029 (2001 days) for Vijayawada and Jalore, against
// Swiss Ephemeris (Moshier, Lahiri ayanamsa) reference values made by tools/make-ref.py.
// Checks: sunrise, sunset, tithi / nakshatra / yoga at sunrise and their end times; and all eclipses.
// Run: node tests/verify-swisseph.js   (exit code 1 on any mismatch)
const P = require('../src/core.js');
const ref = require('./ref-swisseph-2024-2029.json');
const ecl = require('./ref-swisseph-eclipses.json');
const NAK = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
const YOGA = ['Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shula','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyan','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'];
const JD = d => +d / 864e5 + 2440587.5, LIMIT = 2;   // minutes
const bad = []; let n = 0, worst = 0;
for (const loc of Object.keys(ref)) {
  P.setLoc(loc);
  for (const [date, sr, ss, ti, nk, yg, te, ne, ye] of ref[loc]) {
    const [y, m, d] = date.split('-').map(Number), x = P.detail(y, m - 1, d); n++;
    if (x.ti !== ti) bad.push(`${loc} ${date} tithi`);
    if (NAK.indexOf(x.nak) !== nk) bad.push(`${loc} ${date} nakshatra`);
    if (YOGA.indexOf(x.yoga) !== yg) bad.push(`${loc} ${date} yoga`);
    for (const [k, a, b] of [['sunrise', x.sr, sr], ['sunset', x.ss, ss], ['tithi end', x.tEnd, te], ['nakshatra end', x.nEnd, ne], ['yoga end', x.yEnd, ye]]) {
      const dm = Math.abs(JD(a) - b) * 1440; worst = Math.max(worst, dm);
      if (dm > LIMIT) bad.push(`${loc} ${date} ${k} off by ${dm.toFixed(1)} min`);
    }
  }
}
P.setLoc('vijayawada');
const ours = [];
for (let y = 2024; y <= 2029; y++) for (let m = 0; m < 12; m++) { if ((y === 2024 && m < 2) || (y === 2029 && m > 8)) continue; ours.push(...P.month(y, m).ecl); }
const want = ecl.filter(([t, , k]) => !(t === 'L' && k === 'penumbral'));
for (const [t, jd, k] of want) if (!ours.some(g => (g.type === 'Chandra') === (t === 'L') && Math.abs(JD(g.pk) - jd) < 1)) bad.push(`missing ${t} eclipse ${jd} ${k}`);
if (ours.length !== want.length) bad.push(`eclipse count ours ${ours.length} vs ${want.length}`);
console.log(`days checked ${n}, eclipses ${want.length}, worst time difference ${worst.toFixed(2)} min, mismatches ${bad.length}`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); }
