// Sauvegarde : heure du jeu et météo reprises au lancement suivant (stockage simulé)
global.__store = {}; const store = global.__store; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
require('./harness')(`
Game.init(); const G=Game; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
G.started=true; G.tod=14.25; G.weather.state='nuageux'; G.applyWeather(); Career.s.money=4321;
for(let i=0;i<30*5;i++) G.tick(1/30);   // sauvegarde automatique (toutes les 4 s)
const saved=JSON.parse(localStorage.getItem('asphalte.career.'+Career.s.id)); ok(saved && Math.abs(saved.tod-G.tod)<0.05, 'heure enregistrée : '+(saved&&fmtTime(saved.tod))+' (jeu : '+fmtTime(G.tod)+')');
const t0=G.tod;
// « relance » : le jeu repart sur une autre heure, puis relit la sauvegarde
G.tod=9.2; G.weather.state='clair'; G.applyWeather(); Career.init(); Career.restoreWorld(G);
ok(Math.abs(G.tod-t0)<0.05, 'au lancement suivant, il est de nouveau '+fmtTime(G.tod));
ok(G.weather.state==='nuageux' && Math.abs(G.weather.cloud-G.weather.tCloud)<1e-6, 'la météo est reprise aussi : '+G.weather.state);
ok(Career.s.money===4321, 'la progression est intacte');
// sans sauvegarde (première partie) : heure de départ par défaut
for (const k in __store) delete __store[k]; G.tod=9.2; Career.init(); Career.restoreWorld(G); ok(Math.abs(G.tod-9.2)<1e-6, 'première partie : départ à '+fmtTime(G.tod));
console.log(fails+' échec(s)');
`);
