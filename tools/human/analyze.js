const fs=require('fs');
const L=fs.readFileSync('/tmp/mh/mh/makehuman/data/3dobjs/base.obj','utf8').split('\n');
const V=[];let g='?';const G={};
for(const l of L){ if(l.startsWith('v ')){const p=l.split(' ');V.push([+p[1],+p[2],+p[3]]);} else if(l.startsWith('g ')) g=l.slice(2).trim(); else if(l.startsWith('f ')){ const f=l.slice(2).trim().split(/\s+/).map(t=>+t.split('/')[0]-1); (G[g]=G[g]||{f:0,vs:new Set()}).f++; f.forEach(i=>G[g].vs.add(i)); } }
for(const k in G){ if(k.startsWith('joint')) continue; const vs=[...G[k].vs]; let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9]; for(const i of vs) for(let a=0;a<3;a++){mn[a]=Math.min(mn[a],V[i][a]);mx[a]=Math.max(mx[a],V[i][a]);} console.log(k.padEnd(26),'faces',G[k].f,'verts',vs.length,'min',mn.map(v=>v.toFixed(2)).join(','),'max',mx.map(v=>v.toFixed(2)).join(',')); }
