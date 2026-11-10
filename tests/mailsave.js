// v52 : sauvegarde par e-mail (serveur Supabase simulé) : code, envoi, appareil vidé, e-mail + code → tout revient
const store = global.__store = {};
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.__cloudCfg = { url: 'https://test.supabase.co', anonKey: 'anon' };
// serveur simulé
const srv = global.__srv = { users: {}, codes: {}, rows: {}, calls: [] };
global.fetch = async (url, o) => {
  const u = new URL(url), body = o.body ? JSON.parse(o.body) : null, auth = (o.headers.Authorization || '').replace('Bearer ', '');
  srv.calls.push(o.method + ' ' + u.pathname);
  const res = (st, d) => ({ ok: st < 300, status: st, text: async () => d === undefined ? '' : JSON.stringify(d) });
  const uidOf = (t) => { const m = /^tok-(.+)$/.exec(t); return m ? m[1] : null; };
  if (u.pathname === '/auth/v1/otp') { const e = body.email; srv.users[e] = srv.users[e] || ('uid' + Object.keys(srv.users).length); srv.codes[e] = '482913'; return res(200, {}); }
  if (u.pathname === '/auth/v1/verify') { if (srv.codes[body.email] !== body.token) return res(403, { msg: 'Token has expired or is invalid' }); const id = srv.users[body.email]; return res(200, { access_token: 'tok-' + id, refresh_token: 'ref-' + id, expires_in: 3600, user: { id, email: body.email } }); }
  if (u.pathname === '/rest/v1/saves' && o.method === 'GET') { const id = uidOf(auth); const want = u.searchParams.get('user_id').replace('eq.', ''); if (id !== want) return res(200, []); return res(200, srv.rows[id] ? [srv.rows[id]] : []); }
  if (u.pathname === '/rest/v1/saves' && o.method === 'POST') { const id = uidOf(auth); if (!id || body.user_id !== id) return res(403, { message: 'row-level security' }); srv.rows[id] = { data: body.data, updated_at: body.updated_at }; return res(201); }
  return res(404, {});
};
require('./harness')(`
const store=__store, srv=__srv;
Math.random=(function(){let s=3;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
for(let i=0;i<10;i++) G.tick(1/30);
(async()=>{
  ok(MailSave.ready(), 'serveur configuré');
  ok(!(await MailSave.sendCode('pas-une-adresse')), 'adresse invalide refusée');
  ok(await MailSave.sendCode('Martin@Exemple.fr') && MailSave.step==='code', 'code envoyé');
  ok(!(await MailSave.verify('111111')) && /faux/.test(MailSave.err), 'mauvais code refusé');
  Career.s.money=77777; Career.s.name='Martin'; Career.save();
  ok(await MailSave.verify('482913') && MailSave.state==='on', 'connecté avec le bon code');
  const uid=srv.users['martin@exemple.fr']; ok(srv.rows[uid] && srv.rows[uid].data.careers.some(c=>c.money===77777), 'sauvegarde envoyée sur le serveur');
  // on joue encore, envoi automatique
  Career.s.money=88888; Career.save(); ok(MailSave.dirty, 'changement repéré'); MailSave.t=0; MailSave.update(0.1); await new Promise(r=>setTimeout(r,50));
  ok(srv.rows[uid].data.careers.some(c=>c.money===88888), 'envoi automatique');
  // appareil vidé (nouvelle version du fichier, Safari effacé)
  for(const k of Object.keys(store)) delete store[k]; SaveSys.index=[]; SaveSys.activeId=null; MailSave.sess=null; MailSave.state='off'; Career.init();
  ok(Career.s.money===1500, 'appareil vidé : partie de zéro');
  await MailSave.sendCode('martin@exemple.fr'); ok(await MailSave.verify('482913'), 'reconnexion avec e-mail + code');
  ok(Career.s.money===88888 && Career.s.name==='Martin', 'tout est revenu ('+fmtEur(Career.s.money)+')');
  // un autre joueur ne voit pas ma sauvegarde
  MailSave.sess=null; MailSave.state='off'; await MailSave.sendCode('autre@exemple.fr'); await MailSave.verify('482913');
  const other=srv.users['autre@exemple.fr']; ok(other!==uid && srv.rows[uid].data.careers.some(c=>c.money===88888), 'un autre compte n\\'écrase pas ma sauvegarde');
  // reste connecté d'une ouverture à l'autre
  const keep=JSON.parse(store['asphalte.mailsave']); ok(keep && keep.refresh, 'connexion gardée sur l\\'appareil');
  console.log(fails+' échec(s)');
})();
`);
