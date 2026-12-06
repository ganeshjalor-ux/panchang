# Makes tests/ref-swisseph-2024-2029.json:  pip install pyswisseph && python3 tools/make-ref.py 2024-03-11 2001 && mv ref.json tests/ref-swisseph-2024-2029.json
# Independent reference: Swiss Ephemeris (Moshier), Lahiri ayanamsa
import swisseph as swe, json, sys, datetime as dt
swe.set_sid_mode(swe.SIDM_LAHIRI)
F = swe.FLG_MOSEPH
LOCS = {'vijayawada': (80.6480, 16.5062, 20), 'jalore': (72.6156, 25.3445, 180)}
def lon(jd, b): return swe.calc_ut(jd, b, F)[0][0]
def ay(jd): return swe.get_ayanamsa_ut(jd)
def el(jd): return (lon(jd, swe.MOON) - lon(jd, swe.SUN)) % 360
def ti(jd): return int(el(jd) // 12)
def nk(jd): return int(((lon(jd, swe.MOON) - ay(jd)) % 360) // (360 / 27))
def yg(jd): return int(((lon(jd, swe.MOON) + lon(jd, swe.SUN) - 2 * ay(jd)) % 360) // (360 / 27))
def end(fn, jd):
    v = fn(jd); a = jd; b = a
    for _ in range(40):
        b = a + 1 / 24
        if fn(b) != v: break
        a = b
    for _ in range(25):
        m = (a + b) / 2
        if fn(m) == v: a = m
        else: b = m
    return b
start = dt.date.fromisoformat(sys.argv[1]); days = int(sys.argv[2]); out = {}
for name, (lo, la, h) in LOCS.items():
    rows = []
    for i in range(days):
        d = start + dt.timedelta(days=i)
        jd0 = swe.julday(d.year, d.month, d.day, 0) - 5.5 / 24        # IST midnight in UT
        r = swe.rise_trans(jd0, swe.SUN, swe.CALC_RISE, (lo, la, h), 1013.25, 15, F)[1][0]
        s = swe.rise_trans(r, swe.SUN, swe.CALC_SET, (lo, la, h), 1013.25, 15, F)[1][0]
        rows.append([d.isoformat(), r, s, ti(r), nk(r), yg(r), end(ti, r), end(nk, r), end(yg, r)])
    out[name] = rows
json.dump(out, open('ref.json', 'w'))
print('ok', sum(len(v) for v in out.values()))
