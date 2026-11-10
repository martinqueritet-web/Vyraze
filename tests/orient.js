require('./harness')(`
initHumanGeo(); let bad=0, tot=0;
for(const k of ['hipsM','hipsF','torsoM','torsoF','neck','thigh','shin','shoe','upperArm','foreArm','skirt','coatHem']){
  const g=HumanGeo[k], p=g.attributes.position, n=g.attributes.normal; let b=0;
  // centre moyen
  let cx=0,cy=0,cz=0; for(let i=0;i<p.count;i++){cx+=p.getX(i);cy+=p.getY(i);cz+=p.getZ(i);} cx/=p.count;cy/=p.count;cz/=p.count;
  for(let i=0;i<p.count;i++){ const dx=p.getX(i)-cx, dz=p.getZ(i)-cz; if(Math.hypot(dx,dz)<0.01) continue; if(dx*n.getX(i)+dz*n.getZ(i)<0) b++; tot++; }
  console.log(k, 'normales inversées', b, '/', p.count); bad+=b; }
`);
