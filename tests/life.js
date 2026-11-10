// v53 : migrations de sauvegarde, profil du personnage, nourriture (achat, sac, effets, faim, bonus)
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, get length() { return Object.keys(store).length; }, key: i => Object.keys(store)[i] };
// une ancienne carrière (v47, sans « schema ») avec une progression, une maison, des voitures, des armes
const OLD = { v: 1, id: 'cold1', name: 'Ma carrière', money: 54321, xp: 9000, updated: 1790000000000, play: 5000, cars: [{ id: 'saetta', type: 'super', color: 2, up: { engine: 1 } }, { id: 'sport_x', type: 'sport', color: 0x1d5fd6, up: {} }], props: { b123: true }, outfit: { top: 0xc8231e, bottom: 0x1b1c20, shoes: 0xf0f0ee, hat: 'cap', hatCol: 0x111111, glasses: true }, guns: { pistol: 40, smg: 120 }, gunOwn: { pistol: true, smg: true }, medals: { m1: 'or' }, stats: { done: 12, failed: 2, earned: 99999, days: 4 }, pistol0: true, world: { mode: 'foot', foot: { x: 10, z: 20, yaw: 0 }, car: { type: 'super', x: 12, z: 20, yaw: 0, health: 80 } } };
store['asphalte.careers'] = JSON.stringify([{ id: 'cold1', name: 'Ma carrière', updated: OLD.updated, level: 5, money: OLD.money }]);
store['asphalte.career.cold1'] = JSON.stringify(OLD); store['asphalte.active'] = 'cold1';
require('./harness')(`
const store=__store;
Math.random=(function(){let s=9;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for(let i=0;i<10;i++) G.tick(1/30);
// 1) ancien joueur : migration
const s=Career.s;
ok(s.id==='cold1' && s.schema && s.schema.version===SaveSchema.latest() && s.schema.migrationHistory.length===SaveSchema.latest()-1, 'ancienne carrière migrée vers le format '+SaveSchema.latest());
ok(s.money===54321 && s.xp===9000 && s.cars.length===2 && s.cars[0].up.engine===1 && s.props.b123 && s.guns.smg===120 && s.medals.m1==='or' && s.stats.done===12 && s.outfit.top===0xc8231e, 'argent, voitures, améliorations, maison, armes, médailles, stats, tenue : conservés');
ok(s.profile && s.profile.legacy && !Profile.needsCreation(), 'ancien joueur : pas d\\'écran de création imposé');
ok(store['asphalte.backup.cold1.v1'] && JSON.parse(store['asphalte.backup.cold1.v1']).money===54321, 'copie de sécurité gardée avant migration');
const v1=JSON.stringify(s); SaveSchema.migrate(s); ok(JSON.stringify(s)===v1, 'migration idempotente (relancée : rien ne change)');
Career.save(); const back=JSON.parse(store['asphalte.career.cold1']); ok(back.schema.version===SaveSchema.latest() && back.money===54321, 'enregistrée au nouveau format');
// rollback : une migration qui échoue laisse la carrière intacte
const L0=SaveSchema.latest(); SaveSchema.migrations.push({ v: 99, name: 'test', up(x){ x.money=0; throw new Error('boum'); } });
const t={ id:'ctest', money:777, cars:[], schema:{version:L0, migrationHistory:[]} }; SaveSchema.migrate(t);
ok(t.money===777 && t.schema.version===L0 && t.schemaError, 'échec de migration : retour à la sauvegarde d\\'avant');
SaveSchema.migrations.pop();
// 2) nouveau joueur : profil à créer
const n=SaveSys.create('Test'); ok(Profile.needsCreation() && n.schema && n.schema.version===SaveSchema.latest(), 'nouvelle carrière : création du personnage demandée');
CharCreate.save({ firstName:'Lina', lastName:'Moreau', gender:'f', appearance:{ skin:SKIN[4], hair:HAIR[0], height:1.68, build:1, beard:false }, hairstyle:'long', outfit:{ top:0x7d2bb8, bottom:0x1b1c20, shoes:0xf0f0ee, hat:'', hatCol:0x111111, glasses:false }, nickname:'LinaM' });
ok(!Profile.needsCreation() && Career.s.profile.firstName==='Lina' && Foot.app.female && Foot.app.hairStyle==='long' && Foot.app.top===0x7d2bb8, 'profil créé et appliqué au personnage');
ok(Profile.nickname()==='LinaM' && Career.s.name==='Test', 'pseudo en ligne séparé de l\\'identité ; nom de carrière choisi gardé');
ok(Career.s.money===1500 && Career.s.hunger===100, 'nouveau joueur : argent de départ, rassasié');
// 3) nourriture
Career.s.money=100; Weapons.hp=50;
const shop={ id:'shop_1', name:'Café test', inventory:SHOP_TYPES.cafe.items.slice(), openingHours:[6,21], shopType:'cafe' };
ok(!Economy.purchase(shop,'espresso',1,3).ok, 'café fermé à 3 h : achat refusé');
ok(!Economy.purchase(shop,'burger',1,12).ok, 'produit absent du café : refusé');
let r=Economy.purchase(shop,'sandwich',2,12); ok(r.ok && Math.abs(Career.s.money-89)<0.01 && Career.s.food.sandwich===2 && Career.s.purchases.length===1 && r.tx.totalPrice===11, 'achat de 2 sandwichs : 11 € débités, sac et transaction enregistrés');
Career.s.money=3; ok(!Economy.purchase(shop,'sandwich',1,12).ok && Career.s.food.sandwich===2, 'solde insuffisant : refusé, rien ajouté');
Career.s.hunger=30; ok(Life.consume('sandwich') && Weapons.hp===62 && Math.round(Career.s.hunger)===65 && Career.s.food.sandwich===1, 'manger : +12 vie, +35 satiété');
Life.eatT=0; Career.s.money=50; Economy.purchase({id:'s2',name:'Sup',inventory:SHOP_TYPES.shop.items.slice(),openingHours:[0,24],shopType:'shop'},'energy',1,3);
ok(Life.consume('energy') && Life.buffOn('energie') && Life.speedMul()>1, 'boisson énergisante : bonus de vitesse actif (supérette ouverte la nuit)');
Career.s.play=(Career.s.play||0)+200; ok(!Life.buffOn('energie'), 'le bonus s\\'arrête après 2 min');
Career.s.hunger=50; for(let i=0;i<60*30;i++) G.tick(1/30); ok(Career.s.hunger<50 && Career.s.hunger>47, 'la faim monte avec le temps ('+Career.s.hunger.toFixed(1)+' %)');
Career.save(); const sv=JSON.parse(store['asphalte.career.'+Career.s.id]); ok(sv.food.sandwich===1 && sv.purchases.length>=2 && sv.profile.firstName==='Lina', 'sac, achats et profil sauvegardés');
// 4) l'ancienne carrière est toujours là, intacte
ok(SaveSys.select('cold1') && Career.s.money===54321 && Career.s.cars.length===2, 'retour à l\\'ancienne carrière : tout est là');
console.log(fails+' échec(s)');
`);
