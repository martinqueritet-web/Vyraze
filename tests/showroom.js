// v54 : concession : catalogue, peinture réelle du modèle 3D, options, achat vérifié, voiture au garage
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
require('./harness')(`
const store=__store;
Math.random=(function(){let s=4;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for(let i=0;i<10;i++) G.tick(1/30);
const C=Showroom.catalog();
ok(C.length>=18 && C.every(v=>v.id && v.brand && v.model && v.category && v.price>0 && v.availableColors.length>=10 && v.performance.vmax>50 && v.handling>0 && v.model3d), 'catalogue : '+C.length+' modèles complets');
const sp=Showroom.vehicle('sport'); ok(sp.price===CAR_PRICE.sport && sp.level===CAR_LEVEL.sport, 'prix et niveau de la sportive repris du jeu');
const D=Showroom.dealerOf({x:100,z:200,name:'Concession test'}); ok(D.id==='dealer_100_200' && D.availableVehicles.includes('sport'), 'concession : identifiant, véhicules disponibles');
// peinture : on change le vrai matériau
Showroom.build=function(){ this.scene=new THREE.Scene(); this.turn=new THREE.Group(); this.scene.add(this.turn); this.shadow=new THREE.Mesh(); };
Showroom.build(); Showroom.setCar('coupe'); Showroom.paint(0x16a05a);
ok(Showroom.car.mm.u.uPaint.value.getHex()===new THREE.Color().setHex(0x16a05a).getHex(), 'la couleur choisie modifie la peinture du modèle 3D');
// achat : niveau insuffisant
Career.s.money=500000; Career.s.xp=0;
let r=Showroom.purchase(G,{vehicleId:'sport',selectedColor:0x1d5fd6,selectedOptions:[]}); ok(!r.ok && /Niveau/.test(r.why) && Career.s.money===500000, 'niveau insuffisant : refusé, rien débité');
Career.s.xp=400000; Career.s.money=1000;
r=Showroom.purchase(G,{vehicleId:'sport',selectedColor:0x1d5fd6,selectedOptions:[]}); ok(!r.ok && Career.s.money===1000, 'pas assez d\\'argent : refusé');
r=Showroom.purchase(G,{vehicleId:'sport',selectedColor:0x123456,selectedOptions:[]}); ok(!r.ok, 'couleur hors catalogue refusée');
Career.s.money=200000; const n0=Career.s.cars.length;
const cust={vehicleId:'sport',selectedColor:0x1d5fd6,selectedOptions:['eng','nit']}, tot=Showroom.total(cust);
ok(tot===CAR_PRICE.sport+2500+8000, 'total avec options : '+fmtEur(tot));
r=Showroom.purchase(G,cust); const rec=r.rec;
ok(r.ok && Career.s.money===200000-tot && Career.s.cars.length===n0+1 && rec.type==='sport' && rec.color===0x1d5fd6 && rec.up.eng===1 && rec.up.nit===1, 'achat : débité, voiture au garage avec sa couleur et ses options');
Places.deliver(G,{x:G.player.pos.x+30,z:G.player.pos.z},rec.type,rec.color,rec);
ok(G.player.ownId===rec.id && G.mode==='car' && G.car.mm.u.uPaint.value.getHex()===new THREE.Color().setHex(0x1d5fd6).getHex(), 'livrée devant le hall, au volant, bonne couleur');
const maxT=G.player.maxT; ok(G.player._base && Math.abs(maxT/G.player._base.maxT-1.12)<0.01, 'option moteur appliquée à la voiture (+12 %)');
Career.save(); const sv=JSON.parse(store['asphalte.career.'+Career.s.id]); ok(sv.cars.some(c=>c.id===rec.id && c.up.nit===1), 'enregistrée dans la sauvegarde');
console.log(fails+' échec(s)');
`);
