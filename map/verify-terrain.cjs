'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),World=require('./world');
const manifest=require('./manifest.json'), context={WORLD_CHUNKS:[]}, cells=new Uint16Array(1e6), tally=Array(12).fill(0);
for(let i=0;i<10;i++){
 vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'data','part-'+i+'.js'),'utf8'),context);
 cells.set(World.decode(context.WORLD_CHUNKS[i],1e5),i*1e5);
}
const mainland=World.generateMainland();
let coast=2166136261;
for(let i=0;i<cells.length;i++){
 const value=mainland[i],t=value&15;
 tally[cells[i]&15]++;
 if(t>=3)assert.equal(cells[i],value,'existing mainland terrain');
 coast=Math.imul(coast^(t<3?value:t===3?4096:4097),16777619)>>>0;
}
assert.equal(coast.toString(16).padStart(8,'0'),'0919f210','original coastline and original sea data');
for(let i=0;i<tally.length;i++)assert.equal(manifest.biomes[World.names[i]],tally[i]);
let woodlandBlocks=0;
for(let row=0;row<World.H;row+=100)for(let col=0;col<World.W;col+=100){
 let land=0,woods=0;
 for(let y=row;y<row+100;y++)for(let x=col;x<col+100;x++){
  const b=cells[y*World.W+x]&15;if(b>=3)land++;if(b===5)woods++;
 }
 if(land>=1000&&woods>=300)woodlandBlocks++;
}
const seen=new Uint8Array(cells.length), mountain=v=>(v&15)===7||(v&15)===8;
let mountainChains=0;
for(let i=0;i<cells.length;i++){
 if(seen[i]||!mountain(cells[i]))continue;
 seen[i]=1;const q=[i];
 for(let j=0;j<q.length;j++)for(const [x,y] of World.neighbors(q[j]%World.W,Math.floor(q[j]/World.W))) {
  const k=y*World.W+x;
  if(!seen[k]&&mountain(cells[k])) {seen[k]=1;q.push(k)}
 }
 if(q.length>=1000)mountainChains++;
}
assert.ok(mountainChains>=5);
assert.ok(woodlandBlocks>=24);
console.log('Original mainland preserved; sea changed around new islands; '+mountainChains+' major mountain systems, forest in '+woodlandBlocks+' regional blocks.');
