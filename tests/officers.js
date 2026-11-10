const seed=+process.argv[2]||3;
require('./harness')(`
Math.random=(function(){let s=${seed};return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<20;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<60;i++) Game.tick(1/60);
// 1) à pied
Input.press('exit'); Game.tick(1/60); Wanted.crime(150,true);
let deployed=-1, maxOff=0, bust=-1, minD=1e9;
for(let i=0;i<60*60;i++){ Game.tick(1/60); if(deployed<0&&Officers.list.some(o=>o.state==='chase')) deployed=i/60; maxOff=Math.max(maxOff,Officers.list.length); for(const o of Officers.list) minD=Math.min(minD,o.pos.distanceTo(Foot.pos)); if(Arrest.on){bust=i/60;break;} }
console.log('à pied : agents déployés à',deployed.toFixed(1),'s, max',maxOff,'agents, distance min',minD.toFixed(1),'m, arrestation à',bust.toFixed(1),'s');
// 2) en voiture à l'arrêt
Game.bustShow=0; for(let i=0;i<400&&Arrest.on;i++) Game.tick(1/60); for(let i=0;i<300;i++) Game.tick(1/60); Game.enterCar(true); Wanted.crime(150,true);
let arr=-1, ap=-1; for(let i=0;i<60*60;i++){ Game.tick(1/60); if(ap<0&&Officers.list.some(o=>o.state==='arrest')) ap=i/60; if(Arrest.on){arr=i/60;break;} }
console.log('en voiture : agent qui s\\'approche à',ap.toFixed(1),'s, arrestation à',arr.toFixed(1),'s');
let bad=0; for(const o of Officers.list){ if(!isFinite(o.pos.x)) bad++; } console.log('agents invalides',bad,'restants',Officers.list.length);
`);
