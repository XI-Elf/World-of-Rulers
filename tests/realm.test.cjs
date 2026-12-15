const test=require('node:test'), assert=require('node:assert/strict');
const r=require('../server/rules.cjs'),{createGame}=require('../server/start.cjs');
const founding=(k=475406,name='Лани')=>({op:'found',name,k,color:0,holder:'Марко'});
function newWorld() {
  const w=r.empty(0);
  r.act(w,0,founding(),0);
  return w;
}
const command=(w,action,id=1)=>r.act(w,id,action,w.time);
const build=(w,type,k)=>command(w,{op:'build',k,type});
test('Map validity, ownership, construction and materials',()=>{
  const w=newWorld(),p=w.players[0];
  assert.equal(p.land.length,37);
  assert.equal(new Set(p.land).size,37);
  for(const n of p.land)assert.ok(r.distance(n,p.seat)<=3);
  for(const n of [0,1000000,-1,500500,475406,475407,1.5,'475406'])
    assert.throws(()=>command(w,founding(n,'Інші'),0));
  assert.throws(()=>build(w,'field',475409),/needRoad/);
  assert.throws(()=>build(w,'field',367358),/foreign/);
  assert.throws(()=>build(w,'__proto__',475407));
  build(w,'field',475407);assert.equal(p.stock.wood,35);
  assert.throws(()=>build(w,'house',475407),/reserved/);
  build(w,'bakery',475405);
  assert.equal(r.free(p),5);
  r.advance(w,20000);
  assert.equal(p.sites[475407].on,true);
  assert.equal(p.queue.length,1);
  assert.equal(r.free(p),4);
  r.advance(w,r.tick);
  assert.equal(p.stock.food,53);assert.ok(p.stock.grain>10);
  assert.equal(r.free(p),4);
  command(w,{op:'work',k:475405,on:false});
  r.advance(w,r.tick*2);assert.equal(p.stock.food,53);assert.equal(r.free(p),5);
});
test('Clock catch-up equals incremental play. Re-reading a tick is idempotent',()=>{
  const w=newWorld();build(w,'field',475407);build(w,'bakery',475405);
  const a=structuredClone(w);
  for(let i=1;i<=192;i++) r.advance(a,i*r.tick);
  r.advance(w,192*r.tick);r.advance(w,192*r.tick);
  assert.deepEqual(w,a);assert.equal(w.players[0].people,8);
  const b=newWorld();r.advance(b,96*r.tick*3);
  assert.equal(b.players[0].people,2);
});
test('Road network, expansion, refund and tree objects',()=>{
  const w=newWorld(),p=w.players[0];
  p.stock.tools=1;
  build(w,'house',475407);assert.equal(p.queue[0].end,24000);
  command(w,{op:'cancel',k:475407});assert.equal(p.stock.tools,1);assert.equal(p.stock.wood,38);
  build(w,'road',475407);r.advance(w,10000);build(w,'field',475408);
  r.advance(w,30000);assert.throws(()=>build(w,'remove',475407),/network/);
  const k=475410;build(w,'claim',k);
  assert.equal(p.land.length,37);r.advance(w,150000);assert.equal(p.land.length,38);
  const n=475405,soil=r.soil(n).surface;
  if(r.trees(p,n)){build(w,'fell',n);r.advance(w,w.time+30000);}
  assert.equal(r.trees(p,n),0);build(w,'plant',n);r.advance(w,w.time+90000);
  assert.ok(r.trees(p,n)>0);assert.equal(r.soil(n).surface,soil);
});
test('Regional escrow, matching, privacy, refunds and consent',()=>{
  const w=newWorld();
  command(w,founding(367358,'Сосни'),0);command(w,founding(578499,'Скелі'),0);
  const [a,b]=w.players;
  a.stock.planks=10;build(w,'market',475405);r.advance(w,120000);
  const lot={op:'sell',item:'wood',amount:5,price:3};
  command(w,lot);
  assert.equal(a.stock.wood,33);
  assert.equal(r.view(w,3).orders.length,0);assert.equal(r.view(w,2).players[0].stock,undefined);
  assert.throws(()=>command(w,{op:'trade',order:1},3),/gone/);
  command(w,{op:'trade',order:1},2);
  assert.equal(a.stock.coin,105);assert.equal(b.stock.coin,75);assert.equal(b.stock.wood,43);
  assert.throws(()=>command(w,{op:'trade',order:1},2),/gone/);
  command(w,lot);command(w,{op:'trade',order:2});assert.equal(a.stock.wood,33);
  for(const amount of [-1,0,1.2,101,'1'])assert.throws(()=>command(w,{...lot,amount}));
  assert.throws(()=>command(w,{op:'accept',target:2}));
  command(w,{op:'pledge',target:1},2);command(w,{op:'accept',target:2});
  command(w,{op:'pledge',target:2});assert.throws(()=>command(w,{op:'accept',target:1},2),/cycle/);
  r.advance(w,96*r.tick);
  assert.ok(a.log.some(e=>e.event==='tribute'));
  command(w,{op:'release'},2);assert.equal(b.liege,null);
});
test('SQLite API rejects overlapping claims and double purchases, persists across restart',async t=>{
  const fs=require('node:fs'),dir=fs.mkdtempSync(require('node:os').tmpdir()+'/wor-');
  let now=0,server,url;
  async function start(){
    server=createGame(dir+'/test.sqlite',()=>now);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    url='http://127.0.0.1:'+server.address().port+'/api/realm';
  }
  const close=()=>new Promise(resolve=>server.close(resolve));
  await start();t.after(async()=>{await close();fs.rmSync(dir,{recursive:true});});
  function client() {
    let cookie='';
    return async action=>{
      const res=await fetch(url,{method:'POST',headers:{'X-Realm':'1','Content-Type':'application/json',cookie},body:JSON.stringify({action}),dispatcher:undefined});
      cookie=res.headers.get('set-cookie')?.split(';')[0]||cookie;
      return res.json();
    };
  }
  const clients=[client(),client()];
  const result=await Promise.all(clients.map(c=>c(founding())));
  const win=result.findIndex(x=>x.me===1);
  assert.notEqual(win,-1);assert.equal(result[1-win].error,'occupied');
  const a=clients[win],b=clients[1-win];
  assert.equal((await b(founding(367358,'Вільха'))).me,2);
  assert.equal((await b({op:'build',k:475407,type:'field',id:1})).error,'foreign');
  await a({op:'import',item:'planks',amount:5});
  await a({op:'build',type:'market',k:475407});
  now=120000;
  assert.equal((await a({op:'sell',item:'wood',amount:4,price:3})).orders.length,1);
  const buys=await Promise.all([1,2].map(()=>b({op:'trade',order:1})));
  assert.equal(buys.filter(x=>x.error==='gone').length,1);
  await close();await start();
  const saved=await b();
  assert.equal(saved.me,2);assert.equal(saved.players[1].stock.wood,42);
  assert.equal(saved.players[0].stock,undefined);
});
test('All three production chains run without input duplication or negative stocks',()=>{
  const w=newWorld(),p=w.players[0];
  const types=['woodlot','sawmill','pit','foundry','forge'];
  r.near(p.seat).slice(0,5).forEach((k,i)=>{p.sites[k]={type:types[i],on:true};p.trees[k]=.7;});
  r.advance(w,r.tick);
  assert.equal(p.stock.planks,2);assert.equal(p.stock.tools,2);
  assert.equal(p.stock.iron,0);assert.equal(p.stock.ore,0);
  p.stock.wood=0;p.sites[r.near(p.seat)[0]].on=false;
  r.advance(w,5*r.tick);
  assert.equal(p.stock.tools,2);assert.equal(p.stock.planks,2);
  assert.ok(Object.values(p.stock).every(n=>n>=0));
});
test('A landholder needs separate votes, a shrine and the ceremony payment',()=>{
  const w=newWorld(),p=w.players[0];
  for(const [k,name] of [[327394,'Пагорб'],[367358,'Лука'],[487259,'Берег']]) {
    const id=command(w,founding(k,name),0);
    command(w,{op:'pledge',target:1},id);command(w,{op:'accept',target:id});
  }
  p.sites[475407]={type:'shrine',on:false};p.stock.coin=100;p.rank=2;
  command(w,{op:'vote',yes:true},2);
  assert.throws(()=>command(w,{op:'promote'}),/votes/);assert.equal(p.stock.coin,100);
  command(w,{op:'vote',yes:true},3);command(w,{op:'promote'});
  assert.equal(p.rank,3);assert.equal(p.stock.coin,0);
});

test('Private statement reconciles trade, daily receipts and old saves',()=>{
  const w=newWorld(),p=w.players[0];
  assert.equal(p.statement[0].amount,90);
  delete p.statement;
  command(w,{op:'export',item:'wood',amount:4});
  command(w,{op:'import',item:'grain',amount:2});
  r.advance(w,r.tick*96);
  assert.deepEqual(p.statement.map(e=>e.event),['revenue','import','export']);
  assert.equal(90+p.statement.reduce((n,e)=>n+e.amount,0),p.stock.coin);
  assert.equal(r.view(w,0).players[0].statement,undefined);
});
