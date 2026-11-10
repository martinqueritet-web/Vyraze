// Personnages réalistes : pieds au sol, taille conforme, pas de valeur invalide, variété des morphologies, coût de pose
require('./harness')(`
Game.init(); const cr=new CrowdRenderer(64,false); const R=[]; const ok=(c,m)=>R.push((c?'PASS ':'FAIL ')+m);
ok(cr.isHumanCrowd, 'rendu humain (MakeHuman, skinning GPU) actif');
let worstFoot=0, worstH=0, nan=0; const shapes=new Set(); const modes=['idle','walk','walk','chat','text','sit'];
for(let i=0;i<40;i++){ const app=makeAppearance(9000+i*131); const s=cr.alloc(app); const rig=cr.people[s];
  shapes.add(app.rb>=0 ? 'rb'+app.rb : [rig.g>0.5?'H':'F', Math.round(rig.w*2), Math.round(rig.mu*2), rig.old>0.3?'âgé':''].join(''));   // v41 : chaque avatar numérisé est une morphologie
  const mode=modes[i%modes.length];
  poseHuman(cr,s,app,{x:10,y:0,z:5,yaw:i,fall:0,mode,phase:i*0.7,speed:mode==='walk'?1.4:0,t:i,headYaw:0,gesture:0});
  const V=RBLib.cpuSkin(cr,s,3); /* v41 : avatars numérisés compris */ let mn=1e9,mx=-1e9; for(let k=0;k<V.length;k+=4){ if(!isFinite(V[k])||!isFinite(V[k+1])) nan++; mn=Math.min(mn,V[k+1]); mx=Math.max(mx,V[k+1]); }
  if(mode!=='sit') worstFoot=Math.max(worstFoot,Math.abs(mn));
  if(mode==='idle') worstH=Math.max(worstH,Math.abs(mx-app.height)/app.height);
}
ok(nan===0,'aucune position invalide');
ok(worstFoot<0.03,'pieds au sol (écart max '+(worstFoot*100).toFixed(1)+' cm)');
ok(worstH<0.04,'taille conforme à la fiche (écart max '+(worstH*100).toFixed(1)+' %)');
ok(shapes.size>=10,'morphologies distinctes sur 40 personnes : '+shapes.size);
const t0=performance.now(); for(let f=0;f<60;f++) for(let s=0;s<40;s++) poseHuman(cr,s,cr.people[s]?makeAppearance(9000+s*131):null,{x:0,y:0,z:0,yaw:0,fall:0,mode:'walk',phase:f*0.2,speed:1.4,t:f/60});
const per=(performance.now()-t0)/(60*40);
ok(per<0.2,'pose d\\'une personne : '+(per*1000).toFixed(0)+' µs');
console.log('triangles par niveau de détail : '+HUMAN_DATA.lodTris.join(' / ')+' ; os : '+HUMAN_DATA.bones.length);
console.log(R.join('\\n'));
`);
