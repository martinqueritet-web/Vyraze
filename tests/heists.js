// Grand banditisme : les 8 missions de l'histoire jouées de bout en bout par un « joueur automatique »,
// déblocage en chaîne, armes (tir réel sur les gardes), contrats après l'histoire, sauvegarde
require('./harness')(`
Math.random=(function(){let s=9;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
const _w=console.warn; console.warn=(...a)=>{ _w(...a, new Error().stack.split('\\n').slice(2,5).join(' | ')); };
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; this.run=false; };
const tick=(sec,stop)=>{ for(let i=0;i<sec*30;i++){ if(stop&&stop()) return true; G.tick(1/30); } return false; };
const toCar=()=>{ if(G.mode!=='car'){ const nc=PlayerCars.nearest(G); if(nc) PlayerCars.take(G,nc); else G.enterCar(true); } };
const tpCar=(x,z,yaw)=>{ toCar(); G.player.setPose(x,z,yaw||0); Streamer.update(x,z,0,true); };
const tpFoot=(x,z,yaw)=>{ if(G.mode==='car') { G.player.vel.set(0,0,0); G.exitCar(); } Foot.pos.set(x,World.heightAt(x,z),z); Foot.yaw=yaw||0; Streamer.update(x,z,0,true); };
const S=Heists.getSpots(); ok(S.planque&&S.bijou&&S.banque&&S.nico&&S.garage&&S.hangar, 'lieux trouvés : planque, bijouterie, banque, immeuble de Nico, garage, hangar');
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
const N0=+(process.env.H0||0); Career.s.heist=N0; if(N0>=2) Weapons.give('pistol',80); if(N0>=5) Weapons.give('smg',120);
for (let n=N0;n<(+process.env.H1||10);n++){
  const want=n<8?Heists.CHAIN[n].title:Heists.current().def.title; Wanted.clear(); Weapons.hp=100;
  const sp=Heists.startPos(); tpCar(sp.x,sp.z,0); tick(0.2);
  ok(Heists.near(G) && Heists.current().def.title===want, 'mission '+(n+1)+' proposée chez Varenne : « '+want+' »');
  Heists.start(G); const m=Heists.active; let guard=0;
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
  const res=Missions.result; ok(!Heists.active && res && res.ok && Career.s.heist===n+1, 'mission '+(n+1)+' réussie ('+(res?res.lines.join(' · '):'?')+')');
}
ok(shotKills>0, 'gardes neutralisés par de vrais tirs (visée automatique) : '+shotKills);
ok(Career.s.guns && Career.s.guns.pistol>=0 && Career.s.guns.smg>=0, 'armes reçues pendant l\\'histoire : '+Object.keys(Career.s.guns).join(', '));
const c=Heists.current(); ok(c.def.type==='Contrat' && Career.s.heist>=10, 'après l\\'histoire, des contrats à répétition (2 joués), prochain : « '+c.def.title+' »');
ok(Career.money>60000, 'gains de l\\'histoire : '+fmtEur(Career.money));
console.log(fails+' échec(s)');
`);
