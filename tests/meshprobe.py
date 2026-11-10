import asyncio, sys, json
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page = await (await b.new_context(viewport={'width':960,'height':540})).new_page(); page.set_default_timeout(300000)
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate('document.getElementById("go").click(); Game.setQuality("med");')
        await page.wait_for_timeout(3000)
        r = await page.evaluate('''()=>{ const cnt={}; const M2=new Map(Object.entries(M).map(([k,v])=>[v,k]));
          Game.scene.traverseVisible(o=>{ if(!o.isMesh||o.isInstancedMesh) return; let k=M2.get(o.material)||(o.material&&o.material.type)||'?';
            let p=o; let tag=''; while(p){ if(p.userData&&p.userData.tag){tag=p.userData.tag;break;} p=p.parent; }
            if (PMat && Object.values(PMat).includes(o.material)) k='police:'+k; cnt[k]=(cnt[k]||0)+1; });
          return Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,25); }''')
        print(json.dumps(r))
        await b.close()
asyncio.run(main())
