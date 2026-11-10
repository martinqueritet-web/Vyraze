// Densité de la campagne : objets par secteur, cellules vides (60 m), types d'éléments, temps de construction
require('./harness')(`
Game.init(); Game.started=true;
const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
const samples=[]; for(let a=0;a<48;a++){ const cx=Math.floor((S_EDGE+300+ (a%8)*610 + (a*137)%300)/CHUNK), cz=Math.floor(((Math.floor(a/8)-3)*1300 + (a*71)%500)/CHUNK); samples.push([cx,cz]); }
const _p=new THREE.Vector3(), _mm=new THREE.Matrix4();
let tot={inst:0,flora:0,meshes:0,parked:0,cols:0}, emptyCells=0, cells=0, emptyChunks=0, maxMs=0, sumMs=0, kinds={}, draw=0, verts=0;
// villages : secteurs autour des deux premiers bourgs trouvés
{ let nv=0; for(let i=-40;i<=40&&nv<2;i++) for(let j=-60;j<=60&&nv<2;j++){ if(Rural.siteKind&&Rural.siteKind(i,j)==='village'){ const x=i*B, z=j*B; if(World.urb(x,z)<S_EDGE+200) continue; nv++; const c0=Math.floor(x/CHUNK), c1=Math.floor(z/CHUNK); for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++) samples.push([c0+a,c1+b]); console.log('village',i,j,x,z); } } }
const per=[], lab={}; let overlap=0,onRoad=0,floating=0,nb=0,carRoad=0,carBld=0,carFloat=0; let nsl=0,s8=0,s12=0;
for(const [cx,cz] of samples){
  const t0=performance.now(); const j=Streamer.startJob(cx,cz,0); let mx=0, prevL='start'; for(;;){ const a=performance.now(); const r=j.it.next(); const d=performance.now()-a; mx=Math.max(mx,d); nsl++; if(d>8) s8++; if(d>12) s12++; const lb=prevL+'>'+r.value; lab[lb]=Math.max(lab[lb]||0,d); prevL=r.value; if(r.done) break; } const dt=performance.now()-t0; maxMs=Math.max(maxMs,mx); sumMs+=dt;
  const ch=j.ch, x0=cx*CHUNK, z0=cz*CHUNK, occ=new Uint8Array(16), mark=(x,z)=>{ const i=Math.floor((x-x0)/60), k=Math.floor((z-z0)/60); if(i>=0&&i<4&&k>=0&&k<4) occ[k*4+i]=1; };
  let n=0;
  ch.group.traverse(o=>{ if(o.isInstancedMesh){ draw++; verts+=o.geometry.attributes.position.count*o.count; n+=o.count; tot.inst+=o.count; const nm=(o.geometry.name||o.material.name||'inst'); for(let k=0;k<o.count;k++){ o.getMatrixAt(k,_mm); _p.setFromMatrixPosition(_mm); mark(_p.x,_p.z);} }
    else if(o.isMesh){ draw++; tot.meshes++; verts+=o.geometry.attributes.position.count; if(o.material!==M.terrain){ const p=o.geometry.attributes.position; const st=Math.max(1,Math.floor(p.count/400)); for(let k=0;k<p.count;k+=st){ _p.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld); mark(_p.x,_p.z);} } } });
  for(const f of ch.flora||[]){ mark(f.x,f.z); n++; } tot.flora+=(ch.flora||[]).length;
  for(const c of ch.parked||[]){ mark(c.x,c.z); n++; } tot.parked+=(ch.parked||[]).length;
  tot.cols+=ch.colliders.length;
  const bl=ch.colliders.filter(c=>c.type==='bld');
  for(let a=0;a<bl.length;a++){ const c=bl[a]; const ins=0.3;
    for(let b=a+1;b<bl.length;b++){ const d=bl[b]; if(c.maxX-ins>d.minX&&c.minX+ins<d.maxX&&c.maxZ-ins>d.minZ&&c.minZ+ins<d.maxZ){ const tower=(c.b&&d.b&&(Math.abs(c.b.h-15)<0.1||Math.abs(d.b.h-15)<0.1)); if(!tower){ overlap++; if(overlap<6) console.log('chevauchement',JSON.stringify([c.minX,c.minZ,c.maxX,c.maxZ].map(Math.round)),JSON.stringify([d.minX,d.minZ,d.maxX,d.maxZ].map(Math.round)), c.b&&c.b.id, d.b&&d.b.id); } } }
    for(const [x,z] of [[c.minX+0.3,c.minZ+0.3],[c.maxX-0.3,c.minZ+0.3],[c.minX+0.3,c.maxZ-0.3],[c.maxX-0.3,c.maxZ-0.3],[(c.minX+c.maxX)/2,(c.minZ+c.maxZ)/2]]){ if(World.roadAt(x,z)||World.laneAt(x,z)) onRoad++; const g=World.terrainFlat(x,z); if(c.b&&c.b.base!==undefined&&c.b.base>g+0.12){ floating++; if(floating<5) console.log('flottant',c.b.id,x.toFixed(1),z.toFixed(1),c.b.base.toFixed(2),g.toFixed(2)); } }
    nb++; }
  for(const p of ch.parked||[]){ if(World.roadAt(p.x,p.z)) carRoad++; for(const c of bl) if(p.x>c.minX&&p.x<c.maxX&&p.z>c.minZ&&p.z<c.maxZ) carBld++; if(Math.abs(p.y-World.terrainFlat(p.x,p.z))>0.6) carFloat++; }
  for(const p of ch.pois) kinds[p.t]=(kinds[p.t]||0)+1;
  let e=0; for(let k=0;k<16;k++){ cells++; if(!occ[k]){ // eau profonde : ne compte pas comme vide
    const h=World.terrainFlat(x0+(k%4)*60+30, z0+Math.floor(k/4)*60+30); if(h<WATER-0.5){ cells--; continue; } e++; emptyCells++; } }
  if(e>=8) emptyChunks++;
  per.push(n);
  j.ch.group.traverse(o=>{ if(o.geometry&&o.userData.ownGeo) o.geometry.dispose(); });
}
const N=samples.length; const RS=Rural.stats; console.log('éléments ruraux (total '+N+' secteurs) : '+Object.entries(RS).map(e=>e[0]+' '+Math.round(e[1])).join(', ')); per.sort((a,b)=>a-b);
console.log('secteurs '+N+' : objets/secteur moyen '+((tot.inst+tot.flora+tot.parked)/N).toFixed(0)+' (min '+per[0]+', médiane '+per[N>>1]+'), instances '+tot.inst+', arbres '+tot.flora+', voitures garées '+tot.parked+', maillages '+tot.meshes+', collisions '+tot.cols);
console.log('cellules 60 m vides : '+emptyCells+' / '+cells+' ('+(100*emptyCells/cells).toFixed(1)+' %), secteurs à moitié vides '+emptyChunks);
console.log('lieux : '+JSON.stringify(kinds)+' ; appels de dessin/secteur '+(draw/N).toFixed(1)+', sommets/secteur '+(verts/N/1000).toFixed(0)+' k ; construction moyenne '+(sumMs/N).toFixed(1)+' ms, tranche max '+maxMs.toFixed(1)+' ms');
console.log('tranches max par étape : '+Object.entries(lab).filter(e=>e[1]>4).sort((a,b)=>b[1]-a[1]).slice(0,8).map(e=>e[0]+' '+e[1].toFixed(1)).join(', '));
console.log('bâtiments '+nb+' : chevauchements '+overlap+', sur la route '+onRoad+', flottants '+floating+' ; voitures garées sur la route '+carRoad+', dans un bâtiment '+carBld+', mal posées '+carFloat);
ok(overlap===0&&onRoad===0&&floating===0,'bâtiments sans chevauchement, hors chaussée, posés au sol');
ok(carRoad===0&&carBld===0&&carFloat===0,'voitures garées bien placées');
ok(emptyCells/cells<0.05,'moins de 5 % de cellules vides');
ok(emptyChunks===0,'aucun secteur à moitié vide');
console.log('tranches : '+nsl+', > 8 ms : '+s8+', > 12 ms : '+s12);
ok(s12<=1,'au plus une tranche > 12 ms (pause du ramasse-miettes possible) : '+s12);
console.log(R.join('\\n'));
`);
