import asyncio, sys, json
from playwright.async_api import async_playwright
THREE=open('/home/claude/game/node_modules/three/build/three.min.js').read()
SCEN=sys.argv[1]; W,H=(844,390) if SCEN=='mobile' else (960,540)
STEPS={
 'drive':[('js','Game.setQuality("med")'),('wait',1500),('shot','a_start'),('key_down','KeyW'),('wait',3000),('key_up','KeyW'),('shot','b_fast'),('key','KeyC'),('wait',600),('shot','c_close'),('key','KeyC'),('wait',600),('shot','d_cockpit'),('key','KeyC'),('wait',600),('shot','e_driver'),('key','KeyC')],
 'world':[('js','Game.setQuality("med"); Game.timeScale=0'),('js','Game.player.setPose(-597.7,700,Math.PI); Cam._first=true; Streamer.update(-597,700,0,true)'),('wait',1500),('shot','f_city'),
          ('js','Game.player.setPose(-1922.3,2440,Math.PI); Cam._first=true; Streamer.update(-1922,2440,0,true)'),('wait',1500),('shot','g_suburb'),
          ('js','Game.player.setPose(4797.8,4400,0); Cam._first=true; Streamer.update(4797,4400,0,true); FarTerrain.update(4797,4400,true)'),('wait',1500),('shot','h_nature'),
          ('js','Game.player.setPose(4797.8,4690,0); Cam._first=true; Streamer.update(4797,4690,0,true)'),('wait',1500),('shot','i_bridge')],
 'night':[('js','Game.setQuality("med"); Game.timeScale=0; Game.tod=21.5'),('wait',1500),('shot','j_night'),('js','Game.weather.state="pluie"; Game.applyWeather(); Game.weather.cloud=0.95; Game.weather.rain=1; Env.wet=1; Game.tod=14'),('wait',1500),('shot','k_rain')],
 'interior':[('js','Game.setQuality("med"); Game.timeScale=0'),('js','(()=>{ let d=null; for(const [,c] of Streamer.chunks) for(const x of c.doors) if(!d) d=x; Game.exitCar(); Foot.pos.set(d.x,0.15,d.z); Foot.yaw=Math.atan2(d.b.acc.x-d.x,d.b.acc.z-d.z); Cam.footYaw=Foot.yaw; window._d=d; })()'),('wait',1200),('shot','l_door'),
          ('js','Game.enterBuilding(window._d)'),('wait',1000),('shot','m_int1'),('js','Cam.fpsYaw=2.4'),('wait',500),('shot','m_int2'),
          ('js','(()=>{ const b={id:"tt",w:12,d:10,acc:{kind:"house2",seed:7,x:0,z:0}}; Game.exitDoor=window._d; Game.interior=Interior.get(b); Foot.pos.set(-2,0,-2); Cam.fpsYaw=0.6; })()'),('wait',800),('shot','m_int3')],
 'police':[('js','Game.setQuality("med"); Game.timeScale=0; Wanted.crime(260,true)'),('key_down','KeyW'),('wait',9000),('key_up','KeyW'),('key_down','Space'),('wait',2500),('key_up','Space'),('shot','n_police'),('wait',3000),('shot','o_police2')],
 'people':[('js','Game.setQuality("med"); Game.timeScale=0'),('wait',1500),
   ('js','(()=>{ Game.exitCar(); const g=Peds.list.find(p=>p.state==="chat")||Peds.list[0]; Foot.pos.set(g.pos.x+2.6,CURB,g.pos.z+2.6); Foot.yaw=Math.atan2(-2.6,-2.6); Cam.footYaw=Foot.yaw; Cam.footPitch=0.05; })()'),('wait',1200),('shot','s_people_close'),
   ('js','(()=>{ const g=Peds.list.filter(p=>p.state==="walk").sort((a,b)=>a.pos.distanceTo(Foot.pos)-b.pos.distanceTo(Foot.pos))[0]; Foot.pos.set(g.pos.x+3.5,CURB,g.pos.z); Foot.yaw=-Math.PI/2; Cam.footYaw=-Math.PI/2; Cam.footPitch=0.0; })()'),('wait',1200),('shot','t_people_walk'),
   ('js','(()=>{ Game.enterCar(true); Game.player.setPose(477.7,40,0); Cam._first=true; Cam.mode=0; })()'),('wait',1500),('shot','u_street')],
 'inside':[('js','Game.setQuality("med"); Game.timeScale=0'),('wait',1000),
   ('js','(()=>{ Game.exitCar(); let d=null; for(const [,c] of Streamer.chunks) for(const x of c.doors) if(!d&&x.b.acc.kind==="lobby") d=x; Foot.pos.set(d.x,CURB,d.z); Game.enterBuilding(d); Cam.fpsYaw=0.25; })()'),('wait',1500),('shot','w_lobby'),
   ('js','(()=>{ const b={id:"shopT",w:22,d:14,acc:{kind:"shop",seed:4242,x:0,z:0}}; Game.interior=Interior.get(b); const it=Game.interior; Foot.pos.set(it.exit.x-0.5,0,-it.D/2+1.4); Cam.fpsYaw=-0.2; })()'),('wait',2500),('shot','w_shop'),
   ('js','(()=>{ const b={id:"houseT",w:13,d:10,acc:{kind:"house",seed:777,x:0,z:0}}; Game.interior=Interior.get(b); const it=Game.interior; Foot.pos.set(it.exit.x+0.6,0,-it.D/2+1.4); Cam.fpsYaw=-0.6; })()'),('wait',1500),('shot','w_house')],
 'cars':[('js','Game.setQuality("med"); Game.timeScale=0'),('wait',2500),('shot','x_cars_start'),('js','(()=>{ Game.exitCar(); const c=Traffic.cars.filter(c=>c.type!=="police").sort((a,b)=>a.pos.distanceTo(Foot.pos)-b.pos.distanceTo(Foot.pos))[0]; Foot.pos.set(c.pos.x+4,CURB,c.pos.z+4); Foot.yaw=Math.atan2(c.pos.x-Foot.pos.x,c.pos.z-Foot.pos.z); Cam.footYaw=Foot.yaw; })()'),('wait',1500),('shot','x_cars_foot'),('js','Game.player.setPose(-1922.3,2440,Math.PI); Game.enterCar(true); Cam._first=true; Streamer.update(-1922,2440,0,true)'),('wait',2500),('shot','x_cars_sub')],
 'take':[('js','Game.setQuality("med"); Game.timeScale=0'),('wait',2000),('js','(()=>{ let col=null,bd=1e9; const v=Game.player; for(const [,ch] of Streamer.chunks) for(const c of ch.colliders) if(c.type==="parked"&&c.rec&&CAR_TYPES[c.carType]){const d=Math.hypot(c.x-v.pos.x,c.z-v.pos.z); if(d<bd){bd=d;col=c;}} Game.exitCar(); Foot.pos.set(col.maxX+0.6,CURB,col.z); Game.enterCar(); Cam._first=true; })()'),('wait',1500),('shot','y_take_chase'),('js','(()=>{ const p=Game.player; Input.keys.KeyW=true; for(let i=0;i<120;i++){ Game.tick(1/60);} Input.keys.KeyW=false; })()'),('wait',800),('shot','y_take_drive'),('js','Cam.mode=2'),('wait',800),('shot','y_take_hood'),('js','Game.exitCar(); Cam.footYaw=Foot.yaw+2.5'),('wait',1200),('shot','y_take_foot')],
 'places':[('js','Game.setQuality("med"); Game.timeScale=0'),('wait',1500),('js','BigMap.toggle(true); BigMap.mpp=3'),('wait',5000),('shot','z_map_icons'),('js','BigMap.toggle(false)'),('js','(()=>{ let dp=null; for (let r=0;r<30&&!dp;r++) for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++){ if(Math.max(Math.abs(i),Math.abs(j))!==r) continue; const p=World.blockPlan(4+i,j); if(p&&p.place&&p.place.t==="dealer"&&!dp) dp=p.place; } Game.player.setPose(dp.x, dp.z+3, Math.PI); Cam._first=true; Streamer.update(dp.x,dp.z,0,true); window._dp=dp; })()'),('wait',2500),('shot','z_dealer_prompt'),('js','Places.use(Game, window._dp)'),('wait',800),('shot','z_dealer_ui')],
 'mobile':[('js','Game.setQuality("low"); Route.set(-1500,2300)'),('wait',1500),('shot','p_mobile'),('js','BigMap.toggle(true); BigMap.mpp=2'),('wait',6000),('shot','p_mobile_map'),('js','BigMap.toggle(false)'),('js','Game.exitCar()'),('wait',800),('shot','q_mobile_foot')],
}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        mob = SCEN=='mobile'
        ctx = await b.new_context(viewport={'width':W,'height':H}, has_touch=mob, is_mobile=mob, device_scale_factor=1)
        page = await ctx.new_page(); page.set_default_timeout(240000)
        logs=[]
        page.on('console', lambda m: logs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        page.on('pageerror', lambda e: logs.append('PAGEERROR: '+str(e)))
        async def route(r):
            u=r.request.url
            if 'three' in u: await r.fulfill(body=THREE, content_type='application/javascript')
            elif 'fonts.g' in u: await r.fulfill(body='', content_type='text/css')
            else: await r.continue_()
        await page.route('**/*', route)
        if mob: await page.add_init_script("Object.defineProperty(window,'ontouchstart',{value:null}); Object.defineProperty(screen,'width',{value:844}); Object.defineProperty(screen,'height',{value:390});")
        await page.goto('file:///mnt/user-data/outputs/asphalte.html')
        await page.wait_for_function('!document.getElementById("go").disabled')
        await page.evaluate('document.getElementById("go").click()')
        for st in STEPS[SCEN]:
            k=st[0]
            if k=='js': await page.evaluate(st[1])
            elif k=='wait':
                await page.wait_for_timeout(st[1])
                await page.evaluate('new Promise(r=>{const n=Game.frameN, t0=performance.now(); const f=()=>(Game.frameN>=n+3||Game.paused||performance.now()-t0>4000)?r():requestAnimationFrame(f); f();})')
            elif k=='key': await page.keyboard.press(st[1])
            elif k=='key_down': await page.keyboard.down(st[1])
            elif k=='key_up': await page.keyboard.up(st[1])
            elif k=='shot':
                await page.screenshot(path=f'/home/claude/game/shots/{st[1]}.png', timeout=240000)
                info = await page.evaluate('JSON.stringify({mode:Game.mode,pos:[Game.player.pos.x|0,Game.player.pos.z|0],kmh:Math.round(Game.player.speed*3.6),stars:Wanted.stars,police:Police.units.length,traffic:Traffic.cars.length,peds:Peds.list.length})')
                print(st[1], info, flush=True)
        print('LOGS', logs[:15], flush=True)
        await b.close()
asyncio.run(main())
