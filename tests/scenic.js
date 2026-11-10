// v28 : massif et route de montagne (lacets, corniche, tunnel, viaduc) + départ au hasard
require('./harness')(`
Math.random=(function(){let s=11;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Game.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Scenic.near(0,0,1,[]); const S=Scenic.S.filter(p=>p.r===0); Scenic.flags();   // v40 : plusieurs routes ; ce test vérifie la route du col (r = 0)
// 1) tracé
let gmax=0, rmin=1e9; for(let i=4;i<S.length-4;i++){ const g=Math.abs(S[i+1].e-S[i].e)/(S[i+1].s-S[i].s); gmax=Math.max(gmax,g); const a=S[i-4],b=S[i],c=S[i+4]; const A=Math.hypot(b.x-a.x,b.z-a.z),B=Math.hypot(c.x-b.x,c.z-b.z),C=Math.hypot(c.x-a.x,c.z-a.z); const ar=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))/2; if(ar>1e-3) rmin=Math.min(rmin,A*B*C/(4*ar)); }
const tags={}; for(const p of S) tags[p.tag]=(tags[p.tag]||0)+2.5;
console.log('longueur', (Scenic.roads[0].len/1000).toFixed(2),'km', JSON.stringify(Object.fromEntries(Object.entries(tags).map(([k,v])=>[k,Math.round(v)]))), 'pente max', (gmax*100).toFixed(1)+' %', 'rayon mini', rmin.toFixed(0)+' m', 'altitude max', Math.max(...S.map(p=>p.e)).toFixed(0)+' m');
ok(Scenic.roads[0].len>8000 && gmax<=0.105 && rmin>15, 'tracé : longueur, pente ≤ 10 %, virages praticables');
ok(['hill','hair','col','corn','tun','via'].every(t=>tags[t]>50), 'tous les tronçons présents (vallonné, lacets, col, corniche, tunnel, viaduc)');
// 2) relief : jamais au-dessus de la chaussée (maillages à 6 m et 20 m), gorge sous le viaduc
const mh=(x,z,st)=>{ const c=Math.floor(x/st), r=Math.floor(z/st), fx=x/st-c, fz=z/st-r; const H=(cc,rr)=>Scenic.meshClamp(cc*st,rr*st,World.terrainFlat(cc*st,rr*st),st);
  const ha=H(c,r),hb=H(c+1,r),hd=H(c,r+1),he=H(c+1,r+1); return fx+fz<1? ha+(hb-ha)*fx+(hd-ha)*fz : he+(hd-he)*(1-fx)+(hb-he)*(1-fz); };
for (const st of [6,20]) { let bad=0,n=0; for(let i=0;i<S.length;i+=3){ const p=S[i]; if(p.tag==='tun'||p.tag==='via') continue; if(Math.abs(p.s-Scenic.tunSpan[0])<15||Math.abs(p.s-Scenic.tunSpan[1])<15) continue; n++; const nx=-p.tz,nz=p.tx; for(const l of [-Scenic.hw,0,Scenic.hw]) if(mh(p.x+nx*l,p.z+nz*l,st)>p.e+0.1){bad++;break;} }
  ok(bad<=n*0.01, 'relief (maillage '+st+' m) sous la chaussée : '+bad+' / '+n+' points en défaut'); }
{ const gap=Math.max(...S.filter(p=>p.tag==='via').map(p=>p.e-World.terrainFlat(p.x,p.z))); ok(gap>40, 'viaduc : '+gap.toFixed(0)+' m au-dessus de la gorge'); }
{ const t=S.filter(p=>p.tag==='tun'), mid=t[t.length>>1]; ok(World.terrainFlat(mid.x,mid.z)>mid.e+10 && World.heightAt(mid.x,mid.z)===mid.e, 'tunnel : montagne au-dessus, chaussée dessous'); }
// 3) conduite automatique sur toute la route (voiture du joueur, collisions comprises)
const v=Game.player; const p0=S[8]; v.setPose(p0.x,p0.z,Math.atan2(p0.tx,p0.tz)); v.pos.y=p0.e; v.vel.set(0,0,0);
let j=8, maxDy=0, off=0, t=0, maxLat=0, fallen=false; const dt=1/120;
while (j<S.length-10 && t<1500) {
  while (j<S.length-1 && Math.hypot(S[j].x-v.pos.x,S[j].z-v.pos.z)<14) j++;
  const tg=S[j]; let a=Math.atan2(tg.x-v.pos.x,tg.z-v.pos.z)-v.yaw; while(a>Math.PI)a-=2*Math.PI; while(a<-Math.PI)a+=2*Math.PI;
  const curv=Math.abs(a), vt= curv>0.35?9:curv>0.15?14:20;
  v.control(v.speed<vt?0.6:0, v.speed>vt+2?0.5:0, clamp(-a*2.2,-1,1), false, dt, null); v.step(dt); collideStatic(v,null); t+=dt;
  const q=Scenic.near(v.pos.x,v.pos.z,30,[])[0]; if(q){ maxLat=Math.max(maxLat,q.d); if(Math.abs(v.pos.y-q.e)>maxDy) maxDy=Math.abs(v.pos.y-q.e); if(v.pos.y<q.e-5) fallen=true; } else off++;
}
console.log('conduite', t.toFixed(0)+' s', 'arrivé à s='+S[j].s.toFixed(0), 'écart latéral max', maxLat.toFixed(1)+' m', 'écart d\\'altitude max', maxDy.toFixed(2)+' m', 'hors route', off);
ok(j>=S.length-12 && !fallen && maxDy<1.5, 'la voiture parcourt toute la route sans chuter (tunnel et viaduc compris)');
// 4) glissière : un choc latéral sur la corniche renvoie la voiture
{ const k=S.findIndex(p=>p.tag==='corn'&&(p.rl===1||p.rr===1)&&p.s>5200); const p=S[k], sg=p.rl===1?1:-1, nx=-p.tz*sg, nz=p.tx*sg;
  v.setPose(p.x,p.z,Math.atan2(p.tx,p.tz)); v.pos.y=p.e; v.vel.set(nx*14+p.tx*10,0,nz*14+p.tz*10); let lat=0; for(let i=0;i<240;i++){ v.control(0,0,0,false,dt,null); v.step(dt); collideStatic(v,null); const q=Scenic.near(v.pos.x,v.pos.z,30,[])[0]; if(q) lat=Math.max(lat,q.d); }
  ok(lat<Scenic.hw+1.2, 'glissière de la corniche : la voiture ne passe pas (écart max '+lat.toFixed(2)+' m)'); }
// 5) départ au hasard
{ const c={1:0,2:0}; let bad=0; for(let i=0;i<200;i++){ const p=Game.pickSpawn(); if(!p){bad++;continue;} c[p.city]++; if(!World.roadAt(p.x,p.z)||World.roadAt(p.fx,p.fz)) bad++; }
  ok(bad===0 && c[1]===200 && c[2]===0, 'départ au hasard : toujours dans la ville principale ('+c[1]+' / ville côtière '+c[2]+'), voiture garée sur la chaussée');
  { const Z={}; for(let i=0;i<300;i++){ const p=Game.pickSpawn(); if(p){ const z=World.zoneOf(p.x,p.z); Z[z]=(Z[z]||0)+1; } } ok(Object.keys(Z).length>=3, 'départs répartis dans toute la ville : '+JSON.stringify(Z)); }
  Game.spawnRandom(); Game.startOnFoot(); ok(Game.mode==='foot' && Game.enterCar() && Game.mode==='car', 'départ à pied, la voiture est à portée'); }
console.log(fails+' échec(s)');
`);
