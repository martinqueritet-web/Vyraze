// v45 : contacts du milieu (braquages, vols sur commande, trafic, guerre de gangs) joués par un « joueur automatique »,
// logement de départ (lit, sauvegarde), chute réaliste d'une personne abattue, nouveaux modèles de voitures
require('./harness')(`
Math.random=(function(){let s=9;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
const _w=console.warn; console.warn=(...a)=>{ _w(...a, new Error().stack.split('\\n').slice(2,5).join(' | ')); };
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; this.run=false; };
const tick=(sec,stop)=>{ for(let i=0;i<sec*30;i++){ if(stop&&stop()) return true; G.tick(1/30); } return false; };
const toCar=()=>{ if(G.mode!=='car'){ const nc=PlayerCars.nearest(G); if(nc) PlayerCars.take(G,nc); else G.enterCar(true); } };
const tpCar=(x,z,yaw)=>{ toCar(); G.player.setPose(x,z,yaw||0); Streamer.update(x,z,0,true); };
const tpFoot=(x,z,yaw)=>{ if(G.mode==='car') { G.player.vel.set(0,0,0); G.exitCar(); } Foot.pos.set(x,World.heightAt(x,z),z); Foot.yaw=yaw||0; Streamer.update(x,z,0,true); };
const CT=Heists.contacts(); ok(CT.every(c=>c.pos), 'contacts placés en ville : '+CT.map(c=>c.name+' ('+c.fam+', '+fmtDist(Math.hypot(c.pos.x-START.x,c.pos.z-START.z))+')').join(', '));
let shotKills=0;
function steal(s){ const m=Heists.active; if(Heists.driving(G,s.id)) return;
  // on fait le tour de la voiture visée jusqu'à prendre la bonne (une autre voiture peut être plus proche d'un côté)
  for(let a=0;a<8&&!Heists.driving(G,s.id);a++){ const p=Heists.carPos(G,s.id); const an=a*Math.PI/4; tpFoot(p.x+Math.sin(an)*2.6,p.z+Math.cos(an)*2.6,0); for(let k=0;k<20&&!PlayerCars.nearest(G);k++){ Foot.pos.x-=Math.sin(an)*0.2; Foot.pos.z-=Math.cos(an)*0.2; } const nc=PlayerCars.nearest(G); if(nc) PlayerCars.take(G,nc); tick(0.3);
    if(!Heists.driving(G,s.id)&&process.env.V) console.log('   mauvaise voiture prise ('+(G.car&&G.car.type)+') à', G.player.pos.x.toFixed(1), G.player.pos.z.toFixed(1), 'cible', p.x.toFixed(1), p.z.toFixed(1)); } }
function killGuards(list){ Wanted.clear(); // tir réel (la police n'a pas le temps d'arriver dans ce test) : on se place face aux gardes, arme en main, tir maintenu
  if(!Weapons.cur){ if(!(Career.s.guns&&Career.s.guns.pistol)) Weapons.give('pistol',80); Weapons.equip(Career.s.guns.smg?'smg':'pistol'); }
  { const g=Career.s.guns||{}; if((g[Weapons.cur]||0)<40) Weapons.give(Weapons.cur,90); if(Weapons.clip<=0) Weapons.equip(Weapons.cur); }   // v19 : tir réel au viseur → plus de balles perdues qu'avec la visée automatique
  for(let r=0;r<40;r++){ const alive=list.filter(h=>h.state!=='rag'); if(!alive.length) break; const h=alive[0]; let a=0; for(let k0=0;k0<16;k0++){ const k=(k0+r*5)%16; a=k/16*6.28;   /* v19 : tir réel → si un obstacle bas (voiture, muret) protège le garde, on change d'angle */ const x=h.pos.x+Math.sin(a)*9, z=h.pos.z+Math.cos(a)*9; const q={x,z}; pedOutOfBld(q); if(Math.hypot(q.x-x,q.z-z)<0.01 && !Collide.blocked(x,z,h.pos.x,h.pos.z,2.2)) break; } tpFoot(h.pos.x+Math.sin(a)*9,h.pos.z+Math.cos(a)*9,0); Cam.footYaw=Math.atan2(h.pos.x-Foot.pos.x,h.pos.z-Foot.pos.z); Weapons.hp=100;
    Input.keys.KeyG=true; tick(1.5); Input.keys.KeyG=false; Wanted.clear(); if(h.state==='rag') shotKills++; }
}
Weapons.give('pistol',80); Weapons.give('smg',150); const titles=new Set(); let played=0;
const NJ=+(process.env.NJ||4);
for (const C of CT) for (let n=0;n<NJ;n++){
  Wanted.clear(); Weapons.hp=100; const before=Heists.jobsDone(C.id), want=Heists.current(C.id).def.title; titles.add(C.id+':'+want.split(' : ')[0]);
  tpCar(C.pos.x,C.pos.z,0); tick(0.2);
  ok(Heists.near(G) && Heists.nearG===C.id, C.name+' propose « '+want+' »');
  Heists.start(G); const m=Heists.active; let guard=0; if(!m) { ok(false,'pas de mission lancée'); continue; }
  ok(m.giver===C.id, '  la mission vient de '+C.name+' ('+m.steps.map(s=>s.k).join(' › ')+')');
  while(Heists.active && guard++<60){
    const s=m.steps[m.si]; if(!s) break; if(process.env.V) console.log('  étape', m.si, s.k, m.obj, 'stars', Wanted.stars, 'mode', G.mode);
    if(s.k==='goto'){ if(s.onFoot) tpFoot(s.x,s.z,0); else tpCar(s.x,s.z,0); if(s.noStars) Wanted.clear(); tick((s.hold||0)+0.6,()=>m.steps[m.si]!==s); }
    else if(s.k==='steal'){ steal(s); tick(0.3,()=>m.steps[m.si]!==s); }
    else if(s.k==='deliver'){ if(s.id&&!Heists.driving(G,s.id)) steal(s); toCar(); Wanted.clear(); for(const d of Heists.drivers) d.stopped=true; G.player.health=100; tpCar(s.x,s.z,0); tick(1,()=>m.steps[m.si]!==s); }
    else if(s.k==='guards'){ killGuards(s.list); tick(0.3,()=>m.steps[m.si]!==s); }
    else if(s.k==='pickup'){ tpCar(s.cx,s.cz,0); tick(1.5); if(s.ped) { tpCar(s.ped.pos.x+3,s.ped.pos.z,0); } tick(7,()=>m.steps[m.si]!==s); }
    else if(s.k==='holdup'){ tpFoot(s.x,s.z,0); if(!Weapons.cur) Weapons.equip(Career.s.guns.smg?'smg':'pistol'); let t=0; while(m.steps[m.si]===s&&t<s.time+30&&Heists.active){ tpFoot(s.x,s.z,0); Weapons.hp=Math.max(Weapons.hp,60); Input.keys.KeyG=!!Weapons.target; tick(0.5); t+=0.5; if(!Arrest.on) for(const o of Officers.list) if(o.state==='chase') o.state='return'; } Input.keys.KeyG=false; }
    else if(s.k==='convoy'){ tick(0.5); const v=s.van; let k=0; while(Heists.active&&m.steps[m.si]===s&&k++<40){ const f=fwdOf(v.veh.yaw); tpCar(v.veh.pos.x-f.x*6.5,v.veh.pos.z-f.z*6.5,v.veh.yaw); G.player.vel.set(f.x*(v.veh.speed+10),0,f.z*(v.veh.speed+10)); G.player.health=100; tick(0.5); } }
    else if(s.k==='grab'){ const v=m.van; const f=fwdOf(v.veh.yaw); tpFoot(v.veh.pos.x-f.x*3.2,v.veh.pos.z-f.z*3.2,0); tick(s.time+0.8,()=>m.steps[m.si]!==s); }
    else tick(0.5);
  }
  const res=Missions.result; ok(!Heists.active && res && res.ok && Heists.jobsDone(C.id)===before+1, '  réussie : '+(res?res.lines.slice(0,2).join(' · '):'?')); played++;
}
ok(played===CT.length*NJ, played+' missions de banditisme jouées');
ok(new Set([...titles].map(t=>t.split(':')[0])).size===4 && titles.size>=10, 'missions variées : '+titles.size+' sortes sur '+played);
// logement de départ
{ const d=Home.ensure(); ok(d && Home.is(d.b) && Career.ownsProp(d.b), 'studio de départ attribué à '+fmtDist(Math.hypot(d.x-START.x,d.z-START.z))+' du départ, panneau « chez toi »');
  tpFoot(d.x+(d.x-d.b.x)*0.1, d.z+(d.z-d.b.z)*0.1, 0); G.startEnter(d); tick(2.5);
  ok(G.mode==='interior' && G.interior.b===d.b && G.interior.bed, 'on entre dans le studio, il a un lit');
  if(G.interior&&G.interior.bed){ Foot.pos.set(G.interior.bed.x+0.8, 0, G.interior.bed.z); const t0=G.tod; let saved=null; const _s=Career.save.bind(Career); Career.save=function(){ saved=true; return _s(); }; G.tod=23; Input.press('act'); tick(0.2); Career.save=_s;
    ok(Home.slept>0 && saved && Math.abs(G.tod-8)<0.2, 'dormir : réveil à '+fmtTime(G.tod)+', partie sauvegardée'); }
}
// chute réaliste d'un garde abattu
{ const h=Hostiles.spawn(START.x+30, START.z, 0); if(h){ const x0=h.pos.x, z0=h.pos.z; Weapons.damage(G,h,500,{x:h.pos.x,z:h.pos.z-10}); let t=0; while(h.rag&&h.rag.ph==='fall'&&t<3){ Rag.step(h,1/60); t+=1/60; }
  const d=Math.hypot(h.pos.x-x0,h.pos.z-z0); ok(t>0.45&&t<1.3&&d<1.2, 'garde abattu : il s\\'effondre sur place en '+t.toFixed(2)+' s ('+h.rag.style+', '+d.toFixed(2)+' m), pas de projection'); } }
// nouveaux modèles de voitures
{ const L=['cross','mpv','lux','muscle','retro','truck','concept']; let bad=[]; for(const t of L){ const g=CarLib.get(t,0), g2=CarLib.get(t,2); g.computeBoundingBox(); const b=g.boundingBox; if(!(b.max.y>1&&b.min.y>-0.05&&g2.attributes.position.count<g.attributes.position.count)) bad.push(t); }
  ok(!bad.length, '7 nouveaux modèles ('+L.map(t=>CAR_TYPES[t].name).join(', ')+')'+(bad.length?' — problème : '+bad:''));
  const r=REAL_CARS.concept; ok(r && r.lods[0].tris>20000 && r.lods[2].tris<4000 && CAR_TYPES.concept.real, 'vrai modèle 3D (Concept Volta, CC-BY) : '+r.lods.map(l=>l.tris).join(' / ')+' triangles selon la distance');
  const R=rng(3); let n=0; for(let i=0;i<4000;i++) if(['cross','mpv','lux','muscle','retro','truck','concept'].includes(pickCarType(R,'centre'))) n++; ok(n>300, 'les nouveaux modèles circulent ('+(n/40).toFixed(0)+' % du trafic du centre)'); }
console.log(fails+' échec(s)');
`);