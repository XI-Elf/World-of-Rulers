'use strict';
const fs=require('node:fs'),path=require('node:path'),World=require('./world');
const {tiles:a,rivers}=World.generateAll();
for(let i=0;i<10;i++){
 const chunk=World.encode(a.subarray(i*1e5,(i+1)*1e5));
 fs.writeFileSync(path.join(__dirname,'data','part-'+i+'.js'),'WORLD_CHUNKS['+i+']='+JSON.stringify(chunk)+';\n');
}
fs.writeFileSync(path.join(__dirname,'data','rivers.js'),'const WORLD_RIVERS = '+JSON.stringify(rivers)+';\n');
console.log('Re-encoded '+a.length+' tiles; review manifest statistics and run both verification scripts.');
