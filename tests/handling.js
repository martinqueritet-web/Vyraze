// Banc d'essai de tenue de route (sol plat, asphalte)
require('./harness')(`
const flat = (x,z,o)=>{ o=o||{}; o.h=0; o.base=0; o.surf=globalThis.__SURF||'asphalt'; o.road=null; return o; };
World.ground = flat;
const spec = Object.assign(process.env.TYPE ? vehicleSpec(process.env.TYPE) : (globalThis.__SPEC || {}), JSON.parse(process.env.OVR || '{}'));
const mk=()=>{ const v=new Vehicle(spec); v.setPose(0,0,0); return v; };
const dt=1/120, run=(v,sec,fn)=>{ for(let i=0;i<sec/dt;i++){ fn&&fn(v,i*dt); v.step(dt); } };
const beta=v=>Math.atan2(v.vLat, Math.max(0.5,Math.abs(v.vLong)))*180/Math.PI;
const out={};
// 1) virage stabilisé à 72 km/h, braquage complet
{ const v=mk(); v.vel.set(0,0,20); let bmax=0, ay=0, spin=false; run(v,6,(v,t)=>{ v.control(v.speed<20?0.4:0,0,1,false,dt,null); }); run(v,2,(v,t)=>{ v.control(v.speed<20?0.4:0,0,1,false,dt,null); bmax=Math.max(bmax,Math.abs(beta(v))); ay=Math.max(ay, v.speed*Math.abs(v.w)); if(Math.abs(beta(v))>35) spin=true; });
  out.virage72={ay_g:(ay/9.81).toFixed(2), derive_deg:bmax.toFixed(1), tête_à_queue:spin, kmh:(v.speed*3.6).toFixed(0)}; }
// 2) coup de volant à 110 km/h puis relâche
{ const v=mk(); v.vel.set(0,0,30.5); let bmax=0, spin=false; run(v,0.8,(v)=>v.control(0.3,0,1,false,dt,null)); run(v,2.5,(v)=>{ v.control(0.3,0,0,false,dt,null); bmax=Math.max(bmax,Math.abs(beta(v))); if(Math.abs(beta(v))>30) spin=true; });
  out.coupVolant110={derive_max:bmax.toFixed(1), tête_à_queue:spin, derive_finale:beta(v).toFixed(1)}; }
// 3) pleine accélération en virage à 50 km/h
{ const v=mk(); v.vel.set(0,0,14); let bmax=0; run(v,3,(v)=>{ v.control(1,0,0.6,false,dt,null); bmax=Math.max(bmax,Math.abs(beta(v))); });
  out.gazEnVirage={derive_max:bmax.toFixed(1)}; }
// 4) freinage d'urgence en virage à 90 km/h
{ const v=mk(); v.vel.set(0,0,25); let bmax=0, d0=0; run(v,0.5,(v)=>v.control(0,0,0.4,false,dt,null)); run(v,4,(v)=>{ v.control(0,1,0.4,false,dt,null); bmax=Math.max(bmax,Math.abs(beta(v))); });
  out.freinageVirage={derive_max:bmax.toFixed(1)}; }
// 5) frein à main à 60 km/h
{ const v=mk(); v.vel.set(0,0,16.7); let bmax=0; run(v,1.2,(v)=>{ v.control(0,0,0.5,true,dt,null); bmax=Math.max(bmax,Math.abs(beta(v))); }); out.freinAMain={derive_max:bmax.toFixed(1)}; }
// 6) slalom à 80 km/h : précision (écart de trajectoire)
{ const v=mk(); v.vel.set(0,0,22.2); let lat=0; run(v,6,(v,t)=>{ v.control(v.speed<22?0.4:0,0,0.35*Math.sin(t*2.2),false,dt,null); lat=Math.max(lat,Math.abs(beta(v))); }); out.slalom80={derive_max:lat.toFixed(1)}; }
// 7) 0-100, 100-0
{ const v=mk(); let t100=0; run(v,8,(v,t)=>{ v.control(1,0,0,false,dt,null); if(!t100&&v.speed>=27.78) t100=t; }); const w=mk(); w.vel.set(0,0,27.78); let d=0,tb=0; run(w,6,(w,t)=>{ w.control(0,1,0,false,dt,null); if(w.speed>0.3){ d=Math.max(d,w.pos.z); tb=t; } });
  out.perf={zero100:t100.toFixed(2), freinage100:d.toFixed(1)+' m'}; }
console.log(JSON.stringify(out,null,0).replace(/},/g,'},\\n'));
`);
