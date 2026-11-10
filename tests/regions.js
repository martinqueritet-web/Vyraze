// Silhouettes de bâtiments (régions) : jamais absentes autour du joueur, même à grande vitesse ou après un saut
require('./harness')(`
Game.init(); Game.started=true; const v=Game.player;
const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
for (const qk of ['low','med']) {
  Game.setQuality(qk, true);
  let miss=0, missNear=0, frames=0;
  const chk=()=>{ const rx=Math.floor(v.pos.x/REGION), rz=Math.floor(v.pos.z/REGION); for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++){ if(!Streamer.regions.has((rx+dx)+','+(rz+dz))){ miss++; if(!dx&&!dz) missNear++; } } frames++; };
  // trajet à 300 km/h en ligne droite à travers la ville (simulation du streaming image par image)
  let x=-3000, z=60; v.setPose(x,z,Math.PI/2); Streamer.update(x,z,0,true);
  for (let f=0; f<60*70; f++){ x+=83/60; v.pos.x=x; v.pos.z=z; Streamer.update(x,z,4); chk(); }
  ok(missNear===0,'['+qk+'] région du joueur toujours présente à 300 km/h ('+frames+' images)');
  ok(miss===0,'['+qk+'] régions voisines toujours présentes ('+miss+' absences)');
  // après un saut (GPS / téléportation) : tout est là au bout de quelques images
  v.setPose(C2.x, C2.z, 0); let fr=0; for(;fr<30;fr++){ Streamer.update(C2.x, C2.z, 4); const rx=Math.floor(C2.x/REGION), rz=Math.floor(C2.z/REGION); let all=true; for(let dx=-1;dx<=1;dx++) for(let dz=-1;dz<=1;dz++) if(!Streamer.regions.has((rx+dx)+','+(rz+dz))) all=false; if(all) break; }
  ok(fr<12,'['+qk+'] après un saut : régions voisines prêtes en '+fr+' images');
}
console.log(R.join('\\n'));
`);
