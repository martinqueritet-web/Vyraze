import asyncio, sys
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
OUT=sys.argv[1] if len(sys.argv)>1 else 'portrait'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':960,'height':540})
        page = await ctx.new_page(); page.set_default_timeout(240000)
        logs=[]; page.on('pageerror', lambda e: logs.append(str(e)))
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate('''(()=>{ document.getElementById("go").click(); Game.setQuality("med"); Game.timeScale=0; Game.tod=10.5; })()''')
        await page.wait_for_timeout(800)
        await page.evaluate("""(()=>{ Game.paused=true; document.querySelectorAll('.hud,#b-menu').forEach(e=>e.style.display='none');
            Peds.crowd.group.visible=false; window.CR=new CrowdRenderer(10,true); Game.scene.add(CR.group);
            window.APPS=[11,23,35,47,59,71,83,95,107,119].map(sd=>makeAppearance(sd*7919)); APPS.forEach(a=>CR.alloc(a)); Game.updateEnv(0.001); })()""")
        shots = [
          ('a', 'cx-3+k*1.0', 'cz', '0', "'walk'", '1.4', 'cx, CURB+1.45, cz+4.6', 'cx, CURB+1.0, cz', 7),
          ('b', 'cx-3+k*1.0', 'cz', '0', "k===3?'chat':k===5?'text':'idle'", '0', 'cx, CURB+1.45, cz+4.6', 'cx, CURB+1.0, cz', 7),
          ('c', 'cx', 'cz-2.4+k*1.6', '0', "k===3?'sit':'walk'", 'k===2?4.4:1.4', 'cx+4.6, CURB+1.1, cz', 'cx, CURB+0.9, cz', 4),
          ('d', 'cx-0.3+k*0.6', 'cz', 'Math.PI*0.15', "'idle'", '0', 'cx+0.2, CURB+1.6, cz+1.25', 'cx+0.2, CURB+1.5, cz', 2),
        ]
        for name, X, Z, YAW, MODE, SPD, CAM, LOOK, N in shots:
            for ph in ([0.0, 1.6] if name=='c' else [0.0]):
                await page.evaluate(f"""(()=>{{ const cx=440, cz=-55; const c=Game.camera; c.position.set({CAM}); c.lookAt({LOOK}); c.fov=40; c.updateProjectionMatrix();
                  for(let k=0;k<10;k++) poseHuman(CR,k,APPS[k],{{x:0,y:-50,z:0,yaw:0,fall:0,mode:'idle',phase:0,speed:0,t:0}});
                  for(let k=0;k<{N};k++) poseHuman(CR,k,APPS[k],{{x:{X},y:CURB,z:{Z},yaw:{YAW},fall:0,mode:{MODE},phase:k*1.3+{ph},speed:{SPD},headYaw:0,gesture:k===3?1:0,t:k,lean:0,nod:0,textWalk:false}});
                  CR.commit(); }})()""")
                await page.wait_for_timeout(1300)
                await page.screenshot(path=f'/home/claude/game/shots/{OUT}_{name}{"" if ph==0 else "2"}.png')
        print('errors', logs)
        await b.close()
asyncio.run(main())
