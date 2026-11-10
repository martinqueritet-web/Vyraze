require('./harness')(`
Math.random=(function(){let s=5;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<25;i++) Traffic.trySpawn(v.pos.x,v.pos.z,null,Math.random);
for(let i=0;i<300&&Peds.list.length<Peds.target;i++) Peds.trySpawn({px:v.pos.x,pz:v.pos.z},Math.random,true);
const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
const states={}; for(const p of Peds.list) states[p.state]=(states[p.state]||0)+1;
ok(Peds.list.length>=Peds.target*0.9,'foule au départ: '+Peds.list.length+' personnes '+JSON.stringify(states));
let crossStarts=0, crossDone=0, roadBad=0, inBld=0, nan=0, redViol=0, sitMax=0, chatMax=0, waitMax=0;
const seenCross=new Set();
for(let f=0; f<60*90; f++){
  Game.tick(1/60);
  let sit=0, chat=0, wait=0;
  for(const p of Peds.list){
    if(!isFinite(p.pos.x)||!isFinite(p.pos.z)) nan++;
    if(p.state==='sit') sit++; if(p.state==='chat') chat++; if(p.state==='wait') wait++;
    if(p.state==='goto' && !seenCross.has(p)){ seenCross.add(p); crossStarts++; }
    const onRoad = !!World.roadAt(p.pos.x,p.pos.z);
    if(onRoad && (p.state==='walk'||p.state==='idle'||p.state==='chat'||p.state==='sit')) roadBad++;
    if(onRoad && p.state==='goto' && p.wps && p.wps.length===2 && p.wps[0] && !p.wps[0].wait){ // en train de traverser
      const c=p._c; }
    if(f%30===0){ Collide.query(p.pos.x,p.pos.z,0.3,_cq); for(const c of _cq) if(c.type==='bld' && p.pos.x>c.minX+0.05&&p.pos.x<c.maxX-0.05&&p.pos.z>c.minZ+0.05&&p.pos.z<c.maxZ-0.05) inBld++; }
  }
  sitMax=Math.max(sitMax,sit); chatMax=Math.max(chatMax,chat); waitMax=Math.max(waitMax,wait);
}
// traversées terminées = personnes revenues en marche après goto
ok(nan===0,'aucune position invalide');
ok(crossStarts>5,'traversées de rue engagées en 90 s: '+crossStarts+' (attente simultanée max '+waitMax+')');
ok(roadBad===0,'personnes sur la chaussée hors traversée: '+roadBad);
ok(inBld===0,'personnes dans un bâtiment: '+inBld);
ok(chatMax>=2,'groupes en conversation: jusqu\\'à '+chatMax+' personnes');
ok(Peds.list.length>=Peds.target*0.9,'foule maintenue: '+Peds.list.length+' / objectif '+Peds.target);
// feu : personne ne quitte le trottoir quand le feu des voitures est vert
let viol=0, checked=0;
for(let f=0; f<60*60; f++){ Game.tick(1/60); for(const p of Peds.list){ if(p.state==='goto'&&p.wps&&p.wps.length===2&&p._lastWait){ } }
  for(const p of Peds.list){ if(p.state==='wait'){ p._w=p.wps[0].wait; } else if(p._w && p.state==='goto'){ checked++; const c=p._w; if(World.hasLight(c.I,c.J) && lightPhase(c.axis,Traffic.t)!=='R') viol++; p._w=null; } } }
ok(checked>0 && viol===0,'départs de traversée au feu: '+checked+', dont au vert voitures: '+viol);
// percuté
const tgt=Peds.list.find(p=>p.state==='walk'); tgt.state='idle'; tgt.t=10; v.setPose(tgt.pos.x, tgt.pos.z-3.2, 0); v.pos.y=0.15; v.vel.set(0,0,13);
let downSeen=false, fled=0; for(let f=0;f<360;f++){ Game.tick(1/60); if(tgt.state==='down'||tgt.state==='rag') downSeen=true; if(f>=120&&tgt.rag&&tgt.rag.pan) break; }   // jusqu'à ce que le corps se pose (les témoins du point de chute fuient)
for(const p of Peds.list) if(p.state==='flee'||(p.state==='goto'&&p.run>0)||p.state==='dodge') fled++;
ok(downSeen,'piéton percuté : chute ('+tgt.state+', fall '+tgt.fall.toFixed(2)+')'); const near=Peds.list.filter(p=>p!==tgt&&p.state!=='rag'&&p.state!=='down'&&p.pos.distanceTo(tgt.pos)<15).length; ok(near===0||fled>0,'panique autour: '+fled+' personnes fuient ('+near+' à proximité)');
console.log(R.join('\\n'));
`);
