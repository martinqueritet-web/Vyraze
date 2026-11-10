import asyncio, sys, json
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
Q=sys.argv[1] if len(sys.argv)>1 else 'med'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page = await (await b.new_context(viewport={'width':960,'height':540})).new_page(); page.set_default_timeout(300000)
        logs=[]; page.on('pageerror', lambda e: logs.append(str(e)))
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate(f'document.getElementById("go").click(); Game.setQuality("{Q}");')
        await page.wait_for_timeout(4000)
        import os
        for pos in json.loads(os.environ.get('POS','[[477,60],[-597.7,700],[-1922.3,2440]]')):
            r = await page.evaluate('''(p)=>{ Game.player.setPose(p[0],p[1],0); Cam._first=true; Streamer.update(p[0],p[1],0,true); for(let i=0;i<5;i++) Game.tick(1/60);
              const R=Game.renderer; R.info.autoReset=false; const t0=performance.now(); for(let i=0;i<3;i++){ R.info.reset(); Game.render(); } R.getContext().finish(); const t1=performance.now();
              let pk=0, hi=0; for (const k in CarPool.pools){ pk+=CarPool.pools[k][2].count+CarPool.pools[k][1].count; hi+=CarPool.pools[k][0].count; }
              const tt=performance.now(); for(let i=0;i<5;i++) Game.tick(1/60); const t2=performance.now();
              const cat={}; const add=(k,n)=>{cat[k]=(cat[k]||0)+n;};
              Game.scene.traverseVisible(o=>{ if(!o.isMesh) return; const g=o.geometry; const n=(g.index?g.index.count:g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);
                let k='autre'; if (o.material===CarPool.mat) k='garees'; else if (o.material && o.material.userData && o.material.userData.u) k='trafic'; else if (o.userData.flora) k='arbres'; else if (o.parent===Peds.crowd.group) k='foule'; else if (o.parent===Peds.crowdLo.group) k='fouleLoin'; else if (o.isInstancedMesh) k='inst_'+(o.material.name||o.geometry.uuid.slice(0,4)); else k='mesh';
                add(k,n); add('#'+k,1); });
              const top=Object.entries(cat).filter(e=>!e[0].startsWith('#')).sort((a,b)=>b[1]-a[1]).slice(0,12).map(e=>e[0]+':'+(e[1]/1000).toFixed(0)+'k/'+cat['#'+e[0]]);
              return {top, calls:R.info.render.calls, tris:R.info.render.triangles, renderMs:((t1-t0)/3).toFixed(0), tickMs:((t2-tt)/5).toFixed(1), parkedLo:pk, parkedHi:hi, traffic:Traffic.cars.length}; }''', list(pos))
            print(pos, json.dumps(r), flush=True)
        print('errors', logs[:5])
        await b.close()
asyncio.run(main())
