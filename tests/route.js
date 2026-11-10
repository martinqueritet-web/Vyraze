require('./harness')(`
Game.init(); const v=Game.player;
const cases=[[477,60, -1500, 2300],[477,60, 3000,-2500],[477,60, 4800+2.2, 9000],[-2400,1900, 600, 700]];
for(const [x0,z0,x1,z1] of cases){ v.setPose(x0,z0,0); const t=performance.now(); Route.set(x1,z1); const ms=performance.now()-t;
  const P=Route.path; let onRoad=0; for(let k=1;k<P.length-1;k++) if(World.roadAt(P[k].x,P[k].z)) onRoad++;
  // chaque segment intermédiaire suit-il une route ?
  let bad=0; for(let k=1;k<P.length-2;k++){ const a=P[k],b=P[k+1]; for(let t2=0.1;t2<1;t2+=0.2){ const x=a.x+(b.x-a.x)*t2, z=a.z+(b.z-a.z)*t2; if(!World.roadAt(x,z)) bad++; } }
  console.log('de',x0,z0,'à',x1,z1,':',P.length,'points,',fmtDist(Route.len),'en',ms.toFixed(0),'ms ; points hors route',bad, '; vol d\\'oiseau', fmtDist(Math.hypot(x1-x0,z1-z0)));
}
`);
