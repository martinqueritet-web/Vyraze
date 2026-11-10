import asyncio, os, json, sys
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
CL=json.load(open(sys.argv[1])); OUT=sys.argv[2]; ONLY=os.environ.get('ONLY'); PREV=os.environ.get('PREV')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page = await (await b.new_context(viewport={'width':960,'height':540})).new_page(); page.set_default_timeout(3600000)
        logs=[]; page.on('pageerror', lambda e: logs.append('PAGEERR:'+str(e)[:300]))
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        await page.goto('file:///mnt/user-data/outputs/asphalte.html?kit=1')
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate("document.getElementById('go').click()"); await page.wait_for_timeout(2500)
        await page.evaluate("Game.qAuto=false; Game.setQuality('high'); document.querySelectorAll('body > *:not(canvas)').forEach(e=>{ if(e.tagName!=='CANVAS') e.style.visibility='hidden'; }); Game.paused=true; window.requestAnimationFrame=function(){return 0;}; Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; this.run=false; };")
        for c in CL:
            if ONLY and c['id'] not in ONLY.split(','): continue
            d=os.path.join(OUT,c['id']); os.makedirs(d,exist_ok=True)
            print('setup', c['id'], await page.evaluate("(()=>{"+c['setup']+"})()"), flush=True)
            await page.wait_for_timeout(int(c.get('wait',4000)))
            await page.evaluate("(()=>{ for(let i=0;i<"+str(c.get('warm',30))+";i++) __pre(i); })()")
            n=c['n']; idx=[0,n//2,n-1] if PREV else range(n)
            for i in idx:
                await page.evaluate("__frame(%d)"%i)
                await page.screenshot(path=os.path.join(d,'f%04d.jpg'%i), type='jpeg', quality=92)
                if i%24==0: print(c['id'], i, flush=True)
        print(logs[:10]); await b.close()
asyncio.run(main())
