require('./harness')(`
World.ground=(x,z,o)=>{ o=o||{}; o.h=0; o.base=0; o.surf='asphalt'; o.road=null; return o; };
const w=new Vehicle(); w.setPose(0,0,0); w.vel.set(0,0,27.78); const dt=1/120;
for(let i=0;i<500;i++){ w.control(0,1,0,false,dt,null); w.step(dt); if(i%30==0) console.log((i*dt).toFixed(2),'v',w.speed.toFixed(2),'z',w.pos.z.toFixed(1),'vLong',w.vLong.toFixed(2),'brk',w.brake,'onG',w.onGround,'y',w.pos.y.toFixed(3)); }
`);
