// Panchang core — needs global `Astronomy` (astronomy-engine)
const P = (() => {
  const A = (typeof Astronomy !== 'undefined') ? Astronomy : require('../vendor/astronomy.js');
  const CITIES = { jalore: { name: 'Jalore', lat: 25.3445, lon: 72.6156, h: 180 }, vijayawada: { name: 'Vijayawada', lat: 16.5062, lon: 80.6480, h: 20 }, anakapalle: { name: 'Anakapalle', lat: 17.6913, lon: 83.0039, h: 30 } };
  let LOC = CITIES.jalore, OBS = new A.Observer(LOC.lat, LOC.lon, LOC.h);
  function setLoc(k) { LOC = typeof k === 'object' ? { name: k.name || 'Aapki location', lat: k.lat, lon: k.lon, h: k.h || 0 } : (CITIES[k] || CITIES.jalore); OBS = new A.Observer(LOC.lat, LOC.lon, LOC.h); cache.clear(); mcache.clear(); dcache.clear(); ecache.clear(); }
  const TZ = 330; // IST minutes
  const norm = x => ((x % 360) + 360) % 360;

  const TITHI = ['Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi'];
  const NAK = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishtha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
  const YOGA = ['Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shula','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyan','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'];
  const KAR = ['Bava','Balava','Kaulava','Taitila','Gara','Vanija','Vishti (Bhadra)'];
  const MONTH = ['Chaitra','Vaishakha','Jyeshtha','Ashadha','Shravana','Bhadrapada','Ashwin','Kartik','Margashirsha','Pausha','Magha','Phalguna'];
  const RASHI = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrishchika','Dhanu','Makara','Kumbha','Meena'];
  const VAAR = ['Ravivar','Somvar','Mangalvar','Budhvar','Guruvar','Shukravar','Shanivar'];

  // Lahiri (Chitrapaksha) ayanamsa, matched to Swiss Ephemeris SIDM_LAHIRI: 23.857092° at J2000, 50.299"/year
  const ayan = d => 23.857092 + ((d - Date.UTC(2000, 0, 1, 12)) / 864e5 / 365.25) * (50.299 / 3600);
  const sunT = d => A.SunPosition(d).elon;
  const moonT = d => A.EclipticGeoMoon(d).lon;
  const sunS = d => norm(sunT(d) - ayan(d));
  const moonS = d => norm(moonT(d) - ayan(d));
  const elong = d => norm(moonT(d) - sunT(d));

  const tithiIdx = d => Math.floor(elong(d) / 12);           // 0..29
  const nakIdx = d => Math.floor(moonS(d) / (360 / 27));
  const yogaIdx = d => Math.floor(norm(sunS(d) + moonS(d)) / (360 / 27));
  const karIdx = d => Math.floor(elong(d) / 6);               // 0..59
  const karName = k => k === 0 ? 'Kimstughna' : k === 57 ? 'Shakuni' : k === 58 ? 'Chatushpada' : k === 59 ? 'Naga' : KAR[(k - 1) % 7];
  const tithiName = i => i === 14 ? 'Purnima' : i === 29 ? 'Amavasya' : TITHI[i % 15];

  // find when integer-valued index function changes from its value at d0
  function endOf(fn, d0, maxH = 40) {
    const v = fn(d0); let a = +d0, b = a, step = 36e5;
    for (let i = 0; i < maxH; i++) { b = a + step; if (fn(new Date(b)) !== v) break; a = b; }
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (fn(new Date(m)) === v) a = m; else b = m; }
    return new Date(b);
  }

  // midnight IST of a calendar date (y, m0, d) as Date (UTC instant)
  const istMidnight = (y, m, d) => new Date(Date.UTC(y, m, d) - TZ * 6e4);
  const rise = (d0, dir) => A.SearchRiseSet(A.Body.Sun, OBS, dir, d0, 1).date;

  // new moons are found once and kept in a sorted list (they do not depend on the city)
  const NM = [];
  function lunation(t) {
    const find = () => { let i = 0; while (i + 1 < NM.length && NM[i + 1] <= t) i++; return i; };
    let i = find();
    // need two new moons around t that are really consecutive (less than 31 days apart)
    if (!(NM.length > 1 && NM[i] <= t && t < NM[i + 1] && NM[i + 1] - NM[i] < 31 * 864e5)) {
      let x = A.SearchMoonPhase(0, new A.AstroTime(new Date(+t - 40 * 864e5)), 45).date;
      for (let k = 0; k < 4; k++) { if (!NM.some(n => Math.abs(n - x) < 864e5)) NM.push(x); x = A.SearchMoonPhase(0, new A.AstroTime(new Date(+x + 864e5)), 32).date; }
      NM.sort((a, b) => a - b); i = find();
    }
    return [NM[i], NM[i + 1]];
  }
  const cache = new Map(), mcache = new Map(), dcache = new Map();   // day / month / detail results (cleared on location change)
  function day(y, m, d) {
    const key = y + '-' + m + '-' + d;
    if (cache.has(key)) return cache.get(key);
    const mid = istMidnight(y, m, d);
    const sr = rise(mid, +1), ss = rise(sr, -1), nsr = rise(new Date(+mid + 864e5), +1);
    const ti = tithiIdx(sr);
    const r = { y, m, d, sr, ss, nsr, ti, wd: new Date(Date.UTC(y, m, d)).getUTCDay() };
    // lunar month (amanta) from new moons around sunrise
    const [prev, nx] = lunation(sr);
    const r0 = Math.floor(sunS(prev) / 30), r1 = Math.floor(sunS(nx) / 30);
    r.am = (r0 + 1) % 12; r.adhik = r0 === r1;
    r.pm = (ti >= 15 && !r.adhik) ? (r.am + 1) % 12 : r.am;   // purnimant month (an Adhik month keeps its own name in both halves)
    r.vs = (m <= 4 && r.am >= 9) ? y + 56 : y + 57;
    if (r.am === 0 && m <= 1) r.vs = y + 56;
    r.rashiS = Math.floor(sunS(sr) / 30);
    cache.set(key, r); return r;
  }

  function detail(y, m, d) {
    const dk = y + '-' + m + '-' + d; if (dcache.has(dk)) return dcache.get(dk);
    const out = detailCalc(y, m, d); dcache.set(dk, out); return out;
  }
  function detailCalc(y, m, d) {
    const r = day(y, m, d), sr = r.sr;
    const tEnd = endOf(tithiIdx, sr), nEnd = endOf(nakIdx, sr), yEnd = endOf(yogaIdx, sr), kEnd = endOf(karIdx, sr);
    const ti = r.ti, paksha = ti < 15 ? 'Shukla' : 'Krishna';
    const dayLen = r.ss - sr, part = dayLen / 8, night = r.nsr - r.ss;
    const RAHU = [8, 2, 7, 5, 6, 4, 3][r.wd];
    const rahu = [new Date(+sr + (RAHU - 1) * part), new Date(+sr + RAHU * part)];
    const ab = [new Date(+sr + 7 * dayLen / 15), new Date(+sr + 8 * dayLen / 15)];
    const DSEQ = ['Udveg','Char','Labh','Amrit','Kaal','Shubh','Rog'];
    const NSEQ = ['Shubh','Amrit','Char','Rog','Kaal','Labh','Udveg'];
    const dStart = [0, 3, 6, 2, 5, 1, 4][r.wd];  // index in DSEQ
    const nStart = [0, 2, 4, 6, 1, 3, 5][r.wd];  // index in NSEQ
    const chog = [];
    for (let i = 0; i < 8; i++) chog.push({ n: DSEQ[(dStart + i) % 7], s: new Date(+sr + i * part), e: new Date(+sr + (i + 1) * part), night: false });
    for (let i = 0; i < 8; i++) chog.push({ n: NSEQ[(nStart + i) % 7], s: new Date(+r.ss + i * night / 8), e: new Date(+r.ss + (i + 1) * night / 8), night: true });
    return {
      ...r, paksha, tithi: tithiName(ti), tNum: (ti % 15) + 1, tEnd,
      tNext: tithiName((ti + 1) % 30),
      nak: NAK[nakIdx(sr)], nEnd, nNext: NAK[(nakIdx(sr) + 1) % 27],
      yoga: YOGA[yogaIdx(sr)], yEnd, kar: karName(karIdx(sr)), kEnd,
      moonRashi: RASHI[Math.floor(moonS(sr) / 30)], sunRashi: RASHI[r.rashiS],
      rahu, abhijit: r.wd === 3 ? null : ab, chog,
      vin: period(isVin, r), pan: period(isPan, r),
      monthName: MONTH[r.pm], amName: MONTH[r.am], vaar: VAAR[r.wd],
    };
  }

  // festivals: [amanta month, tithi index 0..29, name, check time]
  const FEST = [
    [0, 0, 'Ugadi / Nav Samvat', 'rise'], [0, 8, 'Ram Navami', 'noon'], [0, 14, 'Hanuman Jayanti', 'rise'],
    [1, 2, 'Akshaya Tritiya', 'purv'], [4, 14, 'Raksha Bandhan', 'rise'], [4, 22, 'Krishna Janmashtami', 'mid'],
    [5, 3, 'Ganesh Chaturthi', 'noon'], [6, 0, 'Navratri aarambh', 'rise'], [6, 9, 'Dussehra', 'apr'],
    [6, 27, 'Dhanteras', 'set'], [6, 29, 'Diwali (Lakshmi Puja)', 'set', 'second'], [7, 0, 'Govardhan Puja', 'mu1'],
    [7, 1, 'Bhai Dooj', 'rise'], [7, 14, 'Kartik Purnima', 'rise'], [10, 4, 'Vasant Panchami', 'purv'],
    [10, 28, 'Maha Shivaratri', 'mid'], [11, 14, 'Holika Dahan', 'set'],
  ];   // Holi = day after Holika Dahan (handled below)

  function month(y, m) {
    const mk = y + '-' + m; if (mcache.has(mk)) return mcache.get(mk);
    const out = monthCalc(y, m); mcache.set(mk, out); return out;
  }
  function monthCalc(y, m) {
    const n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const days = [];
    for (let d = 1; d <= n; d++) days.push(day(y, m, d));
    // festivals — look at a window a few days around the month so month-edge cases are decided once
    const fest = {};
    const add = (d, s, k) => { (fest[d] = fest[d] || []).push({ s, k }); };
    const dayN = (yy, mm, dd) => { const t = new Date(Date.UTC(yy, mm, dd)); return day(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
    const win = []; for (let d = -4; d <= n + 5; d++) win.push(dayN(y, m, d));
    const inMonth = r => r.y === y && r.m === m;
    const at = (r, w) => { const L = r.ss - r.sr; return tithiIdx(w === 'rise' ? r.sr : w === 'set' ? r.ss : w === 'noon' ? new Date(+r.sr + L / 2) : w === 'apr' ? new Date(+r.sr + L * 0.7) : w === 'purv' ? new Date(+r.sr + L * 0.4) : w === 'mu1' ? new Date(+r.sr + 48 * 6e4) : new Date(+r.ss + (r.nsr - r.ss) / 2)); };
    const picked = {};
    for (const [mo, ti, nm, when, rule] of FEST) {
      const c = [];
      for (let i = 0; i + 1 < win.length; i++) {
        const r = win[i], nx = win[i + 1], a = at(r, when), b = at(nx, when);
        const skipped = a !== ti && b !== ti && ((ti - a + 30) % 30) < ((b - a + 30) % 30);   // tithi never touched the check time (kshaya)
        if (a !== ti && !skipped) continue;
        const am = skipped ? nx.am : r.am, adh = skipped ? nx.adhik : r.adhik;
        if (am !== mo || adh) continue;
        c.push({ i, direct: a === ti });
      }
      if (!c.length) continue;
      let pick = c[0];
      // Diwali: Amavasya in pradosh on both days -> the second day (Dharmasindhu "dinadvaye pradoshavyaptau para")
      // ...but only if on the second day it lasts at least 1 ghati (24 min) after sunset
      if (rule === 'second' && c[1] && c[1].i === c[0].i + 1 && c[0].direct && c[1].direct
          && tithiIdx(new Date(+win[c[1].i].ss + 24 * 6e4)) === ti) pick = c[1];
      picked[nm] = pick.i;
      if (inMonth(win[pick.i])) add(win[pick.i].d, nm, 'f');
    }
    // Holi: the day after Holika Dahan; moved one more day if a lunar eclipse is visible here that day (as in 2026)
    if (picked['Holika Dahan'] !== undefined) {
      let h = picked['Holika Dahan'] + 1;
      const lunar = r => eclipses(r.y, r.m).some(g => g.type === 'Chandra' && g.vis && istDay(g.pk) === r.d);
      if (win[h] && lunar(win[h])) h++;
      if (win[h] && inMonth(win[h])) add(win[h].d, 'Holi', 'f');
    }
    for (const r of days) if (r.ti === 10 || r.ti === 25) add(r.d, (r.ti === 10 ? 'Shukla' : 'Krishna') + ' Ekadashi', 'e');
    // sankranti: listed on the Hindu day (sunrise to sunrise) of the ingress.
    // Makar Sankranti festival: if the ingress is after sunset, it is kept on the next day (punya kaal).
    for (let i = 0; i + 1 < win.length; i++) {
      const r = win[i], ra = Math.floor(sunS(r.sr) / 30), rb = Math.floor(sunS(r.nsr) / 30);
      if (ra === rb) continue;
      if (rb === 9) {
        const T = endOf(d => Math.floor(sunS(d) / 30), r.sr, 30);
        const f = T <= r.ss ? r : win[i + 1];
        if (inMonth(f)) add(f.d, 'Makar Sankranti', 'f');
      } else if (inMonth(r)) add(r.d, RASHI[rb] + ' Sankranti', 's');
    }
    const ecl = eclipses(y, m);
    for (const g of ecl) add(istDay(g.pk), g.type + ' Grahan' + (g.vis ? '' : ' (yahan nahi dikhega)'), 'g');
    for (const r of days) { flags(r); r.viv = muhurat(r, 'vivah'); r.gri = muhurat(r, 'griha'); }
    return { days, fest, ecl };
  }


  // ---- ashubh periods: Vinchhudo (Moon in Vrishchika), Panchak (Moon in Kumbha+Meena) ----
  const isVin = d => Math.floor(moonS(d) / 30) === 7 ? 1 : 0;
  const isPan = d => moonS(d) >= 300 ? 1 : 0;
  function change(fn, d0, dir, maxH = 140) {
    const v = fn(d0); let a = +d0, b = a, st = dir * 36e5, found = false;
    for (let i = 0; i < maxH; i++) { b = a + st; if (fn(new Date(b)) !== v) { found = true; break; } a = b; }
    if (!found) return null;
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (fn(new Date(m)) === v) a = m; else b = m; }
    return new Date(dir > 0 ? b : a);
  }
  function period(fn, r) {
    const a = fn(r.sr), b = fn(r.nsr);
    if (!a && !b) return null;
    const s = a ? change(fn, r.sr, -1) : change(fn, r.sr, 1);
    const e = change(fn, s ? new Date(+s + 6e4) : r.sr, 1);
    return { s, e };
  }
  const flags = r => { if (r.fl) return r.fl; return r.fl = { vin: isVin(r.sr) || isVin(r.nsr) || isVin(new Date((+r.sr + +r.nsr) / 2)), pan: isPan(r.sr) || isPan(r.nsr) || isPan(new Date((+r.sr + +r.nsr) / 2)) }; };

  // ---- grahan ----
  const ecache = new Map();
  function eclipses(y, m) {
    const k = y * 12 + m; if (!ecache.has(k)) ecache.set(k, eclipsesCalc(y, m)); return ecache.get(k);
  }
  function eclipsesCalc(y, m) {
    const t0 = istMidnight(y, m, 1), t1 = istMidnight(y, m + 1, 1), out = [];
    let le = A.SearchLunarEclipse(new A.AstroTime(new Date(+t0 - 864e5)));
    while (le.peak.date < t1) {
      if (le.peak.date >= t0 && le.kind !== 'penumbral') {
        const pk = le.peak.date, s = new Date(+pk - le.sd_partial * 6e4), e = new Date(+pk + le.sd_partial * 6e4);
        let vis = false; for (let t = +s; t <= +e; t += 6e5) { if (A.Horizon(new A.AstroTime(new Date(t)), OBS, ...(() => { const eq = A.Equator(A.Body.Moon, new A.AstroTime(new Date(t)), OBS, true, true); return [eq.ra, eq.dec]; })(), 'normal').altitude > 0) { vis = true; break; } }
        out.push({ type: 'Chandra', kind: le.kind === 'total' ? 'Purn (Total)' : 'Khand (Partial)', s, pk, e, vis, sutak: vis ? new Date(+s - 9 * 36e5) : null });
      }
      le = A.NextLunarEclipse(le.peak);
    }
    let ge = A.SearchGlobalSolarEclipse(new A.AstroTime(new Date(+t0 - 864e5)));
    while (ge.peak.date < t1) {
      if (ge.peak.date >= t0) {
        const kindMap = { total: 'Purn (Total)', annular: 'Valayakar (Annular)', partial: 'Khand (Partial)', hybrid: 'Hybrid' };
        let loc = null; try { loc = A.SearchLocalSolarEclipse(new A.AstroTime(new Date(+ge.peak.date - 864e5)), OBS); } catch (_) {}
        const vis = loc && Math.abs(loc.peak.time.date - ge.peak.date) < 864e5 && (loc.peak.altitude > 0 || loc.partial_begin.altitude > 0 || loc.partial_end.altitude > 0);
        const s = vis ? loc.partial_begin.time.date : null, e = vis ? loc.partial_end.time.date : null;
        out.push({ type: 'Surya', kind: kindMap[ge.kind] || ge.kind, s, pk: vis ? loc.peak.time.date : ge.peak.date, e, vis, sutak: vis ? new Date(+s - 12 * 36e5) : null });
      }
      ge = A.NextGlobalSolarEclipse(ge.peak);
    }
    return out;
  }
  const istDay = dt => new Date(+dt + TZ * 6e4).getUTCDate();


  // ---- muhurat (panchang shuddhi) ----
  const NAKS = { vivah: [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26], griha: [3, 4, 11, 13, 16, 20, 22, 25, 26] };
  const BADT = { vivah: [3, 8, 13, 29, 18, 23, 28], griha: [3, 8, 13, 29, 18, 23, 28] }; // tithi idx 0..29 to avoid
  const SUNOK = { vivah: [0, 1, 2, 6, 7, 9, 10] };
  const GMONTH = [1, 2, 7, 8, 10, 11];                    // amanta months ok for griha pravesh
  function combust(d) {
    const t = new A.AstroTime(d), sun = A.GeoVector(A.Body.Sun, t, true);
    const ang = b => A.AngleBetween(sun, A.GeoVector(b, t, true));
    return { guru: ang(A.Body.Jupiter) < 11, shukra: ang(A.Body.Venus) < 7.3 };
  }
  function dayBlock(r, type) {
    // returns reason string if the whole day is out, else null
    const c = combust(r.sr);
    if (r.adhik) return 'Adhik maas';
    if (c.guru) return 'Guru ast';
    if (c.shukra) return 'Shukra ast';
    const am = r.am, ti = r.ti;
    const chatur = (am === 3 && ti >= 10) || am === 4 || am === 5 || am === 6 || (am === 7 && ti < 10);
    if (chatur) return 'Chaturmas';
    if (am === 11 && ti >= 7 && ti <= 14) return 'Holashtak';
    if (type === 'vivah' && !SUNOK.vivah.includes(Math.floor(sunS(r.sr) / 30))) return Math.floor(sunS(r.sr) / 30) === 8 || Math.floor(sunS(r.sr) / 30) === 11 ? 'Kharmas' : 'Surya ki rashi theek nahi';
    if (type === 'griha') {
      if (!GMONTH.includes(am)) return 'Is mahine mein nahi';
      if (r.wd === 0 || r.wd === 2) return 'Ravivar/Mangalvar';
      const sr = Math.floor(sunS(r.sr) / 30); if (sr === 8 || sr === 11) return 'Kharmas';
    }
    return null;
  }
  function muhurat(r, type) {
    if (dayBlock(r, type)) return [];
    const ts = [+r.sr]; let t = r.sr;
    for (const fn of [tithiIdx, nakIdx, karIdx]) { t = r.sr; for (let i = 0; i < 6; i++) { t = endOf(fn, t); if (t >= r.nsr) break; ts.push(+t); t = new Date(+t + 6e4); } }
    ts.push(+r.nsr); ts.sort((a, b) => a - b);
    const ok = [];
    for (let i = 0; i + 1 < ts.length; i++) {
      const a = ts[i], b = ts[i + 1]; if (b - a < 6e4) continue;
      const mid = new Date((a + b) / 2), k = karIdx(mid);
      const vishti = k >= 1 && k <= 56 && (k - 1) % 7 === 6;
      const good = NAKS[type].includes(nakIdx(mid)) && !BADT[type].includes(tithiIdx(mid)) && !vishti;
      if (!good) continue;
      const L = ok[ok.length - 1];
      const nk = NAK[nakIdx(mid)], tt = (tithiIdx(mid) < 15 ? 'Shukla ' : 'Krishna ') + tithiName(tithiIdx(mid));
      if (L && Math.abs(+L.e - a) < 6e4) { L.e = new Date(b); if (!L.naks.includes(nk)) L.naks.push(nk); if (!L.tis.includes(tt)) L.tis.push(tt); }
      else ok.push({ s: new Date(a), e: new Date(b), naks: [nk], tis: [tt] });
    }
    return ok.filter(x => x.e - x.s >= 20 * 6e4).map(x => ({ ...x, nak: x.naks.join(', '), ti: x.tis.join(', ') }));
  }

  const fmt = dt => { const t = new Date(+dt + TZ * 6e4); let h = t.getUTCHours(), mi = t.getUTCMinutes(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + String(mi).padStart(2, '0') + ' ' + ap; };
  const fmtD = dt => { const t = new Date(+dt + TZ * 6e4); return t.getUTCDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][t.getUTCMonth()]; };
  return { get LOC() { return LOC; }, CITIES, setLoc, dayBlock, muhurat, day, detail, month, fmt, fmtD, MONTH, tithiName, elong };
})();
if (typeof module !== 'undefined') module.exports = P;
