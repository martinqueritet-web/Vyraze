// Police : interpellation réaliste (agents à pied, mains en l'air, commissariat), pas de choc frontal volontaire, manœuvres PIT
require('./harness')(`
Math.random=(function(){let s=21;return ()=>{s=(s*16807)%2147483647;return s/2147483647;}})();
Game.init(); const G=Game; let v=G.player; G.started=true; let fails=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
Streamer.update(v.pos.x,v.pos.z,0,true); for(let i=0;i<60;i++) G.tick(1/30);
// 1) arrêté au volant avec 2 étoiles : les agents viennent, la séquence se déroule, on ressort au commissariat
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=0; this.thr=0; this.brk=0; this.hb=true; this.mx=this.my=0; this.run=false; };
Career.s.money=10000; Wanted.raise(2); Wanted.lastSeen={x:v.pos.x,z:v.pos.z}; Wanted.lostT=-12; Wanted.heat=150;
let started=-1, deployed=0, t=0, handsUp=0, endPos=null;
for(let i=0;i<30*120 && !(started>=0 && !Arrest.on);i++){ G.tick(1/30); t+=1/30; Wanted.seenNow=true; Wanted.lostT=-5; deployed=Math.max(deployed,Officers.list.filter(o=>o.state==='arrest').length); if(Arrest.on&&started<0) started=t; if(Arrest.on) handsUp=Math.max(handsUp,Foot.hands||0); }
ok(deployed>=1, 'des agents descendent pour t\\'interpeller ('+deployed+')');
ok(started>0, 'interpellation par un agent à pied après '+started.toFixed(1)+' s (pas d\\'arrestation « à distance »)');
ok(handsUp>=1.9, 'mains en l\\'air puis dans le dos (pose '+handsUp.toFixed(1)+')');
let st=null; for(let i=-30;i<30&&!st;i++) for(let j=-30;j<30&&!st;j++) if(World.isStation(i,j)) { const p=World.blockPlan(i,j); if(p&&p.station&&Math.hypot(p.station.door.x-Foot.pos.x,p.station.door.z-Foot.pos.z)<12) st=p; }
ok(!Arrest.on && Wanted.stars===0 && G.mode==='foot' && st, 'ressorti à pied devant le commissariat, plus d\\'étoiles');
ok(Career.money<10000, 'amende payée : '+fmtEur(10000-Career.money));
// 2) poursuite : la police suit et pousse, mais ne vient pas de face
G.enterCar(true); v=G.player; v.setPose(START.x,START.z,0); Streamer.update(v.pos.x,v.pos.z,0,true);
let tz=v.pos.z; const ctl=()=>{ const f=fwdOf(v.yaw); const tx=START.x+2.3-2.3, tz2=v.pos.z+25; const dx=tx-v.pos.x, dz=tz2-v.pos.z; const ang=Math.atan2(dx*f.z-dz*f.x, dx*f.x+dz*f.z); return clamp(-ang*1.8+v.w*0.3,-1,1); };
Input.poll=function(dt){ for(const k in this.pending) this.edges[k]=true; this.pending={}; this.steer=ctl(); this.thr=v.speed<20?1:0; this.brk=0; this.hb=false; this.mx=this.my=0; };
Wanted.crime(260,true);
let front=0, rear=0, side=0, pits=0; const oh=G.onVehHit.bind(G);
G.onVehHit=(A,B2,imp)=>{ const o=A===v?B2:B2===v?A:null; if(o&&o.kind==='police'&&imp>1.5){ const fo=fwdOf(o.yaw), fp={x:Math.sin(v.yaw),z:Math.cos(v.yaw)}; const dot=fo.x*fp.x+fo.z*fp.z; if(dot<-0.5 && !(o.unit && o.unit.mode==='block')) front++; else if(dot>0.5) rear++; else side++; } oh(A,B2,imp); };
for(let i=0;i<30*45;i++){ G.tick(1/30); for(const u of Police.units) if(u.pitT>0.95) pits++; if(Arrest.on) break; }
ok(front===0, 'chocs frontaux de voitures de police en poursuite (hors barrages) : '+front+' (par l\\'arrière '+rear+', de côté '+side+')');
ok(pits>0||rear+side>0, 'tentatives de PIT : '+pits);
console.log(fails+' échec(s)');
`);
