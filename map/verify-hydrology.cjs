'use strict';
const fs=require('node:fs'), vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const World=require('./world'), manifest=require('./manifest.json'), context={WORLD_CHUNKS:[]};
const script=file=>fs.readFileSync(path.join(__dirname,'data',file),'utf8');
for(let i=0;i<10;i++)vm.runInNewContext(script('part-'+i+'.js'),context);
const cells=new Uint16Array(1e6);
context.WORLD_CHUNKS.forEach((chunk,i)=>cells.set(World.decode(chunk,1e5),i*1e5));
const rivers=vm.runInNewContext(script('rivers.js')+'\nWORLD_RIVERS;'), steps=new Map(), lengths=[];
const adjacent=i=>World.neighbors(i%World.W,Math.floor(i/World.W)).map(([c,r])=>r*World.W+c);
const level=new Map(), main=rivers.filter(r=>r.kind==='main'), branches=rivers.filter(r=>r.kind==='tributary');
const junctions=new Set(main.flatMap(r=>r.cells));
for(const r of [...main,...branches]){
 assert.equal(r.cells.length,r.bed.length);
 assert.equal(r.kind==='main'?adjacent(r.cells.at(-1)).some(i=>(cells[i]&15)<3):junctions.has(r.cells.at(-1)),true);
 for(let k=0;k<r.cells.length;k++){
  const i=r.cells[k];assert.ok(Number.isInteger(i)&&i>=0&&i<cells.length&&(cells[i]&15)>=3);
  assert.ok(Number.isInteger(r.bed[k])&&r.bed[k]>=0&&r.bed[k]<=(((cells[i]>>4)&63)-16)*95);
  if(level.has(i))assert.equal(level.get(i),r.bed[k]);
  level.set(i,r.bed[k]);
  if(k+1<r.cells.length){const next=r.cells[k+1];assert.ok(adjacent(i).includes(next));assert.ok(r.bed[k]>=r.bed[k+1]);
    if(steps.has(i))assert.equal(steps.get(i),next);steps.set(i,next);
  }
 }
 lengths.push(r.cells.length);
}
for(const id of level.keys()){const seen=new Set();let i=id;while(steps.has(i)){assert.ok(!seen.has(i));seen.add(i);i=steps.get(i)}assert.ok(adjacent(i).some(x=>(cells[x]&15)<3))}
assert.equal(main.length,manifest.terrainChecks.mainRivers);
assert.equal(branches.length,manifest.terrainChecks.tributaries);
assert.equal(level.size,manifest.terrainChecks.riverHexes);
assert.ok(main.every(r=>r.cells.length>=50));
console.log('Verified '+main.length+' rivers, '+branches.length+' tributaries and '+level.size+' descending adjacent river hexes.');
