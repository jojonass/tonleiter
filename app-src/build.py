#!/usr/bin/env python3
"""Inline abcjs + app scripts into one offline HTML file: dist/tonleiter.html"""
import pathlib
root = pathlib.Path(__file__).parent
html = (root / 'src/index.html').read_text()
order = ['node_modules/abcjs/dist/abcjs-basic-min.js', 'src/detect.js', 'src/theory.js', 'src/abcbuild.js',
         'src/elise-data.js', 'src/curriculum.js', 'src/library-data.js', 'src/library.js', 'src/fingering.js', 'src/guide.js', 'src/core.js', 'src/ui.js', 'src/game.js', 'src/runner.js', 'src/stats.js', 'src/importer.js']
parts = []
for f in order:
    js = (root / f).read_text().replace('</script', '<\\/script')
    parts.append(f'<script>/* {pathlib.Path(f).name} */\n{js}\n</script>')
out = root / 'dist/tonleiter.html'
out.parent.mkdir(exist_ok=True)
full = html.replace('<!--SCRIPTS-->', '\n'.join(parts))
import base64, re
fav = 'data:image/png;base64,' + base64.b64encode((root / 'pwa/icons/favicon-32.png').read_bytes()).decode()
single = re.sub(r'<link rel="manifest"[^>]*>\n?', '', full)
single = re.sub(r'<link rel="apple-touch-icon"[^>]*>\n?', '', single).replace('href="icons/favicon-32.png"', 'href="' + fav + '"')
out.write_text(single)
print(out, round(out.stat().st_size / 1024), 'KB')
# installable web app (PWA) for GitHub Pages
import shutil, hashlib
site = root / 'site'
if site.exists(): shutil.rmtree(site)
(site / 'icons').mkdir(parents=True)
(site / 'index.html').write_text(full)
shutil.copy(root / 'pwa/manifest.webmanifest', site)
for f in (root / 'pwa/icons').iterdir(): shutil.copy(f, site / 'icons' / f.name)
ver = hashlib.sha1(full.encode()).hexdigest()[:8]
(site / 'sw.js').write_text((root / 'pwa/sw.js').read_text().replace('__VERSION__', ver))
(site / '.nojekyll').write_text('')
print(site, 'version', ver)
