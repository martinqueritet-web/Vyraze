// v56 : logement : propriétés, meubles (achat, pose, déplacement, collision, reprise), style, sauvegarde, migration
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
require('./harness')(`
const store=__store;
Math.random=(function(){let s=6;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Streamer.update(G.player.pos.x,G.player.pos.z,0,true); for(let i=0;i<10;i++) G.tick(1/30);
const s=Career.s; ok(s.schema.version===SaveSchema.latest() && SaveSchema.latest()>=4 && s.furniture && s.homeSeeds, 'format '+SaveSchema.latest()+' : meubles et styles prévus');
const d=Home.ensure(); ok(!!d, 'studio de départ attribué');
let P=Props.list(); ok(P.length>=1 && P[0].propertyType==='studio' && P[0].ownershipStatus==='owned' && P[0].interiorId===d.b.id && P[0].location, 'fiche Property du studio');
// hors de chez soi : refus
ok(!Furni.buy(G,'couch').ok, 'acheter un meuble dehors : refusé');
// entrer chez soi
G.exitCar && G.mode==='car' && G.exitCar(); Streamer.update(d.x,d.z,0,true); Foot.pos.set(d.x,0,d.z); G.enterBuilding(d); for(let i=0;i<5;i++) G.tick(1/30);
ok(Furni.canFurnish(G), 'chez soi : on peut aménager');
s.money=2000; const nc=G.interior.colliders.length;
let r=Furni.buy(G,'couch'); ok(r.ok && s.money===1350 && Furni.list(G.interior.b).length===1 && G.interior._furni.length===1, 'canapé acheté et posé');
ok(G.interior.colliders.length===nc+1, 'le canapé est un obstacle');
const x0=r.e.x; Furni.move(G,0.25,0,Math.PI/4); ok(Math.abs(r.e.x-x0-0.25)<0.01 && Math.min(Math.abs(r.e.rot%(Math.PI/4)), Math.PI/4-Math.abs(r.e.rot%(Math.PI/4)))<1e-3, 'déplacé et tourné');
ok(Furni.buy(G,'rug').ok && G.interior.colliders.length===nc+1, 'tapis : posé, ne bloque pas le passage');
s.money=10; ok(!Furni.buy(G,'bed').ok && Furni.list(G.interior.b).length===2, 'pas assez d\\'argent : refusé');
Furni.sel=0; const m0=s.money; ok(Furni.remove(G) && s.money===m0+325 && Furni.list(G.interior.b).length===1, 'canapé repris, remboursé à moitié');
// style
s.money=1000; const before=Furni.styleOfSeed(Furni.seedFor(G.interior.b)||G.interior.b.acc.seed), target=['moderne','scandinave','industriel','classique'].find(k=>k!==before);
r=Furni.setStyle(G,target); ok(r.ok && s.money===500 && G.mode==='interior' && G.interior.style && G.interior.style.key===target && G.interior._furni.length===1, 'décoration changée ('+before+' → '+target+'), meubles remis en place');
Career.save(); const sv=JSON.parse(store['asphalte.career.'+s.id]); ok(sv.furniture[d.b.id].length===1 && sv.homeSeeds[d.b.id], 'meubles et style sauvegardés');
// on ressort, on revient : tout est là
G.exitBuilding(); Streamer.update(d.x,d.z,0,true); G.enterBuilding(d); ok(G.interior._furni.length===1 && G.interior.style.key===target, 'en revenant : meubles et style retrouvés');
console.log(fails+' échec(s)');
`);
