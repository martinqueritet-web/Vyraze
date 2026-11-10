require('./harness')(`
for (const k of [0, 0.32, -0.32]) for (const kp of [1.9, 1.0]) {
  const v=new Vehicle(POLICE_SPEC); v.setPose(0,0,0); v.vel.set(0,0,20); let maxDev=0, osc=0, prevS=0;
  for(let i=0;i<1200;i++){ const tx=4, tz=v.pos.z+20; const f=fwdOf(v.yaw), dx=tx-v.pos.x, dz=tz-v.pos.z; const fw=dx*f.x+dz*f.z, lf=dx*f.z-dz*f.x; const ang=Math.atan2(lf,fw); const st=clamp(-ang*kp+v.w*k,-1,1); if(Math.sign(st)!==Math.sign(prevS)&&Math.abs(st)>0.3) osc++; prevS=st; v.control(0.5,0,st,false,1/120,null); v.step(1/120); if(i>600) maxDev=Math.max(maxDev,Math.abs(v.pos.x-4)); }
  console.log('k',k,'kp',kp,'final x',v.pos.x.toFixed(2),'dev after 5s',maxDev.toFixed(2),'osc',osc,'yaw',v.yaw.toFixed(2));
}
`);
