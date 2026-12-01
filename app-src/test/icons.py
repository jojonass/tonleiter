from playwright.sync_api import sync_playwright
svg = open('/home/claude/tower/pwa/icon.svg').read()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for size, name, pad in [(512,'icon-512.png',0),(192,'icon-192.png',0),(512,'maskable-512.png',0.1),(180,'apple-touch-icon.png',0),(32,'favicon-32.png',0)]:
        pg = b.new_page(viewport={'width':size,'height':size})
        inner = int(size*(1-2*pad))
        pg.set_content(f"<html><body style='margin:0;background:#151210;display:grid;place-items:center;width:{size}px;height:{size}px'><div style='width:{inner}px;height:{inner}px'>{svg.replace('<svg ', '<svg width=\"100%\" height=\"100%\" ',1)}</div></body></html>")
        pg.screenshot(path=f'/home/claude/tower/pwa/icons/{name}', omit_background=False); pg.close()
    b.close()
print('ok')
