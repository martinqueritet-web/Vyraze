require('./harness')(`
World.ground=(x,z,o)=>{ o=o||{}; o.h=0; o.base=0; o.surf='asphalt'; o.road=null; return o; };
const v=new Vehicle(); v.setPose(0,0,0); v.vel.set(0,0,25); const dt=1/120;
for(let i=0;i<60;i++){ v.control(0,0,0.4,false,dt,null); v.step(dt); }
for(let i=0;i<480;i++){ v.control(0,1,0.4,false,dt,null); v.step(dt); if(i%24==0) console.log((i*dt).toFixed(2),'v',v.speed.toFixed(1),'beta',(Math.atan2(v.vLat,Math.max(0.5,Math.abs(v.vLong)))*57.3).toFixed(1),'w',v.w.toFixed(2),'delta',v.delta.toFixed(3),'rev',v.reverse); }
`);
