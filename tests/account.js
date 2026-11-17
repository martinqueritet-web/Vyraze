// v63 : comptes (Supabase simulé) : création, confirmation, connexion par mot de passe, mot de passe oublié,
// pseudo unique, réglages gardés, appareil vidé → tout revient, amis (demande, accepter, partie en ligne visible)
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.__cloudCfg = { url: 'https://test.supabase.co', anonKey: 'anon' };
const srv = global.__srv = { users: {}, pwd: {}, confirmed: {}, codes: {}, rows: {}, prof: {}, fr: [], confirmOn: true };
global.fetch = async (url, o) => {
  const u = new URL(url), body = o.body ? JSON.parse(o.body) : null, auth = (o.headers.Authorization || '').replace('Bearer ', '');
  const res = (st, d) => ({ ok: st < 300, status: st, text: async () => d === undefined ? '' : JSON.stringify(d) });
  const me = (/^tok-(.+)$/.exec(auth) || [])[1] || null;
  const sess = (id, e) => ({ access_token: 'tok-' + id, refresh_token: 'ref-' + id, expires_in: 3600, user: { id, email: e } });
  const P = u.pathname;
  if (P === '/auth/v1/signup') { const e = body.email; if (srv.users[e]) return res(422, { msg: 'User already registered' }); const id = 'u' + Object.keys(srv.users).length; srv.users[e] = id; srv.pwd[id] = body.password; srv.meta = srv.meta || {}; srv.meta[id] = body.data; srv.confirmed[id] = !srv.confirmOn; return res(200, srv.confirmOn ? { id, email: e } : sess(id, e)); }
  if (P === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') { const id = srv.users[body.email]; if (!id || srv.pwd[id] !== body.password) return res(400, { error_description: 'Invalid login credentials' }); if (!srv.confirmed[id]) return res(400, { error_description: 'Email not confirmed' }); return res(200, Object.assign(sess(id, body.email), { user: { id, email: body.email, user_metadata: srv.meta[id] } })); }
  if (P === '/auth/v1/otp') { const e = body.email; srv.users[e] = srv.users[e] || ('u' + Object.keys(srv.users).length); srv.codes[e] = '482913'; return res(200, {}); }
  if (P === '/auth/v1/verify') { if (srv.codes[body.email] !== body.token) return res(403, { msg: 'invalid' }); const id = srv.users[body.email]; srv.confirmed[id] = true; return res(200, sess(id, body.email)); }
  if (P === '/auth/v1/user' && o.method === 'PUT') { if (!me) return res(401, {}); srv.pwd[me] = body.password; return res(200, { id: me }); }
  if (P === '/rest/v1/saves' && o.method === 'GET') { const want = u.searchParams.get('user_id').replace('eq.', ''); return res(200, me === want && srv.rows[me] ? [srv.rows[me]] : []); }
  if (P === '/rest/v1/saves' && o.method === 'POST') { if (!me || body.user_id !== me) return res(403, {}); srv.rows[me] = { data: body.data, updated_at: body.updated_at }; return res(201); }
  if (P === '/rest/v1/profiles' && o.method === 'GET') { const want = u.searchParams.get('user_id').replace('eq.', ''); return res(200, me === want && srv.prof[me] ? [{ pseudo: srv.prof[me].pseudo }] : []); }
  if (P === '/rest/v1/profiles' && o.method === 'POST') { if (!me || body.user_id !== me) return res(403, {}); if (Object.entries(srv.prof).some(([k, v]) => k !== me && v.pseudo.toLowerCase() === body.pseudo.toLowerCase())) return res(409, { message: 'duplicate key value violates unique constraint' }); srv.prof[me] = Object.assign(srv.prof[me] || {}, { pseudo: body.pseudo }); return res(201); }
  if (P === '/rest/v1/profiles' && o.method === 'PATCH') { const want = u.searchParams.get('user_id').replace('eq.', ''); if (me !== want) return res(403, {}); Object.assign(srv.prof[me], { online_code: body.online_code, online_at: body.online_at }); return res(204); }
  if (P === '/rest/v1/rpc/pseudo_taken') return res(200, Object.values(srv.prof).some(v => v.pseudo.toLowerCase() === body.p.toLowerCase()));
  if (P === '/rest/v1/rpc/friend_request') { const other = Object.keys(srv.prof).find(k => srv.prof[k].pseudo.toLowerCase() === body.p.toLowerCase()); if (!other || other === me) return res(200, 'notfound'); const back = srv.fr.find(f => f.u === other && f.f === me); if (back) { back.s = 'accepted'; return res(200, 'accepted'); } if (!srv.fr.some(f => f.u === me && f.f === other)) srv.fr.push({ u: me, f: other, s: 'pending' }); return res(200, 'sent'); }
  if (P === '/rest/v1/rpc/friend_answer') { if (body.accept) { const f = srv.fr.find(f => f.u === body.other && f.f === me); if (f) f.s = 'accepted'; } else srv.fr = srv.fr.filter(f => !((f.u === body.other && f.f === me) || (f.u === me && f.f === body.other))); return res(204); }
  if (P === '/rest/v1/rpc/my_friends') return res(200, srv.fr.filter(f => f.u === me || f.f === me).map(f => { const o = f.u === me ? f.f : f.u, p = srv.prof[o]; return { friend_id: o, pseudo: p.pseudo, status: f.s, incoming: f.f === me, online_code: f.s === 'accepted' && p.online_at ? p.online_code : null }; }));
  if (P === '/rest/v1/rpc/delete_my_account') { delete srv.rows[me]; delete srv.prof[me]; return res(204); }
  return res(404, {});
};
require('./harness')(`
const store=__store, srv=__srv;
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for(let i=0;i<10;i++) G.tick(1/30);
const reset=()=>{ for(const k of Object.keys(store)) delete store[k]; SaveSys.index=[]; SaveSys.activeId=null; MailSave.sess=null; MailSave.state='off'; MailSave.profile=null; MailSave.friends=[]; MailSave.mode='login'; MailSave.step='email'; MailSave.afterCode=null; MailSave.err=''; MailSave.msg=''; Career.init(); };
(async()=>{
  // ---- création ----
  ok(!(await MailSave.signup('martin@exemple.fr','court','court','Martin')) && /8 caract/.test(MailSave.err), 'mot de passe trop court refusé');
  ok(!(await MailSave.signup('martin@exemple.fr','motdepasse1','autre1234','Martin')) && /pareils/.test(MailSave.err), 'confirmation différente refusée');
  ok(!(await MailSave.signup('martin@exemple.fr','motdepasse1','motdepasse1','M!')) && /Pseudo/.test(MailSave.err), 'pseudo invalide refusé');
  ok(await MailSave.signup('martin@exemple.fr','motdepasse1','motdepasse1','Martin69') && MailSave.state==='off' && /confirmation/.test(MailSave.msg), 'compte créé : lien de confirmation à ouvrir');
  ok(!(await MailSave.login('martin@exemple.fr','motdepasse1')) && /confirmée/.test(MailSave.err), 'connexion refusée tant que l adresse n est pas confirmée');
  srv.confirmed[srv.users['martin@exemple.fr']]=true;
  ok(!(await MailSave.login('martin@exemple.fr','mauvais12')) && /faux/.test(MailSave.err), 'mauvais mot de passe refusé');
  Career.s.money=123456; Career.s.name='Martin'; Career.save(); Settings.c.quality='ultra'; Settings.c.volume=0.42;
  ok(await MailSave.login('Martin@Exemple.fr','motdepasse1') && MailSave.state==='on', 'connecté avec e-mail + mot de passe');
  const uid=srv.users['martin@exemple.fr'];
  ok(MailSave.profile && MailSave.profile.pseudo==='Martin69' && srv.prof[uid].pseudo==='Martin69', 'pseudo du compte enregistré');
  ok(Profile.nickname()==='Martin69', 'pseudo du compte affiché en ligne');
  ok(srv.rows[uid] && srv.rows[uid].data.careers.some(c=>c.money===123456), 'carrières gardées sur le compte');
  ok(srv.rows[uid].data.settings && srv.rows[uid].data.settings.volume===0.42, 'réglages gardés sur le compte');
  // ---- appareil vidé ----
  reset(); Settings.c.volume=1;
  ok(Career.s.money===1500, 'appareil vidé : partie de zéro');
  ok(await MailSave.login('martin@exemple.fr','motdepasse1'), 'reconnexion');
  ok(Career.s.money===123456 && Settings.c.volume===0.42 && MailSave.profile.pseudo==='Martin69', 'tout revient : partie, réglages, pseudo');
  // ---- pseudo unique ----
  MailSave.logout(); srv.confirmOn=false;
  ok(!(await MailSave.signup('ines@exemple.fr','secret123','secret123','martin69')) && /pris/.test(MailSave.err), 'pseudo déjà pris refusé (majuscules ignorées)');
  ok(await MailSave.signup('ines@exemple.fr','secret123','secret123','Ines') && MailSave.state==='on' && srv.prof[srv.users['ines@exemple.fr']].pseudo==='Ines', 'deuxième compte (sans confirmation) : connecté directement');
  // ---- amis ----
  ok(!(await MailSave.addFriend('Inconnu')) && /Aucun/.test(MailSave.ferr), 'pseudo inconnu');
  ok(await MailSave.addFriend('Martin69') && MailSave.friends[0].status==='out', 'Ines envoie une demande à Martin69');
  MailSave.logout(); await MailSave.login('martin@exemple.fr','motdepasse1'); await MailSave.refreshFriends();
  ok(MailSave.friends.length===1 && MailSave.friends[0].status==='in' && MailSave.friends[0].pseudo==='Ines', 'Martin69 voit la demande');
  ok(await MailSave.answerFriend(MailSave.friends[0].id, true) && MailSave.friends[0].status==='accepted', 'demande acceptée');
  // Martin héberge une partie : visible par Ines
  Online.on=true; Online.code='ABC234'; await MailSave.heartbeat(true); Online.on=false;
  MailSave.logout(); await MailSave.login('ines@exemple.fr','secret123'); await MailSave.refreshFriends();
  ok(MailSave.friends[0].status==='accepted' && MailSave.friends[0].code==='ABC234', 'Ines voit la partie de son ami (bouton Rejoindre)');
  // ---- mot de passe oublié ----
  MailSave.logout(); srv.confirmOn=true;
  ok(await MailSave.forgot('martin@exemple.fr') && MailSave.step==='code', 'mot de passe oublié : code envoyé');
  ok(await MailSave.verify('482913') && MailSave.state==='on' && MailSave.mode==='newpwd', 'connecté par le code : choix du nouveau mot de passe');
  ok(await MailSave.setPassword('nouveau123','nouveau123') && srv.pwd[uid]==='nouveau123', 'nouveau mot de passe enregistré');
  MailSave.logout(); ok(!(await MailSave.login('martin@exemple.fr','motdepasse1')) && await MailSave.login('martin@exemple.fr','nouveau123'), 'ancien mot de passe refusé, nouveau accepté');
  ok(!JSON.stringify(store).includes('nouveau123') && !JSON.stringify(store).includes('motdepasse1'), 'le mot de passe n est jamais gardé sur l appareil');
  console.log(fails+' échec(s)');
})();
`);
