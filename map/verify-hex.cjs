'use strict';
const assert=require('node:assert/strict'), Hex=require('./hex'), World=require('./world');
let id=0,edges=0;
for(let r=0;r<World.H;r++)for(let c=0;c<World.W;c++){
  const p=Hex.center(c,r);
  const [x,y]=Hex.pick(...p);
  assert.ok(x===c&&y===r);
  for(const n of World.neighbors(c,r)){
    assert.equal(Hex.distance([c,r],n),1);
    edges++;
  }
  id++;
}
for(const [c,r] of [[0,0],[999,999],[406,475],[407,474],[450,501]]){
  const [x,y]=Hex.center(c,r);
  for(let j=0;j<36;j++){
    const a=j*Math.PI/18, [cc,rr]=Hex.pick(x+.84*Math.cos(a),y+.84*Math.sin(a));
    assert.deepEqual([cc,rr],[c,r]);
  }
  assert.deepEqual(Hex.parse(Hex.code(c,r)),[c,r]);
}
for(const bad of ['-1:0','1000:0','1.5:3','1:2:3','x:y',''])assert.equal(Hex.parse(bad),null);
assert.equal(edges,5992002);
console.log('Verified '+id+' screen-to-hex round trips, '+edges+' neighbour links and coordinate parsing.');
