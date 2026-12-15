const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),W=require('./world.js');const context={WORLD_CHUNKS:[]};for(let i=0;i<10;i++)vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data','part-'+i+'.js'),'utf8'),context);const original=W.generate();let n=0;for(let i=0;i<10;i++){const a=W.decode(context.WORLD_CHUNKS[i],100000);for(let j=0;j<a.length;j++)assert.equal(a[j],original[n++]);}assert.equal(n,1000000);for(const [c,r] of [[0,0],[999,999],[0,1],[500,500],[499,499]])for(const [x,y] of W.neighbors(c,r))assert.ok(W.neighbors(x,y).some(([xx,yy])=>xx===c&&yy===r));console.log('Verified',n,'tiles');
// Titles: the shipped file must load cleanly, and the title logic is checked on a small test-only dataset.
{
const T=require('./titles.js'),tiles=new Uint16Array(1000000);let k=0;for(let i=0;i<10;i++){tiles.set(W.decode(context.WORLD_CHUNKS[i],100000),k);k+=100000}
const shipped={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'data','titles.js'),'utf8')+';this.WORLD_TITLES=WORLD_TITLES',shipped);
const db0=T.load(shipped.WORLD_TITLES,tiles);assert.deepEqual(db0.errors,[]);
assert.equal(T.load(null,tiles).list.length,0);assert.equal(T.at(T.load(null,tiles),500,500),-1);
const fx={version:1,titles:[{id:'a',name:'A',rows:[[10,10,12],[11,10,10]],seat:[11,10]},{id:'b',liege:'a',rows:[[11,11,12]]},{id:'c',liege:'b'},{id:'d',liege:'zz',rows:[[10,12,13]]},{id:'b'},{id:'e',liege:'f'},{id:'f',liege:'e'}]};
const db=T.load(fx,tiles),idx=id=>db.byId.get(id);
assert.equal(db.list.length,6);
assert.ok(db.errors.some(e=>/Duplicate title id b/.test(e))&&db.errors.some(e=>/unknown liege zz/.test(e))&&db.errors.some(e=>/already belongs to a/.test(e))&&db.errors.some(e=>/cycle/.test(e)));
assert.equal(db.list[idx('a')].stats.count,4);assert.equal(db.list[idx('d')].stats.count,1);
assert.equal(T.at(db,12,10),idx('a'));assert.equal(T.at(db,13,10),idx('d'));assert.equal(T.at(db,11,11),idx('b'));
assert.deepEqual(T.chain(db,idx('c')),[idx('b'),idx('a')]);assert.equal(T.top(db,idx('c')),idx('a'));
assert.deepEqual(T.descendants(db,idx('a')).sort(),[idx('b'),idx('c')].sort());assert.equal(T.realm(db,idx('a')).length,6);
assert.equal(T.tree(db,idx('c')).children[0].children[0].index,idx('c'));
assert.equal(T.edges(db,new Set([500*1000+500])).length/3,6);
for(const t of db.list){let p=t.liegeIndex,n=0;while(p>=0&&n<10){p=db.list[p].liegeIndex;n++}assert.ok(n<10)}
const s=db.list[idx('a')].stats;assert.equal(s.biomes.reduce((x,y)=>x+y,0),s.count);assert.ok(s.elevation.min<=s.elevation.mean&&s.elevation.mean<=s.elevation.max);
assert.ok(s.neighbours.includes(idx('b'))&&s.neighbours.includes(idx('d')));
console.log('Verified titles: shipped',db0.list.length,'titles; test dataset',db.list.length,'titles,',db.errors.length,'problems reported as expected');
}
