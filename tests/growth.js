// v64 : défis du jour, série, événements de la semaine, records et classements (Supabase simulé), circuit Vyraze,
// intro (poursuite), invitations, migration des sauvegardes
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.__cloudCfg = { url: 'https://test.supabase.co', anonKey: 'anon' };
const srv = global.__srv = { scores: {}, prof: { u1: 'Martin69', u2: 'Ines', u3: 'Zed' }, fr: [['u1', 'u2']] };
global.fetch = async (url, o) => {
  const u = new URL(url), body = o.body ? JSON.parse(o.body) : null, auth = (o.headers.Authorization || '').replace('Bearer ', '');
  const res = (st, d) => ({ ok: st < 300, status: st, text: async () => d === undefined ? '' : JSON.stringify(d) });
  const me = (/^tok-(.+)$/.exec(auth) || [])[1] || null, P = u.pathname;
  const rank = (b, ids) => { const rows = Object.entries(srv.scores).filter(([k]) => k.endsWith(':' + b)).map(([k, v]) => ({ id: k.split(':')[0], v })).filter(r => !ids || ids.includes(r.id)); rows.sort((a, c) => b === 'circuit' ? a.v - c.v : c.v - a.v); return rows.map((r, i) => ({ rank: i + 1, pseudo: srv.prof[r.id], value: r.v, is_me: r.id === me })); };
  if (P === '/rest/v1/rpc/submit_score') { if (!me) return res(401, {}); const k = me + ':' + body.b, cur = srv.scores[k]; if (body.b === 'circuit' && body.v < 20) return res(400, { message: 'valeur invalide' }); if (cur === undefined || (body.b === 'circuit' ? body.v < cur : body.v > cur)) srv.scores[k] = body.v; return res(200, srv.scores[k]); }
  if (P === '/rest/v1/rpc/top_scores') return res(200, rank(body.b));
  if (P === '/rest/v1/rpc/friend_scores') { if (!me) return res(401, {}); const ids = [me, ...srv.fr.filter(f => f.includes(me)).map(f => f[0] === me ? f[1] : f[0])]; return res(200, rank(body.b, ids)); }
  return res(404, {});
};
require('./harness')(`
const store=__store, srv=__srv;
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for(let i=0;i<10;i++) G.tick(1/30);
(async()=>{
  // ---- migration ----
  const old={ id:'old1', name:'Ancienne', money:9000, xp:4000, cars:[], props:{}, medals:{}, stats:{done:12,failed:1,earned:1,days:3}, schema:{version:4,migrationHistory:[]} };
  SaveSchema.migrate(old); ok(old.schema.version===SaveSchema.latest() && old.growth && old.growth.introDone===true, 'ancienne carrière : bloc growth ajouté, pas d\\'intro');
  const neu={ id:'n1', money:1500, xp:0, cars:[], props:{}, medals:{}, stats:{done:0,failed:0,earned:0,days:0}, schema:{version:4,migrationHistory:[]} };
  SaveSchema.migrate(neu); ok(neu.growth.introDone===false, 'carrière toute neuve : l\\'intro sera jouée');
  const again=JSON.stringify(old); SaveSchema.migrate(old); ok(JSON.stringify(old)===again, 'migration idempotente');
  // ---- défis du jour ----
  Daily.forcedDay='2026-11-17'; const g=Growth.st(); g.daily={day:'',list:[],streak:0,last:-1,best:0,full:false,km:0,seen:[]};
  const D=Daily.roll(); ok(D.list.length===3 && new Set(D.list.map(c=>c.id)).size===3, '3 défis différents ('+D.list.map(c=>c.id+':'+c.n).join(', ')+')');
  ok(JSON.stringify(Daily.pick('2026-11-17',0))===JSON.stringify(Daily.pick('2026-11-17',0)) && JSON.stringify(Daily.pick('2026-11-17',0))!==JSON.stringify(Daily.pick('2026-11-18',0)), 'mêmes défis pour tous le même jour, autres le lendemain');
  // on force des défis connus
  D.list=[{id:'km',n:3,p:0,done:false},{id:'evade',n:1,p:0,done:false},{id:'earn',n:1500,p:0,done:false}];
  const m0=Career.s.money;
  Wanted.raise(2); Wanted.clear('Tu as semé la police');
  ok(D.list[1].done && D.streak===1 && Career.s.money>m0, 'police semée : défi réussi, série = 1, récompense');
  ok(D.list[2].p===0 && !D.list[2].done, 'la récompense du défi ne compte pas pour le défi « gagner »');
  Career.earn(2000,0,'Livraison — Or'); ok(D.list[2].done, 'gagner de l\\'argent : défi réussi');
  G.mode='car'; G.player.speed=30; for(let i=0;i<110;i++) Daily.update(1, G); G.player.speed=0;
  ok(D.list[0].done && D.full, 'rouler 3 km : défi réussi, les 3 défis du jour faits (bonus)');
  // lendemain : série 2 ; trou d'un jour : série perdue
  Daily.forcedDay='2026-11-18'; const D2=Daily.roll(); ok(D2.streak===1 && !D2.full && D2.list.every(c=>!c.done), 'nouveau jour : nouveaux défis, série gardée');
  D2.list[0].n=1; Daily.prog(D2.list[0].id, 99999, 'max'); ok(D2.streak===2 && D2.best===2, 'deux jours d\\'affilée : série 2');
  Daily.forcedDay='2026-11-21'; Daily.roll(); ok(Growth.st().daily.streak===0 && Growth.st().daily.best===2, 'jours manqués : la série repart de zéro (record gardé)');
  // ---- événements de la semaine ----
  ok(WEEK_EVENTS.length===4 && Events.cur() && Events.daysLeft()>=1 && Events.daysLeft()<=7, 'événement de la semaine : '+Events.cur().name);
  const seen=new Set(); for(let w=0;w<4;w++) seen.add(Events.cur(new Date(Date.UTC(2026,10,16+7*w,12))).id); ok(seen.size===4, 'les 4 événements tournent chaque semaine');
  Events.forced='xp'; let xp0=Career.s.xp; Career.earn(0,100,'test'); ok(Career.s.xp-xp0===200, 'double XP');
  Events.forced='orage'; G.weather.state='pluie'; let mm=Career.s.money; Career.earn(1000,0,'Livraison — Or'); ok(Career.s.money-mm===1500, 'orage : gains ×1,5 sous la pluie');
  G.weather.state='clair'; mm=Career.s.money; Career.earn(1000,0,'Livraison — Or'); ok(Career.s.money-mm===1000, 'orage : pas de bonus sans pluie');
  Events.forced='nuit'; G.tod=22; mm=Career.s.money; Career.earn(1000,0,'Course de rue — Or'); const night=Career.s.money-mm; G.tod=12; mm=Career.s.money; Career.earn(1000,0,'Course de rue — Or'); ok(night===2000 && Career.s.money-mm===1000, 'course de nuit : ×2 la nuit seulement');
  Events.forced='prime'; Events.apply(); ok(POLICE_UNITS[2]===Events._base[2]+1, 'chasse à la prime : police renforcée');
  mm=Career.s.money; Wanted.raise(3); Wanted.clear('Tu as semé la police'); ok(Career.s.money-mm>=1800, 'chasse à la prime : prime de 600 € par étoile');
  Events.forced='xp'; Events.apply(); ok(POLICE_UNITS[2]===Events._base[2], 'hors chasse à la prime : effectifs normaux');
  Events.forced=null;
  // ---- records ----
  const R=Growth.st().rec; R.circuit=0;
  ok(Records.set('circuit',95.34) && R.circuit===95.3, 'premier temps du circuit');
  ok(!Records.set('circuit',99) && Records.set('circuit',90.01) && R.circuit===90, 'circuit : seul un temps plus court bat le record');
  ok(Records.set('poursuite',75) && !Records.set('poursuite',60), 'poursuite : la plus longue');
  Wanted.raise(1); Records.chaseT=0; for(let i=0;i<130;i++) Records.update(1,G); Wanted.clear(); Records.update(0.1,G); ok(R.poursuite>=129, 'poursuite mesurée en jeu ('+R.poursuite+' s)');
  Career.s.money=250000; Records.fT=0; Records.update(0.1,G); ok(R.fortune===250000, 'fortune enregistrée');
  // envoi au classement après connexion
  MailSave.sess={ access:'tok-u1', refresh:'r', exp:Date.now()+3600e3, uid:'u1', email:'m@x.fr' }; MailSave.state='on';
  Records.syncAll(); await new Promise(r=>setTimeout(r,30));
  ok(srv.scores['u1:circuit']===90 && srv.scores['u1:fortune']===250000 && srv.scores['u1:serie']===2, 'records envoyés au classement à la connexion');
  srv.scores['u2:circuit']=85.5; srv.scores['u3:circuit']=70.2;
  let rows=await Records.fetch('circuit','all'); ok(rows.length===3 && rows[0].pseudo==='Zed' && rows[2].is_me, 'classement mondial du circuit (plus petit temps en tête)');
  rows=await Records.fetch('circuit','friends'); ok(rows.length===2 && rows.every(r=>r.pseudo!=='Zed'), 'classement entre amis');
  MailSave.state='off'; MailSave.sess=null; let err=null; Records.cache={}; try{ await Records.fetch('circuit','friends'); }catch(e){ err=e; } ok(err && err.code==='nosession', 'amis : compte demandé');
  rows=await Records.fetch('circuit','all'); ok(rows.length===3, 'classement mondial visible sans compte');
  // ---- circuit Vyraze ----
  const T=Missions.findTrial(); ok(T && T.type==='trial', 'circuit Vyraze placé près du centre ('+(T&&Math.round(T.x)+','+Math.round(T.z))+')');
  const tr=Missions.trialRoute(); ok(tr && tr.cps.length>=4 && tr.len>1000, 'tracé du circuit : '+(tr&&tr.cps.length)+' points, '+(tr&&Math.round(tr.len))+' m');
  const sig=JSON.stringify(tr.cps); Missions._trialRoute=null; ok(JSON.stringify(Missions.trialRoute().cps)===sig, 'même tracé à chaque fois (pour tous)');
  let found=false; Missions.forSites(T.x-50,T.z-50,T.x+50,T.z+50,s=>{ if(s===T) found=true; }); ok(found, 'le circuit apparaît sur la carte et comme point de mission');
  G.mode='car'; G.player.setPose(T.x,T.z,T.yaw); Missions.start(G,T); const m=Missions.active;
  ok(m && m.type==='trial' && m.stage==='count', 'départ du contre-la-montre (compte à rebours)');
  for(let i=0;i<5;i++) Missions.update(1,G); ok(m.stage==='run', 'c\\'est parti');
  Growth.st().rec.circuit=0; Daily.forcedDay='2026-12-01'; const D3=Daily.roll(); D3.list[0]={id:'trial',n:1,p:0,done:false};
  for(const c of m.cps){ m.t+=12; G.player.setPose(c.x,c.z,0); Missions.update(0.05,G); }
  ok(!Missions.active && Growth.st().rec.circuit>0 && D3.list[0].done, 'circuit fini : temps enregistré ('+fmtLap(Growth.st().rec.circuit)+'), défi réussi');
  // ---- intro ----
  Online.on=false; Online.pendingCode=''; Growth.st().introDone=false; Wanted.clear(); const nU=Police.units.length;
  G.player.setPose(T.x,T.z,T.yaw); G.mode='foot'; ok(Intro.start(G) && G.mode==='car' && Wanted.stars===2, 'intro : au volant, 2 étoiles');
  ok(Police.units.length>nU, 'intro : voitures de police derrière toi ('+(Police.units.length-nU)+')');
  const mi=Career.s.money; Wanted.clear('Tu as semé la police'); Intro.update(4,G); ok(Intro.stage==='goal' && Career.s.money>mi && Growth.st().introDone, 'police semée : récompense et premier objectif'+(Intro.goal?' ('+Intro.goal.name+')':''));
  Intro.update(300,G); ok(!Intro.on, 'fin de l\\'intro');
  ok(!Intro.start(G), 'l\\'intro ne se rejoue pas');
  // ---- invitations ----
  location={ protocol:'https:', origin:'https://asphalte69.netlify.app', pathname:'/', hash:'', search:'' };
  Online.p2p=true; Online.code='ABC234'; ok(Online.link()==='https://asphalte69.netlify.app/#rejoindre=ABC234', 'lien d\\'invitation du site : '+Online.link());
  Online.host=true; let mh=Career.s.money; for(let i=0;i<5;i++) Invite.onNewPeer({ name:'Ami'+i, pres:{inv:1} }); ok(Career.s.money-mh===1500, 'hôte : +500 € par invité, 3 par jour au maximum');
  mh=Career.s.money; Invite.onNewPeer({ name:'X', pres:{} }); ok(Career.s.money===mh, 'pas de bonus sans lien d\\'invitation');
  Online.host=false; Online.on=true; Online.placed=true; Online.remotes.set('p',{}); Invite.viaLink=true; mh=Career.s.money; Invite.update(0.1,G); Invite.welcomed=false; Invite.update(0.1,G);
  ok(Career.s.money-mh===1000, 'invité : bonus de bienvenue une seule fois');
  Online.on=false; Online.remotes.clear();
  // ---- sauvegarde ----
  Career.save(); const back=JSON.parse(store['asphalte.career.'+Career.s.id]); ok(back.growth && back.growth.rec.circuit>0 && back.growth.daily, 'défis et records enregistrés dans la carrière');
  console.log(fails+' échec(s)');
})().catch(e=>{ console.log('FAIL exception '+(e&&e.stack||e)); });
`);
