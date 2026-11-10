import asyncio, sys
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':480,'height':270})
        page = await ctx.new_page(); page.set_default_timeout(200000)
        logs=[]
        page.on('console', lambda m: logs.append(m.type+': '+m.text[:300]))
        page.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        res = await page.evaluate('''(()=>{
          const r=Game.renderer, gl=r.getContext(), out={};
          const sample=()=>{ Game.render(); const px=new Uint8Array(4); const pts=[[240,60],[240,200],[100,150],[380,150]]; return pts.map(([x,y])=>{ gl.readPixels(x,270-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); return Array.from(px.slice(0,3)).join(','); }).join(' | '); };
          out.base=sample();
          out.sun=Game.sun.intensity.toFixed(2)+' hemi '+Game.hemi.intensity.toFixed(2)+' exp '+r.toneMappingExposure.toFixed(2)+' fog '+Game.scene.fog.near+'-'+Game.scene.fog.far+' col '+Game.scene.fog.color.getHexString();
          const env=Game.scene.environment; Game.scene.environment=null; out.noEnv=sample(); Game.scene.environment=env;
          const f=Game.scene.fog; Game.scene.fog=null; out.noFog=sample(); Game.scene.fog=f;
          out.info=JSON.stringify(r.info.render)+' programs '+r.info.programs.length;
          const m=new THREE.MeshBasicMaterial({color:0xff0000}); Game.scene.overrideMaterial=m; out.basic=sample();
          const s=new THREE.MeshStandardMaterial({color:0xffffff}); Game.scene.overrideMaterial=s; out.std=sample(); Game.scene.overrideMaterial=null;
          return out; })()''')
        for k,v in res.items(): print(k, v)
        print('\n'.join(logs[:20]))
        await b.close()
asyncio.run(main())
