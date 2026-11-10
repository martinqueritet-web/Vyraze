require('./harness')(`
let o=''; for(let z=13440;z<=13464;z+=1) o+=z+':'+World.terrainRaw(4800,z).toFixed(2)+' '; console.log(o);
console.log('vn', [13450,13451,13452,13453,13454,13455,13456,13457].map(z=>vnoise(4800/2300,z/2300,23).toFixed(4)).join(' '));
console.log('fbm1100', [13452,13453,13454,13455,13456].map(z=>fbm(4800/1100,z/1100,4,11).toFixed(4)).join(' '));
console.log('L', [13452,13453,13454,13455,13456].map(z=>vnoise(4800/1500+31.7,z/1500-12.3,41).toFixed(4)).join(' '));
`);
