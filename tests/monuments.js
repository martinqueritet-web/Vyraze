// v58 : monuments (îlots choisis, construction, collisions, passage sous l'arche, horloge, lumière de nuit), quartiers
require('./harness')(`
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Monuments.forBlock(0,0);
ok(Monuments.list.length===5, 'les 5 monuments ont trouvé leur place ('+Monuments.list.map(m=>m.id+'@'+Math.round(m.x)+','+Math.round(m.z)).join(' ')+')');
for(const m of Monuments.list){ const p=World.blockPlan(m.i,m.j); ok(p && p.type==='monument' && p.mon===m && p.extras.some(e=>e.t==='monument'), m.name+' : îlot « place du monument » ('+World.zoneOf(m.x,m.z)+')'); }
const ids=Monuments.list.map(m=>m.i+','+m.j); ok(new Set(ids).size===5, 'chaque monument a son îlot');
Monuments.blocks=null; Monuments.forBlock(0,0); ok(Monuments.list.map(m=>m.i+','+m.j).join()===ids.join(), 'même emplacement à chaque partie');
// construction du secteur de l'arche
const A=Monuments.byId('arche'); const ch=Streamer.build(Math.floor(A.x/CHUNK), Math.floor(A.z/CHUNK), 0);
const near=ch.colliders.filter(c=>c.type==='wall' && Math.hypot((c.minX+c.maxX)/2-A.x,(c.minZ+c.maxZ)/2-A.z)<16);
ok(near.length>=3, 'arche : piles et attique ont des collisions ('+near.length+')');
const blockedAt=(x,z,y)=>ch.colliders.some(c=>c.type==='wall' && x>c.minX && x<c.maxX && z>c.minZ && z<c.maxZ && y>c.y0 && y<c.y1);
ok(!blockedAt(A.x, A.z, 1), 'on passe sous l\\'arche (au centre, à hauteur d\\'homme)');
ok(blockedAt(A.x-9, A.z, 1), 'une pile de l\\'arche bloque');
// horloge
const H=Monuments.byId('horloge'); const ch2=Streamer.build(Math.floor(H.x/CHUNK), Math.floor(H.z/CHUNK), 0); Streamer.chunks.set(ch2.cx+','+ch2.cz, ch2);
const hands=Monuments.live.filter(h=>h.ch===ch2); ok(hands.length===8, '4 cadrans, 8 aiguilles');
G.tod=15.5; Monuments.update(); const hh=hands.find(h=>h.hour), mh=hands.find(h=>!h.hour);
ok(Math.abs(hh.hnd.rotation.z + (3.5/12)*Math.PI*2)<1e-6 && Math.abs(mh.hnd.rotation.z + 0.5*Math.PI*2)<1e-6, 'l\\'horloge donne l\\'heure du jeu (15 h 30)');
Env.night=0; Monuments.update(); const d0=M.monStone.emissiveIntensity; Env.night=1; Monuments.update(); ok(d0===0 && M.monStone.emissiveIntensity>0.25 && M.monGlow.emissiveIntensity>2, 'monuments éclairés la nuit, pas le jour');
// tous les monuments se construisent sans erreur
let built=0; for(const m of Monuments.list){ try{ const c=Streamer.build(Math.floor(m.x/CHUNK), Math.floor(m.z/CHUNK), 0); if(c.colliders.some(q=>q.type==='wall' && Math.hypot((q.minX+q.maxX)/2-m.x,(q.minZ+q.maxZ)/2-m.z)<12)) built++; }catch(e){ console.log(m.id, e.message); } }
ok(built===5, 'les 5 monuments se construisent ('+built+')');
// quartiers
ok(Districts.nameAt(-300,100)==='Cœur de Ville' && Districts.nameAt(300,100)==='Les Tours', 'centre : Cœur de Ville / Les Tours');
ok(Districts.nameAt(-800,-800)==='Vieux Quartier' && Districts.nameAt(C2.x,C2.z)==='Port-Azur Centre', 'Vieux Quartier, Port-Azur');
ok(Districts.labels().length>=12, 'noms des quartiers pour la carte ('+Districts.labels().length+')');
ok(Minds.placeName(A.x+30,A.z).includes('Arche du Centenaire'), 'les passants situent les lieux par les monuments : '+Minds.placeName(A.x+30,A.z));
// découverte d'un monument
if(G.mode==='car') G.exitCar(); Foot.pos.set(A.x+20,0,A.z); const xp0=Career.s.xp||0; Districts.update(0.1,G);
ok(Districts.last==='Arche du Centenaire' && (Career.s.visited||{}).arche, 'arrivée près du monument : bandeau et découverte enregistrée');
Districts.monSeen={}; const xp1=Career.s.xp||0; Districts.update(0.1,G); ok((Career.s.xp||0)===xp1, 'le bonus de découverte n\\'est donné qu\\'une fois');
Foot.pos.set(-800,0,-800); Districts.cur='Les Tours'; for(let i=0;i<20;i++) Districts.update(0.1,G); ok(Districts.cur==='Vieux Quartier' && Districts.last==='Vieux Quartier', 'entrée dans un quartier : bandeau');
console.log(fails+' échec(s)');
`);
