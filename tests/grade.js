require('./harness')(`
let mx=0, at=0; for(const L of [4800,5760,-4800,7680]) for(let z=4000;z<20000;z+=4){ const a=World.roadHeight(L,z), b=World.roadHeight(L,z+4); const g=Math.abs(b-a)/4; if(g>mx){mx=g;at=z;} }
console.log('pente max des routes de campagne', (mx*100).toFixed(1)+' %');
`);
