require('./harness')(`
Math.random=(function(){let s=9;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const v=Game.player; Game.started=true; Streamer.update(v.pos.x,v.pos.z,0,true);
Wanted.crime(500,true); Wanted.stars=4; Wanted.heat=Math.max(Wanted.heat,450);
let arrive=-1, minD=1e9, seen=0, maxAlt=0, minClear=1e9;
for(let i=0;i<60*40;i++){ Game.tick(1/60); const h=Police.helis[0]; if(h){ const d=Math.hypot(h.pos.x-v.pos.x,h.pos.z-v.pos.z); minD=Math.min(minD,d); if(arrive<0&&d<80) arrive=i/60; if(h.sees) seen++; minClear=Math.min(minClear, h.pos.y-Police.maxBldgNear(h.pos.x,h.pos.z,10)); if(!isFinite(h.pos.x)) throw new Error('NaN'); } if(Arrest.on) break; }
console.log('hélicos',Police.helis.length,'arrivée à <80 m :',arrive.toFixed(1),'s ; dist min',minD.toFixed(0),'m ; frames où il voit le joueur',seen,'; marge min au-dessus des immeubles',minClear.toFixed(0),'m');
Wanted.clear(); for(let i=0;i<60*30;i++) Game.tick(1/60); console.log('après fin de recherche : hélicos restants',Police.helis.length);
`);
