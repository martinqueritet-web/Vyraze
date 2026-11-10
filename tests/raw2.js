require('./harness')(`
let o=''; for(let z=13408;z<=13432;z+=2) o+=z+': rh '+World.roadHeight(4800,z).toFixed(2)+' rf '+World.roadField(4800,z).toFixed(2)+' tf '+World.terrainFlat(4800,z).toFixed(2)+'\\n'; console.log(o);
`);
