# Panchang Calendar

English calendar ke saath Hindu / Rajasthani panchang: tithi, nakshatra, yoga, karana, tyohar, Grahan, Vinchhudo, Panchak, Choghadiya, Rahu Kaal, Vivah aur Griha Pravesh muhurat.
Sab calculation phone par **offline** hota hai. Koi server, internet ya data download nahi.

APK: **Releases** section se download karein (har push par GitHub apne aap nayi APK banata hai).

## Folder structure

| Folder / file | Kya hai |
|---|---|
| `src/core.js` | Panchang ka saara calculation (tithi, nakshatra, tyohar, grahan, muhurat). Sirf math, koi screen code nahi. |
| `src/ui.html` | App ki screen (calendar, cards, settings) |
| `vendor/` | Bahar ki free libraries: Astronomy Engine (Suraj/Chand ki position, MIT license) aur Outfit font (OFL) |
| `tools/build.py` | `src` + `vendor` ko jod kar ek offline file banata hai: `app/src/main/assets/index.html` |
| `tests/verify-swisseph.js` | Mar 2024 se Sep 2029 tak (2001 din) Vijayawada + Jalore: suryoday, suryast, tithi, nakshatra, yoga aur unke end time, aur saare Grahan — Swiss Ephemeris se. |
| `tests/verify-2026.js` | 2026 ke 365 din Drik Panchang (Vijayawada) se |
| `tests/verify-festivals.js` | 2024–2026 ke tyohar Drik Panchang se |
| `tools/make-ref.py` | Swiss Ephemeris reference data banane ki script |
| `app/` | Android app (WebView + GPS location + dark mode) |
| `.github/workflows/build-apk.yml` | build.py → test → APK → Release |

## Badlav kaise karein
1. `src/` mein change karein
2. `python3 tools/build.py`
3. `node tests/verify-swisseph.js && node tests/verify-2026.js && node tests/verify-festivals.js`
4. Push karein, APK apne aap ban jaayegi

Koi bhi test fail ho to GitHub APK nahi banata.
