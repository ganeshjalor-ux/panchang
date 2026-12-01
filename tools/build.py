"""Joins src/ui.html + vendor libs + src/core.js + fonts into ONE offline file:
   app/src/main/assets/index.html  (used by the Android app)
   dist/index.html                 (same file, for preview)
Run:  python3 tools/build.py"""
import base64, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()

html = rd('src', 'ui.html')
astro = rd('vendor', 'astronomy.browser.min.js').replace('</script', '<\\/script')
core = rd('src', 'core.js')

faces = ''
for w in (400, 500, 600, 700):
    b = base64.b64encode(open(os.path.join(ROOT, 'vendor', 'fonts', f'outfit-latin-{w}-normal.woff2'), 'rb').read()).decode()
    faces += f"@font-face{{font-family:Outfit;font-style:normal;font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b}) format('woff2')}}\n"

# offline: drop Google Fonts links, inline the font instead
html = re.sub(r'<link rel="preconnect"[^>]*>\n?', '', html)
html = re.sub(r'<link href="https://fonts.googleapis.com[^>]*>\n?', '<style>' + faces + '</style>\n', html)
html = html.replace('<script>/*ASTRO*/</script>', '<script>' + astro + '</script>')
html = html.replace('<script>/*CORE*/</script>', '<script>' + core + '</script>')
assert 'fonts.googleapis' not in html and '/*ASTRO*/' not in html and '/*CORE*/' not in html

for out in (('app', 'src', 'main', 'assets', 'index.html'), ('dist', 'index.html')):
    path = os.path.join(ROOT, *out)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf-8').write(html)
    print('wrote', '/'.join(out), round(len(html.encode()) / 1024), 'KB')
