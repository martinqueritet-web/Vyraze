import fs from 'fs';
const src = fs.readFileSync('convert.mjs','utf8').replace(/const L0 = lod[\s\S]*$/, `for (const p of parts) { let a=[1e9,1e9,1e9], b=[-1e9,-1e9,-1e9]; for (let i=0;i<p.P.length;i+=3) for (let j=0;j<3;j++){a[j]=Math.min(a[j],p.P[i+j]); b[j]=Math.max(b[j],p.P[i+j]);} if (Math.abs(a[0])>1.13||Math.abs(b[0])>1.13 || a[1] < -0.01) console.log(p.name.padEnd(30), p.mat, a.map(v=>v.toFixed(2)).join(','), b.map(v=>v.toFixed(2)).join(','), p.wheel); }`);
fs.writeFileSync('bb_run.mjs', src);
