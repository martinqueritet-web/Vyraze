require('./harness')(`
initHumanGeo(); let tot=0; const T=g=>(g.index?g.index.count:g.attributes.position.count)/3;
for(const [n,g,,per] of PART_DEFS){ const t=T(HumanGeo[g])*per; tot+=t; console.log(n, t); } console.log('total par personne (toutes variantes)', tot);
`);
