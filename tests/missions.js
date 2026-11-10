// Missions, argent, achats : chaque type de mission jusqu'au bout, améliorations, propriété, boutiques
require('./harness')(`
Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; let v=G.player; G.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
const tp=(x,z,yaw)=>{ v=G.player; v.setPose(x,z,yaw||0); Streamer.update(x,z,0,true); };
const run=(sec,fn)=>{ for(let i=0;i<sec*30;i++){ if(fn&&fn(i)) return true; G.tick(1/30); } return false; };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; };
// ---------- carrière
ok(Career.money===1500 && Career.level===1, 'départ : '+fmtEur(Career.money)+', niveau '+Career.level);
Career.earn(0, 650); ok(Career.level===2, 'niveaux : 650 XP → niveau '+Career.level);
ok(!Career.spend(1e7), 'achat refusé sans argent');
// ---------- points de mission
const sites=[]; Missions.forSites(-3000,-3000,3000,3000,s=>sites.push(s));
const cnt={}; for(const s of sites) cnt[s.type]=(cnt[s.type]||0)+1;
ok(sites.length>40, sites.length+' missions dans 6×6 km : '+JSON.stringify(cnt));
ok(sites.every(s=>World.roadAt(s.x,s.z)), 'tous les points sont sur une route');
const pick=(t,near)=>sites.filter(s=>s.type===t).sort((a,b)=>Math.hypot(a.x-477,a.z-60)-Math.hypot(b.x-477,b.z-60))[near||0];
// ---------- livraison
{ const s=pick('delivery'); tp(s.x,s.z,s.yaw); Missions.listT=0; G.tick(1/30);
  ok(Missions.nearSite(G)===s, 'point de livraison détecté : '+Missions.label(G,s));
  const m0=Career.money; Input.press('act'); G.tick(1/30); const m=Missions.active;
  ok(m && m.type==='delivery' && m.dest, 'livraison démarrée ('+s.variant+'), '+fmtDist(m.len)+' en '+m.limit+' s');
  run(20); tp(m.dest.x,m.dest.z,m.dest.yaw); run(2);
  ok(!Missions.active && Missions.result && Missions.result.ok, 'colis livré : '+(Missions.result&&Missions.result.lines[0])+' · médaille '+MEDAL[Missions.result.medal]);
  ok(Career.money>m0 && Career.s.medals[s.id]>0, 'payé '+fmtEur(Career.money-m0)+', médaille enregistrée');
}
// ---------- taxi
{ Wanted.clear(); const s=pick('taxi'); tp(s.x,s.z,s.yaw); Missions.listT=0; G.tick(1/30); const m0=Career.money;
  ok(Missions.tryStart(G) && Missions.active && Missions.active.type==='taxi', 'taxi démarré');
  const m=Missions.active; let fares=0;
  for(let f=0;f<3 && Missions.active;f++){
    const c=m.pick; tp(c.x,c.z,c.yaw); run(1);
    const sp=Missions.pedAlive(m.ped); ok(sp, 'client '+(f+1)+' attend sur le trottoir à '+(m.ped?Math.hypot(m.ped.pos.x-c.x,m.ped.pos.z-c.z).toFixed(1):'?')+' m');
    run(8,()=>m.stage==='ride'); ok(m.stage==='ride', 'client '+(f+1)+' monté ('+fmtDist(m.flen)+')');
    if(f===1){ Missions.onPlayerImpact(6); }
    tp(m.drop.x,m.drop.z,m.drop.yaw); run(1); fares=m.fare;
  }
  ok(!Missions.active && Missions.result && Missions.result.ok, 'taxi terminé : '+(Missions.result&&Missions.result.lines[0]));
  ok(Career.money-m0>300, 'gains du taxi '+fmtEur(Career.money-m0));
}
// ---------- course de rue (adversaires réels)
{ const s=pick('race'); tp(s.x,s.z,s.yaw); Missions.listT=0; G.tick(1/30);
  ok(Missions.tryStart(G) && Missions.active && Missions.active.type==='race', 'course démarrée : '+Missions.active.title);
  const m=Missions.active; ok(m.rivals.length===3 && m.cps.length>=4, '3 adversaires, '+m.cps.length+' points de passage, '+fmtDist(m.len));
  run(2); ok(m.stage==='count' && Math.hypot(G.player.vel.x,G.player.vel.z)<0.5, 'décompte : tout le monde attend');
  run(3); ok(m.stage==='run', 'départ donné');
  const p0=m.rivals.map(r=>r.prog); run(25);
  const d=m.rivals.map((r,k)=>r.prog-p0[k]);
  ok(d.every(x=>x>150), 'les adversaires roulent : '+d.map(x=>x.toFixed(0)+' m').join(', ')+' en 25 s (vmax '+m.rivals.map(r=>(r.veh.speed*3.6).toFixed(0)).join('/')+' km/h)');
  ok(m.rivals.every(r=>{ const p=r.veh.pos; return World.roadAt(p.x,p.z)||Math.min(Math.abs(p.x-Math.round(p.x/B)*B),Math.abs(p.z-Math.round(p.z/B)*B))<12; }), 'ils restent sur la route ou le trottoir après un choc (jamais perdus dans un îlot)');
  // le joueur « téléporté » de point en point finit avant eux
  for(let k=m.ci;k<m.cps.length && Missions.active;k++){ const c=m.cps[k]; tp(c.x,c.z,0); G.tick(1/30); }
  ok(Missions.result && Missions.result.ok && Missions.result.medal===3, 'arrivée 1er : médaille '+(Missions.result?MEDAL[Missions.result.medal]:'?'));
  run(3); ok(Missions.drivers.length===0, 'adversaires libérés après la course ('+Missions.leftovers.length+' en attente de disparition)');
}
// ---------- semer la police
{ Career.s.xp=Math.max(Career.s.xp, 2200); const s=pick('evade'); tp(s.x,s.z,s.yaw); Missions.listT=0; G.tick(1/30);
  ok(Missions.tryStart(G) && Wanted.stars>=2, 'évasion : '+Wanted.stars+' étoiles');
  run(3); Wanted.clear(); run(1);
  ok(Missions.result && Missions.result.ok, 'police semée : '+(Missions.result&&Missions.result.lines[0]));
}
// ---------- poursuite
{ Career.s.xp=Math.max(Career.s.xp, 4000); const s=pick('chase'); tp(s.x,s.z,s.yaw); Missions.listT=0; G.tick(1/30);
  ok(Missions.tryStart(G) && Missions.active && Missions.active.target, 'poursuite : fuyard à '+fmtDist(Missions.active.target.veh.pos.distanceTo(G.player.pos)));
  const m=Missions.active, T=m.target; const q0=T.prog; run(12);
  ok(T.prog-q0>70, 'le fuyard s\\'enfuit ('+(T.prog-q0).toFixed(0)+' m de route en 12 s)');
  // collision réelle : le joueur percute l'arrière du fuyard
  let n=0; while(Missions.active && n++<12){ const f=fwdOf(T.veh.yaw); tp(T.veh.pos.x-f.x*6.5,T.veh.pos.z-f.z*6.5,T.veh.yaw); G.player.vel.set(f.x*(T.veh.speed+9),0,f.z*(T.veh.speed+9)); run(0.5); }
  ok(Missions.result && Missions.result.ok, 'fuyard immobilisé après '+n+' chocs : '+(Missions.result&&Missions.result.lines[0]));
  ok(Wanted.stars===0, 'percuter le fuyard ne déclenche pas la police');
}
// ---------- échec et série
{ const s=pick('delivery',1); tp(s.x,s.z,s.yaw); Missions.listT=0; G.tick(1/30); Missions.tryStart(G); const st=Career.s.streak;
  Missions.active.t=1e4; run(0.2); ok(Missions.result && !Missions.result.ok && Career.s.streak===0, 'délai dépassé → échec, série remise à zéro (était ×'+st+')'); }
// ---------- garage : améliorations sur la Saetta
{ Career.s.money+=1e5; G.player=v; const own=Career.ownedCar(G); ok(own && own.id, 'voiture actuelle à toi : '+(own&&own.type));
  const t0=G.player.maxT; ok(Career.buyUpgrade(G,'eng',2) && G.player.maxT>t0*1.2, 'moteur Stage 2 : couple '+t0.toFixed(0)+' → '+G.player.maxT.toFixed(0));
  ok(Career.buyUpgrade(G,'nit',1) && G.player.nitro, 'nitro installé');
  Input.keys.KeyN=true; G.mode='car'; Career.preDrive(G,0.1); ok(G.player.boost>1.4, 'nitro actif : poussée ×'+G.player.boost); Input.keys.KeyN=false; Career.preDrive(G,0.1); ok(G.player.boost===1, 'nitro relâché');
  G.player.health=40; const mm=Career.money; Tuning.repair(G); ok(G.player.health===100 && Career.money<mm, 'réparation payée '+fmtEur(mm-Career.money)); }
// ---------- propriété
{ let door=null; for(let r=0;r<2500&&!door;r+=150){ Streamer.update(477+r,60,0,true); Streamer.forDoors(477+r,60,400,d=>{ if(!door&&Career.forSale(d.b)) door=d; }); }
  ok(door, 'bâtiment à vendre trouvé : '+(door&&Career.propInfo(door.b).name+' '+fmtEur(Career.propInfo(door.b).price)));
  if(door){ Career.s.money+=5e5; ok(Career.buyProp(door.b) && Career.ownsProp(door.b), 'propriété achetée');
    const m0=Career.money; Career.prevTod=23.9; G.tod=0.1; Career.update(0.1,G); ok(Career.money-m0===Career.income() && Career.income()>0, 'revenus du jour : '+fmtEur(Career.income())); }
}
// ---------- concession, vêtements, sauvegarde
{ const nb=Career.s.cars.length; Career.s.money=500; ok(!Places.buy(G,{x:477,z:60},'sedan',0xff0000), 'concession : achat refusé sans argent');
  Career.s.money=40000; ok(Places.buy(G,{x:477,z:60},'sedan',0xff0000) && Career.s.cars.length===nb+1 && G.player.ownId, 'berline achetée, ajoutée au garage ('+fmtEur(Career.money)+' restants)');
  ok(Clothes.buy({top:0xc8231e,bottom:0x1b1c20,shoes:0xf0f0ee,hat:'cap',hatCol:0x1d5fd6,glasses:true}) && Foot.app.top===0xc8231e && Foot.app.hat==='cap', 'tenue achetée et portée');
  const js=JSON.stringify(Career.s); ok(js.length<20000, 'sauvegarde compacte : '+js.length+' octets'); }
console.log(fails+' échec(s)');
`);
