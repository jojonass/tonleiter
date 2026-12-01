from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width':1280,'height':900}); pg = ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/'); pg.wait_for_timeout(1500)
    print('secure:', pg.evaluate('isSecureContext'), '| SW ready:', pg.evaluate("navigator.serviceWorker.ready.then(r=>!!r.active)"))
    pg.reload(); pg.wait_for_timeout(800)
    print('controlled after reload:', pg.evaluate('!!navigator.serviceWorker.controller'))
    cdp = ctx.new_cdp_session(pg)
    man = cdp.send('Page.getAppManifest'); print('manifest errors:', man.get('errors'), '| url:', man.get('url'))
    inst = cdp.send('Page.getInstallabilityErrors'); print('installability errors:', inst)
    ctx.set_offline(True); pg.reload(); pg.wait_for_timeout(800)
    print('offline load ok:', pg.evaluate("!!document.querySelector('.tower') || !!document.querySelector('.modal')"), '| title:', pg.title())
    ctx.set_offline(False)
    pg.evaluate("location.hash='settings'"); pg.wait_for_timeout(300)
    print('settings install text:', pg.inner_text('.set').split('Install as a desktop app')[1][:160].replace('\n',' '))
    print('ERRORS', errs); b.close()
