require('./harness')(`
Game.init(); const t=performance.now(); Streamer.update(4797,4400,0,true); FarTerrain.update(4797,4400,true); console.log('génération nature (forcée)', (performance.now()-t|0),'ms, secteurs',Streamer.chunks.size);
// temps moyen d'un secteur détaillé
let tt=performance.now(), n=0; for(let k=0;k<6;k++){ Streamer.build(30+k,30,0); n++; } console.log('secteur nature détaillé', ((performance.now()-tt)/n).toFixed(0),'ms');
tt=performance.now(); for(let k=0;k<6;k++) Streamer.build(k-3,2,0); console.log('secteur ville détaillé', ((performance.now()-tt)/6).toFixed(0),'ms');
let br=0; for(let z=4000; z<30000; z+=6){ if(World.terrainFlat(4800,z)<WATER && World.roadHeight(4800,z)>WATER) br++; } console.log('mètres de pont sur la ligne x=4800:', br*6);
`);
