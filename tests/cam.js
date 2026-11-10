require('./harness')(`
Game.init(); const v=Game.player; Streamer.update(v.pos.x,v.pos.z,0,true); Game.started=true;
for(let i=0;i<5;i++) Game.tick(1/60);
const c=Game.camera; console.log('cam',c.position.toArray().map(x=>x.toFixed(2)), 'near',c.near,'far',c.far,'fov',c.fov.toFixed(1),'quat',c.quaternion.toArray().map(x=>x.toFixed(2)));
console.log('player',v.pos.toArray().map(x=>x.toFixed(2)));
const piv=new THREE.Vector3(v.pos.x,v.pos.y+1.3,v.pos.z); const d=new THREE.Vector3(0,1.15,-7.4); const len=d.length(); d.normalize(); console.log('ray t',Collide.ray(piv,d,len));
`);
