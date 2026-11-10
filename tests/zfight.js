// Détection automatique du scintillement (z-fighting) : triangles coplanaires, orientés pareil, qui se recouvrent
// dans la géométrie réelle des secteurs (bâtiments, toits, trottoirs, décors). Signale les paires de matériaux en cause.
require('./harness')(require('./zflib')+`
Game.init(); let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
const pts=(process.env.PTS||'477,60;1500,700;1900,-1500;2900,1300;-2600,-2000;'+(C2.x)+','+(C2.z)).split(';').map(s=>s.split(',').map(Number));
let totalBad=0, worstArea=0;
for(const [px,pz] of pts){
  Streamer.update(px,pz,0,true);
  const ch=[...Streamer.chunks.values()].filter(c=>c.lod===0).sort((a,b)=>Math.hypot(a.cx*CHUNK+CHUNK/2-px,a.cz*CHUNK+CHUNK/2-pz)-Math.hypot(b.cx*CHUNK+CHUNK/2-px,b.cz*CHUNK+CHUNK/2-pz))[0];
  const tris=[]; const v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()], m4=new THREE.Matrix4(), im=new THREE.Matrix4();
  ch.group.updateMatrixWorld(true);
  ch.group.traverse(o=>{ if(!o.isMesh||!o.visible) return; const g=o.geometry, P=g.attributes.position; if(!P) return; const idx=g.index; const mats=Array.isArray(o.material)?o.material:[o.material];
    const nInst=o.isInstancedMesh?o.count:1; if(P.count*nInst>400000) return;
    for(let k=0;k<nInst;k++){ m4.copy(o.matrixWorld); if(o.isInstancedMesh){ o.getMatrixAt(k,im); m4.multiply(im); }
      const n=idx?idx.count:P.count; const grp=g.groups&&g.groups.length?g.groups:[{start:0,count:n,materialIndex:0}];
      for(const gr of grp){ const mat=mats[gr.materialIndex||0]; if(!mat||mat.transparent&&mat.opacity<0.6||mat.polygonOffset) continue; const name=nm(o,mat)+(o.isInstancedMesh?'(i)':'');
        for(let t=gr.start;t<Math.min(n,gr.start+gr.count);t+=3){ for(let q=0;q<3;q++){ const a=idx?idx.getX(t+q):t+q; v[q].fromBufferAttribute(P,a).applyMatrix4(m4); }
          const e1=v[1].clone().sub(v[0]), e2=v[2].clone().sub(v[0]), nn=e1.clone().cross(e2); const ar=nn.length()/2; if(ar<0.004) continue; nn.normalize(); if(nn.y<-0.7) continue;   // faces du dessous : jamais vues
          tris.push({a:v[0].clone(),b:v[1].clone(),c:v[2].clone(),n:nn,d:nn.dot(v[0]),ar,name,side:mat.side}); } } } });
  // regroupement par plan
  const H=new Map(); const key=(t,dd)=>[Math.round(t.n.x*40),Math.round(t.n.y*40),Math.round(t.n.z*40),Math.round(t.d*250)+dd].join(',');
  for(const t of tris){ const k=key(t,0); let L=H.get(k); if(!L) H.set(k,L=[]); L.push(t); }
  const pairs=new Map(); let bad=0;
  const proj=(t)=>{ const n=t.n; const ax=Math.abs(n.x)>Math.abs(n.y)&&Math.abs(n.x)>Math.abs(n.z)?0:Math.abs(n.y)>Math.abs(n.z)?1:2; const f=(p)=>ax===0?[p.y,p.z]:ax===1?[p.x,p.z]:[p.x,p.y]; return [f(t.a),f(t.b),f(t.c)]; };
  const inTri=(p,T)=>{ const s=(a,b,c)=>(a[0]-c[0])*(b[1]-c[1])-(b[0]-c[0])*(a[1]-c[1]); const d1=s(p,T[0],T[1]),d2=s(p,T[1],T[2]),d3=s(p,T[2],T[0]); const neg=d1<-1e-6||d2<-1e-6||d3<-1e-6, pos=d1>1e-6||d2>1e-6||d3>1e-6; return !(neg&&pos); };
  for(const [k,L] of H){ const [kx,ky,kz,kd]=k.split(',').map(Number); const L2=[...L]; const n1=H.get([kx,ky,kz,kd+1].join(',')); if(n1) L2.push(...n1);
    if(L2.length<2||L2.length>4000) continue;
    for(let i=0;i<L.length;i++) for(let j=i+1;j<L2.length;j++){ const A=L[i],Bt=L2[j]; if(A===Bt) continue; if(A.n.dot(Bt.n)<0.995||Math.abs(A.d-Bt.d)>0.0035) continue;   // 3,5 mm : en dessous, le tampon de profondeur ne sépare plus les surfaces à distance de jeu
      const PA=proj(A), PB=proj(Bt); // échantillonnage : centre et milieux des arêtes de A à l'intérieur de B (et l'inverse)
      const samp=(P)=>[[ (P[0][0]+P[1][0]+P[2][0])/3,(P[0][1]+P[1][1]+P[2][1])/3 ]].concat([0,1,2].map(q=>{ const r=(q+1)%3, c=[(P[0][0]+P[1][0]+P[2][0])/3,(P[0][1]+P[1][1]+P[2][1])/3]; return [(P[q][0]+P[r][0])/2*0.7+c[0]*0.3,(P[q][1]+P[r][1])/2*0.7+c[1]*0.3]; }));
      let hit=samp(PA).some(p=>inTri(p,PB))||samp(PB).some(p=>inTri(p,PA)); if(!hit) continue;
      if(A.name===Bt.name && !/arch|instColor/.test(A.name)) continue;   // même matériau uni : superposition invisible
      bad++; const pk=[A.name,Bt.name].sort().join(' ⟷ '); if(process.env.DET && pk.includes(process.env.DET) && (global.__dn=(global.__dn||0)+1)<=+(process.env.DN||8)) { const bb=(t)=>{ const xs=[t.a.x,t.b.x,t.c.x], ys=[t.a.y,t.b.y,t.c.y], zs=[t.a.z,t.b.z,t.c.z]; return '['+Math.min(...xs).toFixed(2)+'..'+Math.max(...xs).toFixed(2)+' | '+Math.min(...ys).toFixed(2)+'..'+Math.max(...ys).toFixed(2)+' | '+Math.min(...zs).toFixed(2)+'..'+Math.max(...zs).toFixed(2)+']'; }; console.log('  DET', pk, 'n', A.n.toArray().map(x=>x.toFixed(2)).join(','), 'dA', A.d.toFixed(3), 'dB', Bt.d.toFixed(3), bb(A), bb(Bt)); } const e=pairs.get(pk)||{n:0,ar:0,at:null}; e.n++; e.ar+=Math.min(A.ar,Bt.ar); if(!e.at) e.at=A.a.toArray().map(x=>x.toFixed(1)).join(','); pairs.set(pk,e); } }
  totalBad+=bad; let area=0; for(const [,e] of pairs) area+=e.ar; worstArea=Math.max(worstArea,area);
  console.log('secteur près de',px,pz,'('+World.zoneOf(px,pz)+') :',tris.length,'triangles,',bad,'paires coplanaires superposées');
  for(const [k,e] of [...pairs].sort((a,b)=>b[1].ar-a[1].ar).slice(0,12)) console.log('   ',k,':',e.n,'paires, ~'+e.ar.toFixed(1)+' m², ex. en',e.at);
}
ok(worstArea<3,'surfaces superposées visibles (scintillement) : '+totalBad+' paires, au plus '+worstArea.toFixed(1)+' m² par secteur (petits recouvrements de mobilier tolérés)');
console.log(fails+' échec(s)');
`);
