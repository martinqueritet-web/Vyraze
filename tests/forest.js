require('./harness')(`
let best=null,bs=-1; for(let L of [4800,5760,6720,-4800,-5760]) for(let z=4200;z<12000;z+=60){ const x=L-2.2; if(!World.roadAt(x,z)) continue; let sc=0; for(let a=-120;a<=120;a+=20) for(let b=-120;b<=120;b+=20){ const F=fbm((x+a)/600,(z+b)/600,3,51); sc+=F>0.1?1:0; } if(sc>bs){bs=sc;best=[x,z];} }
console.log(JSON.stringify(best),bs);
`);
