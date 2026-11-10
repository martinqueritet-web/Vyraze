require('./harness')(`
Game.init(); const v=Game.player; Game.started=true; Traffic.target=0;
v.setPose(4800-2.2,4400,0); Streamer.update(v.pos.x,v.pos.z,0,true); Input.keys.KeyW=true; let air=0, maxAir=0, cur=0, maxH=0;
for(let i=0;i<60*45;i++){ Game.tick(1/60); const gh=World.heightAt(v.pos.x,v.pos.z); const h=v.pos.y-gh; if(h>0.15){ cur++; maxH=Math.max(maxH,h);} else { maxAir=Math.max(maxAir,cur); cur=0; } }
console.log('plus long saut', (maxAir/60).toFixed(2),'s  hauteur max', maxH.toFixed(2),'m');
`);
