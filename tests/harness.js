// Charge game.js dans Node avec un faux canvas 2D, expose le contexte global.
const fs=require('fs'), vm=require('vm'), path=require('path');
global.THREE=require(path.join(__dirname,'..','node_modules','three'));
const noop=()=>{};
const ctx=new Proxy({},{get:(t,k)=>{ if(k==='createImageData') return (w,h)=>({data:new Uint8ClampedArray(w*h*4)}); if(typeof k==='string'&&k.startsWith('create')) return ()=>({addColorStop:noop}); if(k==='measureText') return ()=>({width:10}); return noop; }, set:()=>true});
global.document={createElement:()=>({width:0,height:0,getContext:()=>ctx,style:{}})};
module.exports=function run(body){ vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..','game.js'),'utf8')+'\n;(function(){'+body+'\n})();'); };
