import asyncio
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); page.set_default_timeout(240000)
        logs=[]; page.on('pageerror', lambda e: logs.append(str(e)))
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        await page.add_init_script("Object.defineProperty(window,'ontouchstart',{value:null});")
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate('document.getElementById("go").click(); Game.setQuality("low"); Game.timeScale=0; Traffic.target=0; for(const c of [...Traffic.cars]) Traffic.remove(c);')
        # simulate pointer events in-page (multi-touch: wheel + gas)
        res = await page.evaluate('''(async()=>{
          const ev=(el,type,id,x,y)=>el.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:id===1}));
          const sleep=ms=>new Promise(r=>setTimeout(r,ms));
          const frames=n=>new Promise(r=>{const s=Game.frameN; const f=()=>Game.frameN>=s+n?r():requestAnimationFrame(f); f();});
          const out={};
          const gas=document.getElementById('pedal-gas'), wheel=document.getElementById('wheel'), brake=document.getElementById('pedal-brake');
          const gr=gas.getBoundingClientRect(), wr=wheel.getBoundingClientRect(); const cx=wr.left+wr.width/2, cy=wr.top+wr.height/2, R=wr.width*0.42;
          out.layout={gas:[gr.left|0,gr.top|0,gr.width|0,gr.height|0], wheel:[wr.left|0,wr.top|0,wr.width|0], mode:document.body.dataset.mode, touch:document.body.classList.contains('touch')};
          ev(gas,'pointerdown',2,gr.left+20,gr.top+40); await frames(25);
          out.afterGas={kmh:Math.round(Game.player.speed*3.6), thr:Input.thr.toFixed(2)};
          // tourner le volant de 90° vers la droite (haut → droite)
          ev(wheel,'pointerdown',1,cx,cy-R);
          for(let a=0;a<=90;a+=10){ const r=a*Math.PI/180; ev(wheel,'pointermove',1,cx+Math.sin(r)*R,cy-Math.cos(r)*R); }
          await frames(3);
          out.wheelTurned={wheelDeg:Math.round(Input.touch.wheel*180/Math.PI), steer:Input.steer.toFixed(2), css:document.getElementById('wheel-rot').style.transform};
          const y0=Game.player.yaw; await frames(10); out.yawChange=(Game.player.yaw-y0).toFixed(3);
          ev(wheel,'pointerup',1,cx+R,cy); await frames(20);
          out.released={wheelDeg:Math.round(Input.touch.wheel*180/Math.PI), steer:Input.steer.toFixed(2)};
          ev(gas,'pointerup',2,0,0); ev(brake,'pointerdown',3,brake.getBoundingClientRect().left+20,brake.getBoundingClientRect().top+30); await frames(40);
          out.braked={kmh:Math.round(Game.player.speed*3.6), brk:Input.brk.toFixed(2), reverse:Game.player.reverse}; ev(brake,'pointerup',3,0,0);
          document.getElementById('b-cam').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); await frames(2); out.cam=Cam.mode;
          document.getElementById('b-exit').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); await frames(3); out.modeAfterExit=Game.mode;
          const joy=document.getElementById('joy'), jr=joy.getBoundingClientRect();
          out.joyVisible=getComputedStyle(joy).display; const p0=Game.player.pos.clone(); const f0=Foot.pos.clone();
          ev(joy,'pointerdown',4,jr.left+jr.width/2,jr.top+jr.height/2); ev(joy,'pointermove',4,jr.left+jr.width/2,jr.top+5); await frames(20);
          out.walked=Foot.pos.distanceTo(f0).toFixed(2); ev(joy,'pointerup',4,0,0);
          return out; })()''')
        for k,v in res.items(): print(k, v)
        await page.screenshot(path='/home/claude/game/shots/r_touch_after.png')
        print('errors', logs)
        await b.close()
asyncio.run(main())
