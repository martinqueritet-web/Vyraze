require('./harness')(`
Game.init(); const v=Game.player; Game.started=true; Traffic.target=0;
v.setPose(4800-2.2,4400,0); Streamer.update(v.pos.x,v.pos.z,0,true); Input.keys.KeyW=true; let n=0;
for(let i=0;i<60*45;i++){ Game.tick(1/60); const gh=World.heightAt(v.pos.x,v.pos.z); if(v.pos.y<gh-0.25 && n++<12) console.log((i/60).toFixed(2),'x',v.pos.x.toFixed(2),'z',v.pos.z.toFixed(1),'y',v.pos.y.toFixed(2),'gh',gh.toFixed(2),'road',!!World.roadAt(v.pos.x,v.pos.z),'raw',World.terrainFlat(v.pos.x,v.pos.z).toFixed(2),'kmh',(v.speed*3.6).toFixed(0),'yaw',v.yaw.toFixed(2),'onG',v.onGround); }
`);
