import asyncio, sys
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
OUT=sys.argv[1]; JS=sys.argv[2] if len(sys.argv)>2 else ''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':960,'height':540})
        page = await ctx.new_page(); page.set_default_timeout(240000)
        logs=[]; page.on('pageerror', lambda e: logs.append(str(e))); page.on('console', lambda m: logs.append(m.type+':'+m.text[:300]) if m.type in ('error','warning') else None)
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        import os
        if os.environ.get('INIT'): await page.add_init_script(os.environ['INIT'])
        await page.route('**/*', route)
        await page.goto('file:///mnt/user-data/outputs/asphalte.html'+os.environ.get('URLQ',''))
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate('''(()=>{ document.getElementById("go").click(); Game.setQuality("med"); Game.timeScale=0; Game.tod=11; })()''')
        await page.wait_for_timeout(600)
        await page.evaluate('''(()=>{ Game.paused=true; document.querySelectorAll('.hud,#b-menu').forEach(e=>e.style.display='none'); Game.updateEnv(0.001); })()''')
        shots = open(__import__('os').environ.get('STEPS','/home/claude/game/tests/studio_steps.js')).read().split('//---')
        for k, js in enumerate(shots):
            if not js.strip(): continue
            await page.evaluate(js)
            await page.wait_for_timeout(int(__import__('os').environ.get('WAITMS','1400')))
            (await page.screenshot(path=f'/home/claude/game/shots/{OUT}_{k}.png'))
        print('errors', logs[:8], logs[-4:])
        await b.close()
asyncio.run(main())
