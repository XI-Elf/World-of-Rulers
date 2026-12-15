'use strict';
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'),assert=require('node:assert/strict');
const World=require('./world'),Ground=require('./surface'), manifest=require('./textures/manifest.json');
const context={WORLD_CHUNKS:[]},tiles=new Uint16Array(1e6),streams=new Uint8Array(1e6);
for(let i=0;i<10;i++)vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data','part-'+i+'.js'),'utf8'),context);
context.WORLD_CHUNKS.forEach((s,i)=>tiles.set(World.decode(s,1e5),i*1e5));
const waters=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data','rivers.js'),'utf8')+'\nWORLD_RIVERS;');
waters.forEach(r=>r.cells.forEach(i=>{streams[i]=1}));
const model=Ground.create(World,tiles,streams),groundKinds=new Set(),forestKinds=new Set(),pairs=new Set();
const tally=new Map(),woodySamples=new Map(),contrastSamples=new Map();
for(let r=0;r<World.H;r+=3)for(let c=0;c<World.W;c+=3){
 const v=tiles[r*World.W+c],b=v&15,land=model.read(c,r);
 if(b<3){assert.equal(land,null);continue}
 assert.ok(land.variant>=0&&land.variant<=6);assert.ok(land.density>=0&&land.density<=1);
 groundKinds.add(land.surface);pairs.add(land.surface+land.variant);
 tally.set(land.surface,(tally.get(land.surface)||0)+1);
 if(b===5&&land.density>.27){forestKinds.add(land.surface);woodySamples.set(land.surface,[c,r])}
 if(land.density===0)contrastSamples.set(land.surface,[c,r]);
}
assert.equal(groundKinds.size,Ground.kinds.length);
assert.equal(pairs.size,Ground.kinds.length*7);
assert.ok(forestKinds.size>=4);
for (const x of forestKinds)assert.ok(contrastSamples.has(x),'same ground can also lack trees: '+x);
for(let r=120;r<123;r++){
 const first=Ground.variantAt(50,r,3);
 assert.equal(new Set(Array.from({length:7},(_,i)=>Ground.variantAt(50+i,r,3))).size,7);
 assert.equal(Ground.variantAt(57,r,3),first);
 for(const [c,y] of World.neighbors(50,r))assert.notEqual(Ground.variantAt(c,y,3),first);
}
for(const m of manifest){
 assert.equal(m.variants,Ground.VARIANTS);assert.equal(m.width,Ground.SIZE);assert.equal(m.height,Ground.SIZE);assert.equal(m.edges,'shared-periodic-lossless');
 const bytes=fs.readFileSync(path.join(__dirname,'textures',m.id+'.webp'));
 assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
}
console.log(JSON.stringify({materials:groundKinds.size,distinctMaterialVariants:pairs.size,forestGrounds:[...forestKinds],woodySamples:[...woodySamples],tally:[...tally]}));
