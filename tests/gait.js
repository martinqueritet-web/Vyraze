// Continuité des mouvements : de l'arrêt à la course, aucune articulation ne saute d'une image à l'autre ; pieds au sol à toutes les vitesses
require('./harness')(`
Game.init(); const cr=new CrowdRenderer(4,false); const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
const app=makeAppearance(4242); const s=cr.alloc(app), rig=cr.people[s];
const pos=()=>rig.W.map(m=>new THREE.Vector3().setFromMatrixPosition(m));
let wwI=0, wwF=0, wwS=0, wWalk=0, wJ=0, wF=0, worst=0, wAt=0, foot=0, fAt=0, phase=0, prev=null, spd=0;
// accélération progressive 0 → 5,5 m/s puis freinage, à 60 images/s (vitesse lissée comme dans le jeu)
const prof=[]; for(let f=0;f<600;f++) prof.push(f<420? Math.min(5.5, f/60*1.6) : Math.max(0, 5.5-(f-420)/60*4));
for(let f=0;f<prof.length;f++){ const dt=1/60; spd=prof[f]; if(spd>0.03) phase+=dt*gaitRate(spd,app.height);
  poseHuman(cr,s,app,{x:0,y:0,z:0,yaw:0,fall:0,mode:spd>0.06?'walk':'idle',phase,speed:spd,t:f*dt,headYaw:0,gesture:0});
  const p=pos(); if(prev){ for(let i=0;i<p.length;i++){ const d=p[i].distanceTo(prev[i]); if(spd<2 && d>wWalk){ wWalk=d; wwI=i; wwF=f; wwS=spd; } if(d>worst){worst=d; wAt=spd; wJ=i; wF=f;} } }
  prev=p;
  if(f%6===0 && spd>0.06 && spd<2.2){ const V=HumanLib.cpuSkin(cr,s,3); let mn=1e9; for(let k=1;k<V.length;k+=4) mn=Math.min(mn,V[k]); if(Math.abs(mn)>foot){foot=Math.abs(mn); fAt=spd;} }
}
// à 5,5 m/s une main avance d'environ 15 cm par image : on cherche les sauts (bien au-delà)
ok(worst<0.25,'déplacement max d\\'une articulation entre deux images : '+(worst*100).toFixed(1)+' cm (à '+wAt.toFixed(2)+' m/s, os '+Object.keys(HB).find(k=>HB[k]===wJ)+', image '+wF+')');
ok(wWalk<0.12,'en marche (< 2 m/s) : déplacement max '+(wWalk*100).toFixed(1)+' cm par image (os '+Object.keys(HB).find(k=>HB[k]===wwI)+', '+wwS.toFixed(2)+' m/s, image '+wwF+')');
ok(foot<0.04,'pieds au sol en marche (0 à 2,2 m/s) : écart max '+(foot*100).toFixed(1)+' cm (à '+fAt.toFixed(2)+' m/s)');
// transition marche → course : comparer juste avant et juste après l'ancien seuil (2,8 m/s)
const at=(v)=>{ poseHuman(cr,s,app,{x:0,y:0,z:0,yaw:0,fall:0,mode:'walk',phase:1.0,speed:v,t:0,headYaw:0,gesture:0}); return pos(); };
const a=at(2.79), b=at(2.81); let jump=0; for(let i=0;i<a.length;i++) jump=Math.max(jump,a[i].distanceTo(b[i]));
ok(jump<0.03,'passage marche → course sans saut de pose : '+(jump*100).toFixed(1)+' cm');
console.log(R.join('\\n'));
`);
