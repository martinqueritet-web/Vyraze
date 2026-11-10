# Vérification de fluidité dans Chromium : compilations tardives de shaders, redimensionnements dangereux (image noire),
# textures manquantes (erreurs WebGL), au fil d'un scénario : conduite rapide ville → campagne, caméras, sortie/entrée de voiture,
# bâtiment, poursuite 4 étoiles avec hélicoptère, prise d'une voiture, changements de qualité automatiques.
import asyncio, sys, json
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
MOB = len(sys.argv) > 1 and sys.argv[1] == 'mobile'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':844,'height':390} if MOB else {'width':960,'height':540}, has_touch=MOB, is_mobile=MOB, device_scale_factor=1)
        page = await ctx.new_page(); page.set_default_timeout(600000)
        logs=[]; page.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e))); page.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        if MOB: await page.add_init_script("Object.defineProperty(window,'ontouchstart',{value:null}); Object.defineProperty(screen,'width',{value:844}); Object.defineProperty(screen,'height',{value:390});")
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        progs0 = await page.evaluate('Game.renderer.info.programs.length')
        await page.evaluate('document.getElementById("go").click(); Game.timeScale=0;')
        async def frames(n):
            await page.evaluate(f'new Promise(r=>{{let k=0; const f=()=>(++k>{n}*2)?r():requestAnimationFrame(f); f();}})')
        async def step(name, js, n=3):
            await page.evaluate(js); await frames(n)
            rep = await page.evaluate('JSON.stringify(Object.assign(Perf.report(), {programs: Game.renderer.info.programs.length, mode: Game.mode, stars: Wanted.stars, helis: Police.helis.length}))')
            print(name.ljust(28), rep, flush=True)
        await step('départ (à pied, au hasard)', "Game.mode", 3)
        await step('monter en voiture', "Game.enterCar(true)", 2)
        await step('conduite rapide 1', "(()=>{ const v=Game.player; v.setPose(4*B-2.3, 400, 0); v.vel.set(0,0,50); })()", 4)
        await step('conduite rapide 2', "(()=>{ const v=Game.player; v.setPose(4*B-2.3, 900, 0); v.vel.set(0,0,50); })()", 4)
        await step('vers la campagne', "(()=>{ const v=Game.player; v.setPose(4797.8, 4300, 0); v.vel.set(0,0,50); })()", 6)
        await step('entre les deux villes', "(()=>{ const v=Game.player; v.setPose(4797.8, 4690, 0); v.vel.set(0,0,40); })()", 4)
        await step('hameau / petites routes', "(()=>{ const v=Game.player; v.setPose(-4802.2, 1200, 0); v.vel.set(0,0,35); })()", 6)
        await step('station / aire', "(()=>{ const v=Game.player; v.setPose(-4802.2, -2200, 0); v.vel.set(0,0,35); })()", 4)
        await step('route de montagne : lacets', "(()=>{ const S=Scenic.S, p=S.find(q=>q.s>2600); const v=Game.player; v.setPose(p.x, p.z, Math.atan2(p.tx,p.tz)); v.pos.y=p.e; v.vel.set(p.tx*15,0,p.tz*15); })()", 5)
        await step('route de montagne : corniche', "(()=>{ const S=Scenic.S, p=S.find(q=>q.s>5400); const v=Game.player; v.setPose(p.x, p.z, Math.atan2(p.tx,p.tz)); v.pos.y=p.e; v.vel.set(p.tx*20,0,p.tz*20); })()", 5)
        await step('route de montagne : viaduc', "(()=>{ const S=Scenic.S, p=S.find(q=>q.tag==='via'); const v=Game.player; v.setPose(p.x, p.z, Math.atan2(p.tx,p.tz)); v.pos.y=p.e; v.vel.set(p.tx*25,0,p.tz*25); })()", 5)
        await step('retour ville', "(()=>{ const v=Game.player; v.setPose(4*B-2.3, 60, 0); v.vel.set(0,0,0); })()", 6)
        for k in range(4): await step('caméra %d' % ((k+1)%4), "Input.press('cam')", 2)
        await step('sortir à pied', "Game.exitCar()", 3)
        await step('entrer bâtiment', "(()=>{ let d=null; for(const [,c] of Streamer.chunks) for(const x of c.doors) if(!d) d=x; if(d){ Foot.pos.set(d.x,CURB,d.z); Game.enterBuilding(d); window._d=d; } })()", 3)
        await step('ressortir', "Game.exitBuilding()", 3)
        await step('prendre une voiture', "(()=>{ let col=null,bd=1e9; for(const [,ch] of Streamer.chunks) for(const c of ch.colliders) if(c.type==='parked'&&c.rec&&!c.dead&&CAR_TYPES[c.carType]&&c.rec.y<1){const d=Math.hypot(c.x-Foot.pos.x,c.z-Foot.pos.z); if(d<bd){bd=d;col=c;}} Foot.pos.set(col.maxX+0.6,CURB,col.z); Game.enterCar(); })()", 3)
        await step('poursuite 4 étoiles', "(()=>{ Wanted.crime(600,true); Wanted.stars=4; Wanted.heat=Math.max(Wanted.heat,450); Police.heliT=0; })()", 10)
        await step('qualité auto ↓', "(()=>{ const i=Q_ORDER.indexOf(Game.qKey); if(i>0) Game.setQuality(Q_ORDER[i-1], false, true); })()", 3)
        await step('qualité auto ↑', "(()=>{ const i=Q_ORDER.indexOf(Game.qKey); if(i<3) Game.setQuality(Q_ORDER[i+1], false, true); })()", 3)
        await step('résolution 70 %', "(()=>{ Game.prScale=0.7; Perf.requestPR(); })()", 3)
        await step('carte', "BigMap.toggle(true)", 2)
        await step('fermer carte', "BigMap.toggle(false)", 2)
        r = await page.evaluate('JSON.stringify({programsAtStart: %d, programs: Game.renderer.info.programs.length, report: Perf.report()})' % progs0)
        print('BILAN', r)
        print('SHADERS TARDIFS', await page.evaluate('JSON.stringify(Perf.lateNames)'))
        print('LOGS', [l for l in logs if 'GPU stall' not in l][:12])
        await b.close()
asyncio.run(main())
