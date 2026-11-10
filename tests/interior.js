// Intérieurs : pour chaque type de bâtiment et plusieurs graines, détecte automatiquement
// scintillement (surfaces superposées), meubles qui traversent les murs ou d'autres meubles,
// objets hors de la pièce, portes / sortie / escaliers inaccessibles ; v36 : étage praticable depuis l'escalier.
require('./harness')(require('./zflib')+`
Game.init(); let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
const kinds=(process.env.KINDS||'house,house2,shop,warehouse,lobby,station,cafe,resto,boutique,bank,salon,club').split(','), seeds=+(process.env.SEEDS||6);
const sizes=[[12,10],[18,14],[30,22]];
const S={zf:0,zfA:0,clip:0,out:0,unreach:0,cover:[],worst:{}}; const det=process.env.DET;
const isWall=(c)=>(c.maxX-c.minX<=0.16&&c.maxZ-c.minZ>0.3)||(c.maxZ-c.minZ<=0.16&&c.maxX-c.minX>0.3);
for(const kind of kinds) for(let s=0;s<seeds;s++){ const [w,d]=sizes[s%3];
  const it=Interior.generate({id:'ti'+kind+s,w,d,acc:{kind,seed:1000+s*7919}}); const W=it.W, D=it.D, tag=kind+'#'+s;
  // 1) scintillement
  const z=zfScan(it.scene); S.zf+=z.bad; S.zfA=Math.max(S.zfA,z.area); if(z.area>0.3) S.worst[tag+' zf']=[...z.pairs].map(([k,e])=>k+' ('+e.ar.toFixed(2)+' m² en '+e.at+')').slice(0,4).join(' ; ');
  // 2) meubles qui se traversent ou traversent les murs (volumes de collision au sol)
  const cols=it.colliders.filter(c=>c.y1-c.y0>0.12); const walls=cols.filter(isWall), furn=cols.filter(c=>!isWall(c));
  const ov=(a,b,m)=>Math.min(a.maxX,b.maxX)-Math.max(a.minX,b.minX)>m&&Math.min(a.maxZ,b.maxZ)-Math.max(a.minZ,b.minZ)>m&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>0.05;
  let clip=0; const ex=[];
  for(const f of furn){ for(const wl of walls) if(ov(f,wl,0.04)){ clip++; if(ex.length<3) ex.push('meuble/mur '+'['+wl.minX.toFixed(2)+'..'+wl.maxX.toFixed(2)+','+wl.minZ.toFixed(2)+'..'+wl.maxZ.toFixed(2)+'] ['+f.minX.toFixed(2)+'..'+f.maxX.toFixed(2)+','+f.minZ.toFixed(2)+'..'+f.maxZ.toFixed(2)+' y'+f.y0.toFixed(2)+'..'+f.y1.toFixed(2)+']'); }
    for(const g of furn) if(g!==f&&f.minX<g.minX&&ov(f,g,0.06)){ clip++; if(ex.length<3) ex.push('meuble/meuble '+[f,g].map(c=>'['+c.minX.toFixed(2)+'..'+c.maxX.toFixed(2)+','+c.minZ.toFixed(2)+'..'+c.maxZ.toFixed(2)+' y'+c.y0.toFixed(2)+'..'+c.y1.toFixed(2)+']').join(' ')); } }
  S.clip+=clip; if(clip) S.worst[tag+' clip']=ex.join(' ; ');
  // 3) géométrie hors de la pièce
  const bb=new THREE.Box3(); let out=0; it.scene.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh) return; o.updateMatrixWorld(); bb.setFromObject(o); if(bb.min.x<-W/2-0.35||bb.max.x>W/2+0.35||bb.min.z<-D/2-0.35||bb.max.z>D/2+0.35) { out++; if(!S.worst[tag+' out']) S.worst[tag+' out']=(o.material.name||o.material.type)+' '+bb.min.toArray().map(v=>v.toFixed(1))+' → '+bb.max.toArray().map(v=>v.toFixed(1)); } });
  S.out+=out;
  // 4) accessibilité : remplissage depuis l'entrée sur une grille de 20 cm (rayon du corps 0,28 m)
  const cell=0.2, nx=Math.ceil(W/cell), nz=Math.ceil(D/cell), blk=new Uint8Array(nx*nz), seen=new Uint8Array(nx*nz), r=0.28;
  const gnd=it.colliders.filter(c=>c.y0<1.4&&c.y1>0.25);
  for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ const x=-W/2+(i+0.5)*cell, zz=-D/2+(j+0.5)*cell; for(const c of gnd) if(x>c.minX-r&&x<c.maxX+r&&zz>c.minZ-r&&zz<c.maxZ+r){ blk[i*nz+j]=1; break; } }
  for(const dr of it.doors){ const i=Math.floor((dr.cx+W/2)/cell), j=Math.floor((dr.cz+D/2)/cell); for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++){ const q=(i+a)*nz+(j+b); if(i+a>=0&&i+a<nx&&j+b>=0&&j+b<nz&&dr.y<0.5){ const x=-W/2+(i+a+0.5)*cell, zz=-D/2+(j+b+0.5)*cell; if(Math.hypot(x-dr.cx,zz-dr.cz)<0.5) blk[q]=0; } } }
  const si=Math.floor((it.spawn.x+W/2)/cell), sj=Math.floor((it.spawn.z+D/2)/cell); const st=[si*nz+sj]; let free=0, reach=0;
  for(let q=0;q<nx*nz;q++) if(!blk[q]) free++;
  if(blk[st[0]]) { S.unreach++; const c=gnd.find(c=>it.spawn.x>c.minX-r&&it.spawn.x<c.maxX+r&&it.spawn.z>c.minZ-r&&it.spawn.z<c.maxZ+r); S.worst[tag+' spawn']='entrée bloquée en '+it.spawn.x.toFixed(2)+','+it.spawn.z.toFixed(2)+' par ['+c.minX.toFixed(2)+'..'+c.maxX.toFixed(2)+','+c.minZ.toFixed(2)+'..'+c.maxZ.toFixed(2)+' y'+c.y0.toFixed(2)+'..'+c.y1.toFixed(2)+']'; }
  else { seen[st[0]]=1; while(st.length){ const q=st.pop(); reach++; const i=Math.floor(q/nz), j=q%nz; for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const I=i+a,J=j+b; if(I<0||J<0||I>=nx||J>=nz) continue; const k=I*nz+J; if(!seen[k]&&!blk[k]){ seen[k]=1; st.push(k); } } }
    const cov=reach/Math.max(1,free); S.cover.push(cov);
    const lost=it.doors.filter(dr=>dr.y<0.5).filter(dr=>{ const i=Math.floor((dr.cx+W/2)/cell), j=Math.floor((dr.cz+D/2)/cell); for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++){ const I=i+a,J=j+b; if(I>=0&&J>=0&&I<nx&&J<nz&&seen[I*nz+J]) return false; } return true; });
    let stairOk=true; if(it.stairs){ const sx=it.stairs.x0!==undefined?it.stairs.x0:it.stairs.x, sz=it.stairs.z0!==undefined?it.stairs.z0:it.stairs.z; if(sx!==undefined){ stairOk=false; const i=Math.floor((sx+W/2)/cell), j=Math.floor((sz+D/2)/cell); for(let a=-4;a<=4;a++) for(let b=-4;b<=4;b++){ const I=i+a,J=j+b; if(I>=0&&J>=0&&I<nx&&J<nz&&seen[I*nz+J]) stairOk=true; } } }
    if(lost.length||cov<0.6||!stairOk){ S.unreach++; S.worst[tag+' acc']='couverture '+(cov*100).toFixed(0)+' %, portes isolées '+lost.length+(stairOk?'':', escalier inaccessible'); } }
  // 5) v36 : étage : depuis le haut de l'escalier, toutes les portes de l'étage et presque toute la surface sont atteignables à pied
  if(it.upper&&it.stairs){ const U=it.upper, F2=U.y, ub=new Uint8Array(nx*nz), us=new Uint8Array(nx*nz);
    const ug=it.colliders.filter(c=>c.y0<F2+1.4&&c.y1>F2+0.25);
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ const x=-W/2+(i+0.5)*cell, zz=-D/2+(j+0.5)*cell; if(x>U.hole.x0&&x<U.hole.x1&&zz>U.hole.z0&&zz<U.hole.z1){ ub[i*nz+j]=1; continue; } for(const c of ug) if(x>c.minX-r&&x<c.maxX+r&&zz>c.minZ-r&&zz<c.maxZ+r){ ub[i*nz+j]=1; break; } }
    for(const dr of it.doors) if(dr.y>0.5){ const i=Math.floor((dr.cx+W/2)/cell), j=Math.floor((dr.cz+D/2)/cell); for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++){ const I=i+a,J=j+b; if(I>=0&&I<nx&&J>=0&&J<nz){ const x=-W/2+(I+0.5)*cell, zz=-D/2+(J+0.5)*cell; if(Math.hypot(x-dr.cx,zz-dr.cz)<0.5) ub[I*nz+J]=0; } } }
    const sx2=(it.stairs.x0+it.stairs.x1)/2, sz2=it.stairs.z1+0.45, si2=Math.floor((sx2+W/2)/cell), sj2=Math.floor((sz2+D/2)/cell), st2=[si2*nz+sj2]; let fr2=0, re2=0;
    for(let q=0;q<nx*nz;q++) if(!ub[q]) fr2++;
    if(ub[st2[0]]){ S.unreach++; S.worst[tag+' étage']='haut de l\\'escalier bloqué'; }
    else { us[st2[0]]=1; while(st2.length){ const q=st2.pop(); re2++; const i=Math.floor(q/nz), j=q%nz; for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ const I=i+a,J=j+b; if(I<0||J<0||I>=nx||J>=nz) continue; const k=I*nz+J; if(!us[k]&&!ub[k]){ us[k]=1; st2.push(k); } } }
      const lost2=it.doors.filter(dr=>dr.y>0.5).filter(dr=>{ const i=Math.floor((dr.cx+W/2)/cell), j=Math.floor((dr.cz+D/2)/cell); for(let a=-2;a<=2;a++) for(let b=-2;b<=2;b++){ const I=i+a,J=j+b; if(I>=0&&J>=0&&I<nx&&J<nz&&us[I*nz+J]) return false; } return true; });
      const cov2=re2/Math.max(1,fr2); S.up=(S.up||[]); S.up.push(cov2); if(lost2.length||cov2<0.8){ S.unreach++; S.worst[tag+' étage']='couverture '+(cov2*100).toFixed(0)+' %, portes isolées '+lost2.length; } } }
  if(det) console.log(tag, W.toFixed(1)+'×'+D.toFixed(1), 'zf', z.bad, z.area.toFixed(2), 'clip', clip, 'out', out);
  Interior.dispose(it);
}
for(const k in S.worst) console.log('   ',k,':',S.worst[k]);
const n=kinds.length*seeds;
ok(S.zfA<0.6, 'scintillement dans les intérieurs : '+S.zf+' paires, au plus '+S.zfA.toFixed(2)+' m² par pièce ('+n+' intérieurs)');
ok(S.clip===0, 'meubles qui traversent un mur ou un autre meuble : '+S.clip);
ok(S.out===0, 'objets dépassant de la pièce : '+S.out);
ok(S.unreach===0, 'entrée, portes et escaliers accessibles à pied : '+(n-S.unreach)+'/'+n+' (surface libre atteinte en moyenne '+(S.cover.reduce((a,b)=>a+b,0)/Math.max(1,S.cover.length)*100).toFixed(0)+' %)');
if(S.up) console.log('étages : surface atteinte depuis l\\'escalier en moyenne '+(S.up.reduce((a,b)=>a+b,0)/S.up.length*100).toFixed(0)+' % ('+S.up.length+' maisons à étage)');
console.log(fails+' échec(s)');
`);
