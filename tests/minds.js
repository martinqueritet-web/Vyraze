require('./harness')(`
Math.random=(function(){let s=7;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); Game.enterCar(true); Game.started=true; const v=Game.player; Streamer.update(v.pos.x,v.pos.z,0,true);
for(let i=0;i<300&&Peds.list.length<Peds.target;i++) Peds.trySpawn({px:v.pos.x,pz:v.pos.z},Math.random,true);
for(let i=0;i<30;i++) Game.tick(1/30);
console.log('peds', Peds.list.length);
const p=Peds.list.find(q=>q.state==='walk'); const ps=Minds.persona(p.app); console.log('persona', JSON.stringify(ps));
// frôlement
Minds.nearMiss(p, v); p.state='dodge'; p.t=0.01; p.dv={x:0,z:0};
for(let i=0;i<5;i++) Game.tick(1/30);
console.log('after dodge', p.state, p.rx, Minds.bubbles.length);
// témoins
Minds.witness(p.pos.x+12,p.pos.z,'hit',40); let f=0,c=0; for(const q of Peds.list){ if(q.rx==='film') f++; if(q.rx==='call') c++; } console.log('film',f,'call',c);
for(let i=0;i<600;i++) Game.tick(1/30);
let rs=0; for(const q of Peds.list) if(q.state==='react') rs++; console.log('react after 20s', rs, 'states', [...new Set(Peds.list.map(q=>q.state))].join(','));
// conversation hors ligne
Game.mode='foot'; Foot.pos.copy(p.pos); const ctx=Talk.context(p); console.log(ctx.split('\\n').slice(0,4).join(' | '));
console.log(Talk.offline(p,'Salut, ça va ?')); console.log(Talk.offline(p,'Il y a un garage près d ici ?')); console.log(Talk.offline(p,'Tu fais quoi dans la vie ?'));
p.state='follow'; p.t=5; for(let i=0;i<200;i++) Game.tick(1/30); console.log('follow end', p.state);
console.log('rumors', JSON.stringify(Minds.rep.events));
`);
