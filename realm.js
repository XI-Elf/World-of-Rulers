// The atlas and the authoritative server run these same deterministic rules.
'use strict';
function createRealm(World, Hex, ground, occupied = new Set()) {
  const minute = 60000, tick = 15 * minute, day = 96;
  const goods = { wood:2, stone:3, grain:2, food:4, planks:5, ore:4, iron:8, tools:14 };
  const colors = ['#a53131','#245585','#247058','#663b80','#aa6025'];
  const recipes = {};
  function building(id, cost, seconds, input={}, output={}) {
    recipes[id] = {cost, seconds, input, output};
  }
  building('road', {stone:1}, 10);
  building('field', {wood:3}, 20, {}, {grain:4});
  building('house', {wood:6,stone:3}, 40);
  building('woodlot', {wood:2}, 25, {}, {wood:4});
  building('quarry', {wood:5}, 35, {}, {stone:3});
  building('bakery', {wood:6,stone:4}, 50, {grain:2}, {food:5});
  building('sawmill', {wood:7,stone:3}, 60, {wood:3}, {planks:2});
  building('pit', {wood:6,stone:2}, 60, {}, {ore:2});
  building('foundry', {planks:4,stone:7}, 120, {ore:2,wood:1}, {iron:2});
  building('forge', {planks:6,stone:6}, 150, {iron:2,wood:1}, {tools:2});
  building('barn', {planks:5,stone:4}, 90);
  building('orchard', {wood:5,grain:4}, 75, {}, {food:2});
  building('fishery', {wood:6}, 50, {}, {food:4});
  building('market', {planks:5,stone:5}, 120);
  building('shrine', {planks:8,stone:12}, 240);
  building('plant', {grain:2}, 90);
  building('fell', {}, 30);
  building('gather', {}, 60);
  building('claim', {}, 120);
  building('remove', {}, 20);
  const coords = k => [k%1000,Math.floor(k/1000)];
  const key = (x,y) => y*1000+x;
  const near = k => World.neighbors(...coords(k)).map(p=>key(...p));
  const distance = (a,b) => Hex.distance(coords(a),coords(b));
  const region = k => Math.floor(k/250000)*4+Math.floor(k%1000/250)+1;
  function soil(k) {
    if(!Number.isInteger(k)||k<0||k>=1e6)return null;
    const g=ground.read(...coords(k));
    return g?.water?null:g;
  }
  const season = time => Math.floor(time/(tick*day*7))%4;
  const count = (p,type) => Object.values(p.sites).filter(s=>s.type===type).length;
  const beds = p => 8+count(p,'house')*4;
  const capacity = p => 120+count(p,'barn')*160;
  const free = p => p.people - Object.values(p.sites).filter(s=>s.on).length - (p.queue.length ? 1:0);
  const has = (p,cost) => Object.entries(cost).every(([id,n])=>p.stock[id]>=n);
  const add = (p,bundle,sign=1) => {
    for (const [id,n] of Object.entries(bundle)) p.stock[id]+=n*sign;
  };
  const check = (condition,code='invalid') => { if(!condition) throw Error(code); };
  const log = (p,time,event,...args) => {
    p.log.unshift({time,event,args});
    p.log.length=Math.min(60,p.log.length);
  };
  // Stands are independent objects on managed land. Never bake trees into a surface.
  function trees(p,k) {
    if(p?.trees[k]!=null)return p.trees[k];
    if(!farmable(k)||soil(k).river)return 0;
    const n=World.hash(...coords(k),763);
    return n<.38? .35+n:0;
  }
  const farmable = k => ['clay','silt','loam','chalk','peat'].includes(soil(k)?.surface);
  const domain = (w,k) => w.players.find(p=>p.land.includes(k));
  const busy = (w,k) => occupied.has(k) || domain(w,k) || w.players.some(p=>p.queue.some(j=>j.k===k));
  function prospect(w,k) {
    const land = [];
    if(!soil(k)) return {land,error:'water'};
    for(let y=-3;y<=3;y++) for(let x=-3;x<=3;x++) {
      const [c,r]=coords(k), n=key(c+x,r+y);
      if(Hex.inside(c+x,r+y)&&distance(k,n)<=3&&soil(n)) land.push(n);
    }
    const error = land.length<37 ? 'inland' : land.some(n=>busy(w,n)) ? 'occupied'
      : !farmable(k)||soil(k).river||!near(k).some(farmable) ? 'poor' : '';
    return {land,error};
  }
  // Private rolling statement. Old saves start recording at the next transaction.
  function record(p,time,event,amount){
    if(!amount)return;
    const entries=p.statement??=[];
    entries.unshift({time,event,amount});
    if(entries.length>100)entries.pop();
  }
  function found(w,a,time) {
    const {land,error}=prospect(w,a.k);
    check(!error,error);
    for(const name of [a.name,a.holder])
      check(typeof name==='string'&&/^[\p{L}\p{M}\d ’'\-]{2,24}$/u.test(name)&&/\p{L}/u.test(name),'badName');
    check(!w.players.some(x=>x.name.toLowerCase()===a.name.toLowerCase()),'taken');
    check(Number.isInteger(a.color)&&colors[a.color]);
    const p={id:w.players.length+1, seat:a.k, land, name:a.name, holder:a.holder,
      color:a.color, founded:time, people:6, hunger:0, rank:1, liege:null, pledge:null, vote:false,
      sites:{[a.k]:{type:'hall',on:false}}, trees:{[a.k]:0}, queue:[], log:[],
      stock:{wood:38,stone:22,grain:10,food:48,ore:0,planks:0,iron:0,tools:0,coin:90}};
    w.players.push(p);
    record(p,time,'founded',p.stock.coin);
    log(p,time,'founded',a.k);
    return p;
  }
  function cost(p,type) {
    return type==='claim' ? {coin:5+2*(p.land.length-37),wood:2} : recipes[type].cost;
  }
  function access(p,k,skip=-1) {
    return near(k).some(n=> n!==skip && (n===p.seat||p.sites[n]?.type==='road'));
  }
  function disconnects(p,k) {
    const seen=new Set([p.seat]);
    for(const n of seen) for(const x of near(n))
      if(x!==k&&p.sites[x]?.type==='road') seen.add(x);
    return Object.keys(p.sites).some(x=>+x!==k && !seen.has(+x) && !near(+x).some(n=>seen.has(n)))
      || Object.keys(p.sites).some(x=>+x!==k && p.sites[x].type==='road'&&!seen.has(+x));
  }
  function reason(w,p,k,type) {
    if(typeof type!=='string'||!Object.hasOwn(recipes,type)||!soil(k)) return 'invalid';
    if(p.queue.some(j=>j.k===k)) return 'reserved';
    if(type==='claim') {
      if(busy(w,k)) return 'occupied';
      if(!near(k).some(n=>p.land.includes(n))) return 'border';
      if(p.land.length>=37+p.people) return 'limit';
    } else {
      if(!p.land.includes(k)) return 'foreign';
      const s=p.sites[k], g=soil(k);
      if(type==='gather') {
        if(k!==p.seat) return 'invalid';
      } else if(type==='remove') {
        if(!s||k===p.seat) return 'invalid';
        if(s.type==='house'&&beds(p)-4<p.people) return 'housing';
        if(s.type==='road'&&(disconnects(p,k)||p.queue.length)) return 'network';
        if(s.type==='market'&&w.orders.some(o=>o.seller===p.id)) return 'listed';
      } else {
        if(s) return 'occupied';
        if(!access(p,k)) return 'needRoad';
        if(type==='fell'&&!trees(p,k)) return 'noTrees';
        if(type==='plant'&&(trees(p,k)||!farmable(k))) return 'poor';
        if(type==='woodlot'&&!trees(p,k)) return 'noTrees';
        if(['field','orchard'].includes(type)&&!farmable(k)) return 'poor';
        if(type==='fishery'&&!g.river&&!near(k).some(n=>!soil(n)||soil(n).river)) return 'needWater';
        if(['rock','snow'].includes(g.surface)&&!['road','quarry','pit','fell','woodlot'].includes(type)) return 'poor';
        if(['market','shrine','barn'].includes(type)&&distance(k,p.seat)>2) return 'core';
      }
    }
    if(p.queue.some(j=>j.type==='remove')) return 'reserved';
    if(p.queue.length>=8) return 'fullQueue';
    if(!p.queue.length&&free(p)<1) return 'noWorkers';
    if(!has(p,cost(p,type))) return 'short';
    return '';
  }
  function yieldOf(p,k,type,time) {
    const out={...recipes[type].output}, g=soil(k);
    if(type==='woodlot') out.wood=2+Math.round(trees(p,k)*4);
    if(['pit','quarry'].includes(type)&&['rock','gravel','chalk'].includes(g.surface))
      out[type==='pit'?'ore':'stone']+=2;
    if(type==='field') out.grain=Math.max(1,4+(g.surface==='silt'?2:g.surface==='loam'?1:0)+[0,1,2,-2][season(time)]);
    if(type==='orchard'&&season(time)===2) out.food+=2;
    return out;
  }
  function complete(p,time) {
    const {k,type}=p.queue.shift();
    if(type==='gather') add(p,{wood:3,stone:2,food:3});
    else if(type==='claim') p.land.push(k);
    else if(type==='remove') delete p.sites[k];
    else if(type==='plant') p.trees[k]=.7;
    else if(type==='fell') {
      p.stock.wood+=Math.ceil(trees(p,k)*16);
      p.trees[k]=0;
    } else {
      if(type!=='woodlot') p.trees[k]=0;
      const on=!!Object.keys(recipes[type].output).length && free(p)>0;
      p.sites[k]={type,on};
    }
    log(p,time,'finished',type,k);
  }
  const player = (w,id) => w.players.find(x=>x.id===id);
  function produce(p,time) {
    // Raw materials first, then processing. One worker per active site.
    const sites=Object.entries(p.sites).filter(([,s])=>s.on);
    const priority = type => ['field','woodlot','pit','quarry'].includes(type)?0:type==='forge'?2:1;
    sites.sort(([,a],[,b])=>priority(a.type)-priority(b.type));
    for(const [k,{type}] of sites) {
      const input=recipes[type].input, out=yieldOf(p,+k,type,time);
      if(!has(p,input)||Object.entries(out).some(([id,n])=>p.stock[id]+n>capacity(p))) continue;
      add(p,input,-1);add(p,out);
    }
    if(time%(tick*4)===0) {
      const need=Math.ceil(p.people/3);
      p.hunger=p.stock.food>=need?0:p.hunger+1;
      p.stock.food=Math.max(0,p.stock.food-need);
      if(p.hunger>=6&&p.people>2) {
        if(!free(p)) Object.values(p.sites).find(s=>s.on).on=false;
        p.people--;p.hunger=0;log(p,time,'left');
      } else if(time%(tick*day)===0&&!p.queue.some(j=>j.type==='remove')&&p.people<beds(p)&&p.stock.food>=p.people*4) {
        p.people++;log(p,time,'arrived');
      }
      if(p.rank===1&&p.people>=10&&count(p,'market')) {p.rank=2;log(p,time,'rise');}
    }
  }
  function advance(w,time) {
    if(time<w.time) return;
    if(!w.players.length){w.time=time;return;}
    // Work orders retain their real completion dates even after long absences.
    let nextTick=(Math.floor(Math.max(w.time,time-28*day*tick)/tick)+1)*tick;
    while(true) {
      let next=nextTick;
      for(const p of w.players) if(p.queue.length) next=Math.min(next,p.queue[0].end);
      if(next>time) break;
      for(const p of w.players) if(p.queue[0]?.end===next) complete(p,next);
      if(next===nextTick) {
        for(const p of w.players) {
          produce(p,next);
          if(next%(tick*day)===0) {
            const lord=player(w,p.liege), tax=lord?Math.floor(p.people/5):0;
            p.stock.coin+=p.people-tax;
            record(p,next,'revenue',p.people);
            record(p,next,'levy',-tax);
            if(tax) {lord.stock.coin+=tax;record(lord,next,'tribute',tax);log(lord,next,'tribute',p.name,tax);}
          }
        }
        nextTick+=tick;
      }
    }
    w.time=time;
  }
  function act(w,id,a,time) {
    advance(w,time);
    check(a&&typeof a.op==='string'&&time===w.time);
    const p=player(w,id);
    if(a.op==='found') {check(!p,'occupied');return found(w,a,time).id;}
    check(p);
    const {k,type,item,amount,price}=a;
    const before=p.stock.coin;
    switch(a.op) {
      case 'build': {
        const error=reason(w,p,k,type);check(!error,error);
        const bill={...cost(p,type)};
        add(p,bill,-1);
        let seconds=recipes[type].seconds;
        if(seconds>=40&&p.stock.tools>0) {seconds=Math.ceil(seconds*.6);p.stock.tools--;bill.tools=1;}
        p.queue.push({k,type,bill,end:(p.queue.at(-1)?.end||time)+seconds*1000});
        break;
      }
      case 'cancel': {
        const last=p.queue.at(-1);check(last&&last.k===k);
        p.queue.pop();add(p,last.bill);break;
      }
      case 'work': {
        const s=p.sites[k];
        check(s&&Object.keys(recipes[s.type]?.output||{}).length&&typeof a.on==='boolean');
        if(a.on&&!s.on) check(free(p)>0,'noWorkers');
        s.on=a.on;break;
      }
      case 'sell':
      case 'import':
      case 'export': {
        check(typeof item==='string'&&Object.hasOwn(goods,item)&&Number.isInteger(amount)&&amount>=1&&amount<=100);
        if(a.op==='import'){
          const due=goods[item]*amount*3;
          check(p.stock.coin>=due,'short');p.stock.coin-=due;p.stock[item]+=amount;
        } else {
          check(p.stock[item]>=amount,'short');
          if(a.op==='export') p.stock.coin+=Math.max(1,Math.floor(goods[item]/2))*amount;
          else {
            check(count(p,'market')&& !p.queue.some(j=>p.sites[j.k]?.type==='market'),'needMarket');
            check(Number.isInteger(price)&&price>=1&&price<=goods[item]*3&&w.orders.filter(o=>o.seller===id).length<10,'badLot');
            w.orders.push({id:++w.serial,seller:id,item,amount,price,region:region(p.seat)});
          }
          p.stock[item]-=amount;
        }
        log(p,time,a.op,item,amount);break;
      }
      case 'trade': {
        const o=w.orders.find(x=>x.id===a.order);
        check(o&&region(p.seat)===o.region,'gone');
        const seller=player(w,o.seller),due=o.price*o.amount;
        if(o.seller!==id) {
          check(p.stock.coin>=due,'short');
          p.stock.coin-=due;seller.stock.coin+=due;record(seller,time,'sold',due);
          log(seller,time,'sold',o.item,o.amount,due);log(p,time,'bought',o.item,o.amount,due);
        }
        p.stock[o.item]+=o.amount;w.orders.splice(w.orders.indexOf(o),1);break;
      }
      case 'pledge': {
        const lord=player(w,a.target);
        check(lord&&lord!==p&&!p.liege);p.pledge=lord.id;break;
      }
      case 'accept': {
        const v=player(w,a.target);check(v&&v.pledge===id&&!v.liege);
        for(let x=p;x;x=player(w,x.liege)) check(x!==v,'cycle');
        v.pledge=null;v.liege=id;log(v,time,'oath',p.name);log(p,time,'vassal',v.name);break;
      }
      case 'vote': {
        check(p.liege&&typeof a.yes==='boolean');
        p.vote=a.yes;break;
      }
      case 'release': p.vote=false;p.pledge=null;p.liege=null;log(p,time,'released');break;
      case 'promote': {
        const vassals=w.players.filter(x=>x.liege===id);
        check(p.rank===2&&vassals.length>=3&&count(p,'shrine')&&p.stock.coin>=100,'rankReq');
        check(vassals.filter(x=>x.vote).length*3>=vassals.length*2,'votes');
        for(const v of vassals)v.vote=false;
        p.rank=3;p.stock.coin-=100;log(p,time,'rise');break;
      }
      default: throw Error('invalid');
    }
    const key={trade:'bought',build:'claim',cancel:'refund',promote:'rise'}[a.op]||a.op;
    record(p,time,key,p.stock.coin-before);
    return id;
  }
  function view(w,id) {
    const me=player(w,id);
    return {time:w.time,me:id,players:w.players.map(p=>p===me?p:{
      id:p.id,seat:p.seat,name:p.name,holder:p.holder,rank:p.rank,people:p.people,color:p.color,
      founded:p.founded,land:p.land,liege:p.liege,pledge:p.pledge===id?id:null,vote:p.liege===id&&p.vote,trees:p.trees,
      sites:Object.fromEntries(Object.entries(p.sites).map(([k,s])=>[k,{type:s.type}])),
      queue:p.queue.map(({k,type})=>({k,type}))
    }),orders:w.orders.filter(o=>me&&o.region===region(me.seat))};
  }
  return {empty:time=>({time,players:[],orders:[],serial:0}),act,advance,view,goods,recipes,colors,
    coords,key,near,farmable,distance,region,soil,season,domain,prospect,free,beds,capacity,reason,cost,trees,
    tick,player,yieldOf,count,has};
}
if(typeof module!=='undefined') module.exports=createRealm;
