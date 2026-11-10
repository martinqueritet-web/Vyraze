// Plage et boîtes de nuit : baigneurs en maillot (allongés, debout, dans l'eau, promeneurs), écart devant une voiture ;
// boîte de nuit fermée le jour, file d'attente et videur la nuit, intérieur avec danseurs
require('./harness')(`
Math.random=(function(){let s=21;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; };
const tick=(s)=>{ for(let i=0;i<s*30;i++) G.tick(1/30); };
G.weather.state='clair'; G.applyWeather(); G.weather.rain=0; G.weather.tRain=0;
// ---- plage, de jour
const bx=C2.x+120, bz=(COAST_Z+World.coastZ(C2.x+120))/2;
G.exitCar(); Foot.pos.set(bx,World.heightAt(bx,COAST_Z+50),COAST_Z+50); Streamer.update(bx,bz,0,true); G.tod=14; tick(3);
const L=[...Beach.people.values()], st=Beach.stats;
ok(L.length>=25, 'baigneurs autour de toi : '+L.length+' '+JSON.stringify(st));
ok(st.lying>5 && st.water>0 && st.standing+st.walking>0, 'allongés, debout, promeneurs et baigneurs dans l\\'eau');
ok(L.every(p=>p.app.swim>0 && p.app.barefoot), 'tous en maillot de bain et pieds nus ('+L.filter(p=>p.app.female&&p.app.swim===2).length+' deux-pièces, '+L.filter(p=>p.app.swim===3).length+' une-pièce, '+L.filter(p=>p.app.swim===1).length+' shorts de bain)');
ok(L.filter(p=>p.k==='lie'||p.k==='prone').every(p=>Math.abs(p.y-World.terrainFlat(p.x,p.z))<0.1), 'les personnes allongées sont posées sur le sable');
ok(L.filter(p=>p.k==='wade').every(p=>WATER-p.y>0.45 && WATER-p.y<2.2), 'dans l\\'eau : immergés jusqu\\'à la taille ou la poitrine');
// une voiture qui arrive sur un groupe allongé
G.enterCar(true); const tg=L.find(p=>p.k==='lie'); const yaw=Math.atan2(tg.x-(tg.x-14),0); G.player.setPose(tg.x-14,tg.z,Math.PI/2); G.player.vel.set(9,0,0); for(let i=0;i<20;i++){ G.player.vel.set(9,0,0); G.tick(1/30); }
ok(tg.k==='flee'||tg.k==='stand', 'une voiture fonce sur un baigneur : il se lève et s\\'écarte ('+tg.k+')');
// la nuit, la plage se vide
G.player.vel.set(0,0,0); G.player.speed=0; tick(0.5); G.exitCar(); ok(G.mode==='foot','à pied'); G.tod=23; tick(4.5); ok(Beach.people.size===0, 'la nuit, plus personne sur la plage');
// ---- boîte de nuit
let club=null; for(const [x,z] of [[C2.x,C2.z],[0,0],[1500,700]]){ for(let i=-6;i<=6&&!club;i++) for(let j=-6;j<=6&&!club;j++){ const p=World.blockPlan(Math.floor(x/B)+i,Math.floor(z/B)+j); if(p) for(const b of p.blds) if(b.club&&b.acc){ club=b; break; } } if(club) break; }
ok(club, 'boîte de nuit trouvée : '+(club&&BIZ[club.biz][0]));
const a=club.acc, nx=[1,-1,0,0][a.face], nz=[0,0,1,-1][a.face];
Foot.pos.set(a.x+nx*6,World.heightAt(a.x+nx*6,a.z+nz*6),a.z+nz*6); Streamer.update(Foot.pos.x,Foot.pos.z,0,true);
G.tod=14; tick(2.2); ok(!Clubs.door, 'le jour : porte close, pas de file');
let door=null; Streamer.forDoors(a.x,a.z,8,d=>{ if(d.b.id===club.id) door=d; }); ok(door, 'porte de la boîte trouvée');
G.startEnter(door); ok(!G.entering, 'le jour, on ne peut pas entrer (fermé jusqu\\'à 22 h)');
G.tod=23.2; tick(2.2);
ok(Clubs.door && Clubs.people.length>=5 && Clubs.people.some(p=>p.bouncer), 'la nuit : videur et file d\\'attente devant la porte ('+Clubs.people.length+' personnes)');
ok(Clubs.people.filter(p=>!p.bouncer).every(p=>p.app.party), 'la file est en tenue de soirée');
G.startEnter(door); tick(2);
ok(G.mode==='interior' && G.interior.kind==='club', 'entrée dans la boîte de nuit');
const it=G.interior; tick(1); const dz=it.npcs.filter(n=>n.mode==='dance').length;
ok(dz>=10, 'danseurs sur la piste : '+dz+', personnes en tout : '+it.npcs.length);
ok(it.npcs.filter(n=>n.mode==='dance').every(n=>Math.abs(n.x)<it.W/2&&Math.abs(n.z)<it.D/2), 'les danseurs sont dans la salle');
const e0=IM.floorLit[0].emissiveIntensity; tick(0.3); ok(Math.abs(IM.floorLit[0].emissiveIntensity-e0)>0.01, 'la piste lumineuse change au rythme');
console.log(fails+' échec(s)');
`);
