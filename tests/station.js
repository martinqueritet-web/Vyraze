require('./harness')(`
const p=World.blockPlan(3,1); console.log('îlot (3,1):',p.type, 'bâtiments',p.blds.length,'porte',p.blds[0].acc&&p.blds[0].acc.kind, 'voitures',p.extras.find(e=>e.t==='policeLot').cars.length);
let n=0, list=[]; for(let i=-32;i<32;i++) for(let j=-32;j<32;j++) if(World.isStation(i,j)){ n++; list.push(i+','+j); }
console.log('commissariats dans la zone urbaine (7,7 km de côté):', n);
// chevauchements / route
let bad=0; for(const s of list){ const [i,j]=s.split(',').map(Number); const q=World.blockPlan(i,j); if(q.type!=='station') bad++; for(const b of q.blds) for(const [dx,dz] of [[-1,-1],[1,1],[1,-1],[-1,1]]) if(World.roadAt(b.x+dx*(b.w/2-0.1),b.z+dz*(b.d/2-0.1))) bad++; for(const c of q.extras.find(e=>e.t==='policeLot').cars) if(World.roadAt(c.x,c.z)) bad++; }
console.log('anomalies', bad);
Game.init(); Streamer.update(477,60,0,true); let pois=[]; for(const [,c] of Streamer.chunks) for(const q of c.pois) if(q.t==='station') pois.push(q); console.log('POI commissariat chargés', pois.length, JSON.stringify(pois[0]&&pois[0].exit));
`);
