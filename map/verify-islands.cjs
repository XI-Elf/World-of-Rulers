'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),World=require('./world');
const manifest=require('./manifest.json'),ctx={WORLD_CHUNKS:[]},actual=new Uint16Array(World.W*World.H);
for(let i=0;i<10;i++){
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data','part-'+i+'.js'),'utf8'),ctx);
 actual.set(World.decode(ctx.WORLD_CHUNKS[i],100000),i*100000);
}
const original=World.generateMainland(), visited=new Uint8Array(actual.length), groups=[];
let changedLand=0;
for(let i=0;i<actual.length;i++){
 if((original[i]&15)>=3){assert.equal(actual[i],original[i]);continue}
 if((actual[i]&15)<3||visited[i])continue;
 const q=[i];visited[i]=1;
 for(let k=0;k<q.length;k++){
  const j=q[k];for(const [c,r] of World.neighbors(j%World.W,Math.floor(j/World.W))){
   const n=r*World.W+c;assert.ok((original[n]&15)<3,'islet joins original mainland');
   if((actual[n]&15)>=3&&!visited[n]){visited[n]=1;q.push(n)}
  }
 }
 groups.push(q.length);changedLand+=q.length;
}
assert.equal(groups.length,manifest.terrainChecks.newIslandCount);
assert.equal(changedLand,manifest.terrainChecks.newIslandLandCells);
assert.equal(groups.filter(n=>n<100).length,manifest.terrainChecks.islandsBelow100Cells);
// v5 added four outer islands after the original skerry density target.
const outer=manifest.terrainChecks.outerIslandAreas;
assert.equal(outer.length,4);
const originalGroups=groups.slice().sort((a,b)=>b-a);
assert.deepEqual(originalGroups.splice(0,outer.length),outer);
assert.ok(originalGroups.filter(n=>n<100).length>=originalGroups.length*.8);
console.log('Verified '+groups.length+' islands, '+changedLand+' former sea hexes, no mainland change.');
