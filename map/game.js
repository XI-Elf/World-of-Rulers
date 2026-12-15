'use strict';
function mountGame(api) {
  const {t,lang}=Words, {el}=api, $=id=>document.getElementById(id);
  const panel=$('game'), inspector=$('inspector'), ledger=$('ledger');
  const endpoint=document.querySelector('meta[name=realm-api]')?.content;
  const holdings=new Image();
  holdings.onload=api.queue;holdings.src='./holdings.webp';
  const city=new Image();
  city.onload=api.queue;city.src='./citadel.webp';
  const reserved=new Set();
  for(const title of WORLD_TITLES.titles) for(const [row,start,end=start] of title.rows||[])
    for(let c=start;c<=end;c++) reserved.add(row*1000+c);
  const r=createRealm(World,Hex,api.ground,reserved), saveKey='wor.world.1';
  const code=k=>Hex.code(...r.coords(k)), date=time=>new Date(time).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'});
  const btn=(label,fn,cls='')=>el('button',{type:'button',class:cls,on:fn},label);
  const row=(...kids)=>el('div',{class:'row'},kids.map(v=>typeof v==='number'||typeof v==='string'?el('span',null,v):v));
  const line=(...kids)=>el('div',{class:'line'},kids.map(text=>el('span',null,text)));
  const note=txt=>el('p',null,txt), small=txt=>el('small',null,txt), heading=txt=>el('h3',null,txt);
  const bundle=b=>Object.entries(b).map(([id,n])=>t(id)+' × '+n).join(' · ');
  const coord=k=>btn(code(k),()=>jump(k),'loc');
  const draft={name:'',holder:'',color:0,item:'wood',amount:1,price:2};
  const candidates=[327394,475406,367358,487259,578499,404610,313381,427695,337202,567744,572304,234361,303228,419583];
  let w,me,k,preview,tab='estate',locked=false,offset=0,noticeTimer,lastState='',report='',initial=true;
  const now=()=>Date.now()+offset;
  function notify(msg) {
    $('notice').hidden=false;$('notice').textContent=msg;
    clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,4000);
  }
  function local(action) {
    const raw=localStorage.getItem(saveKey);
    const state=raw?JSON.parse(raw):{world:r.empty(Date.now()),id:0};
    const prior=state.world.time;
    const time=Math.max(Date.now(),state.world.time);
    if(action?.op==='switch') state.id=action.id;
    else if(action) state.id=r.act(state.world,state.id,action,time);
    r.advance(state.world,time);
    if(action||!raw||time-prior>60000)
      localStorage.setItem(saveKey,JSON.stringify(state));
    return r.view(state.world,state.id);
  }
  async function sync(action=null) {
    if(locked)return false;
    locked=true;
    try {
      let next;
      if(endpoint) {
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Realm':'1'},
          body:JSON.stringify({action}),signal:AbortSignal.timeout(12000)});
        next=await response.json();
        if(!response.ok)throw Error(next.error||'failed');
      } else next=navigator.locks?await navigator.locks.request(saveKey,()=>local(action)):local(action);
      const fingerprint=JSON.stringify([next.me,next.players,next.orders,Math.floor(next.time/r.tick)]);
      const changed=lastState!==fingerprint;
      lastState=fingerprint;offset=next.time-Date.now();
      w=next;me=r.player(w,w.me);
      if(changed) {
        api.titles(w.players.map(p=>({
          id:'estate-'+p.id,name:p.name,holder:p.holder,rank:t('rank'+p.rank),
          seat:r.coords(p.seat),rows:p.land.map(n=>r.coords(n).reverse()),population:p.people,
          liege:p.liege?'estate-'+p.liege:null,founded:date(p.founded),
          treasury:p.stock?.coin,stocks:p.stock&&Object.entries(p.stock).map(([id,n])=>[t(id),n]),
          buildings:[...new Set(Object.values(p.sites).map(s=>s.type))].map(type=>[t(type),r.count(p,type)]),
          chronicle:p.log?.map(e=>({date:date(e.time),text:describe(e)}))
        })));
        api.queue();
      }
      if(me)try {
        const key='wor.last.'+(endpoint?'server':'local')+me.id, prev=JSON.parse(localStorage.getItem(key)||'null');
        if(initial&&prev&&prev.seat===me.seat&&w.time-prev.time>=r.tick) {
          const delta=Object.entries(me.stock).map(([id,n])=>[id,n-prev.stock[id]]).filter(([,n])=>n);
          report=delta.map(([id,n])=>t(id)+' '+(n>0?'+':'')+n).join(' · ');
        }
        localStorage.setItem(key,JSON.stringify({seat:me.seat,time:w.time,stock:me.stock}));
      }catch{}
      if(action?.op==='found'||action?.op==='switch') {
        draft.name='';draft.holder='';
        report='';tab='estate';jump(me?.seat??suggest());
      } else if(changed&&!initial) {
        preview=!me&&k!=null&&!panel.hidden?r.prospect(w,k):null;
        render(!action);
      }
      if(action?.op==='found'){hide();api.panorama(me.seat);}
      if(action)notify(t('done'));
      return true;
    } catch(e) {notify(t(e.message)===e.message?t('failed'):t(e.message));return false;}
    finally {locked=false;}
  }
  function describe(e) {
    return [t(e.event),...e.args.map((a,i)=>
      (e.event==='founded'||(e.event==='finished'&&i===1))?code(a):typeof a==='string'?t(a):a)].join(' · ');
  }
  function suggest() {
    const start=candidates.indexOf(k)+1;
    for(let i=0;i<candidates.length;i++){
      const n=candidates[(start+i)%candidates.length];
      if(!r.prospect(w,n).error&&n!==k)return n;
    }
    for(let i=0;i<500;i++){
      const n=Math.floor(200+Math.random()*500)*1000+Math.floor(220+Math.random()*550);
      if(!r.prospect(w,n).error)return n;
    }
    return 475406;
  }
  function jump(n) {
    tab='estate';api.jump(n);selected(n);
  }
  function selected(n) {
    k=n;
    section='';register.hidden=true;
    if(!w)return;
    api.closeTitle();
    tab='estate';preview=me?null:r.prospect(w,n);
    inspector.hidden=!$('survey').classList.contains('expanded');panel.hidden=false;render();api.queue();
  }
  function survey(active){
    inspector.hidden=!active;
    $('survey').classList.toggle('expanded',active);
    api.survey(active);
  }
  function expand(){
    api.jump(k);
    if(panel.hidden)selected(k);
    survey(true);facts();
    $('survey').scrollTop=0;
    $('close').focus({preventScroll:true});
  }
  function collapse(){
    survey(false);
    panel.querySelector('.inspect')?.focus({preventScroll:true});
  }
  function hide(){
    section='';register.hidden=true;survey(false);panel.hidden=true;preview=null;
    if(w)navigation();api.queue();
  }
  function facts(){
    const owner=r.domain(w,k),site=owner?.sites[k],job=owner?.queue.find(j=>j.k===k);
    $('local-info').replaceChildren(heading(code(k)),t('district')+' '+r.region(k),
      ...(me?[heading(me.name),row(portrait(),me.holder),small(t('idle')+' '+r.free(me)+' / '+me.people),btn(t('manage'),()=>showSection('funds')),btn(t('tasks'),()=>showSection('tasks'))]:[note(t('choose'))]));
    const stat=(name,value)=>row(t(name),el('b',null,value));
    $('survey-stats').replaceChildren(
      stat('plotUse',job?t('queue')+' · '+t(job.type):site?t(site.type):t(r.soil(k)?'vacant':'water')),
      stat('stands',Math.round(r.trees(owner,k)*100)+'%'),
      stat('arable',r.farmable(k)?'✓':'—'),
      row('◈',el('b',null,t('season'+r.season(w.time)))));
  }
  function open(name) {
    if(!w){location.reload();return;}
    api.closeTitle();
    if(me&&name!=='estate')return showSection(name);
    if(name==='estate'&&(k==null||panel.hidden||tab==='estate'))return jump(me?.seat??k??suggest());
    tab=name;inspector.hidden=!$('survey').classList.contains('expanded');panel.hidden=false;render();api.queue();
  }
  function input(id,label,props={}) {
    const field=el('input',{id,...props});
    field.value=draft[id];
    field.oninput=()=>{draft[id]=props.type==='number'?Number(field.value):field.value;};
    return el('label',null,label,field);
  }
  function founding() {
    const {land,error}=preview||r.prospect(w,k);
    const choices=el('div',{class:'choices'});
    r.colors.forEach((color,i)=>{
      const b=btn('',()=>{draft.color=i;for(const a of choices.children)a.setAttribute('aria-pressed',String(a===b));});
      b.style.backgroundColor=color;b.setAttribute('aria-label',t('color')+' '+(i+1));
      b.setAttribute('aria-pressed',String(i===draft.color));choices.append(b);
    });
    const form=el('form',{id:'settle'},input('name',t('name'),{required:'',maxlength:24,minlength:2,autocomplete:'off'}),
      input('holder',t('ruler'),{required:'',maxlength:24,minlength:2,autocomplete:'off'}),
      row(t('color'),choices),el('button',{type:'submit',class:'primary'},t('start')));
    form.onsubmit=e=>{
      e.preventDefault();
      sync({op:'found',name:draft.name.trim(),holder:draft.holder.trim(),color:draft.color,k});
    };
    return [note(t('choose')),line(t('land')+' '+land.length+'/37',t('arable')+' '+land.filter(r.farmable).length,
      t('forest')+' '+land.filter(n=>r.trees(null,n)).length),
      error?el('p',{class:'warning'},t(error)):form,btn(t('other'),()=>jump(suggest()),'wide'),
      small(t(endpoint?'serverInfo':'localInfo')),!endpoint&&w.players.length?switcher():null];
  }
  function production(type,n) {
    const {input,output}=r.recipes[type];
    if(!Object.keys(output).length)return '';
    return (Object.keys(input).length?bundle(input)+' → ':'')+bundle(r.yieldOf(me,n,type,w.time));
  }
  function status(n,s){
    if(!s.on)return t('paused');
    if(!r.has(me,r.recipes[s.type].input))return t('blocked');
    const out=r.yieldOf(me,n,s.type,w.time);
    return t(Object.entries(out).some(([id,v])=>me.stock[id]+v>r.capacity(me))?'full':'active');
  }
  function staffing(n,s) {
    return row(el('div',null,el('b',null,t(s.type)),' ',coord(n),small(status(n,s)+' · '+production(s.type,n))),
      btn(t(s.on?'stop':'assign'),()=>sync({op:'work',k:n,on:!s.on})));
  }
  function order(type) {
    const error=r.reason(w,me,k,type),spec=r.recipes[type];
    const tool=me.stock.tools&&spec.seconds>=40;
    const bill={...r.cost(me,type)};
    if(tool)bill.tools=1;
    const bonus={house:'+4 '+t('homes'),barn:'+160 '+t('capacity'),gather:'+3 '+t('wood')+' · +2 '+t('stone')+' · +3 '+t('food'),
      fell:'+'+Math.ceil(r.trees(me,k)*16)+' '+t('wood'),market:t('exchange'),shrine:t('rank3')};
    const action=btn([miniature(type),row(el('b',null,t(type)),(tool?Math.ceil(spec.seconds*.6):spec.seconds)+(lang==='en'?' s':' с')),
      block('bill',Object.entries(bill).map(([id,n])=>el('span',{title:t(id)+' × '+n,class:me.stock[id]<n?'shortage':''},paintings.includes(id)?picture(id):'◉',el('b',null,n),el('span',{class:'sr'},t(id))))),small(production(type,k)?'⏱ '+production(type,k):bonus[type]||''),error?small(t(error)):null],
      ()=>sync({op:'build',k,type}),'order');
    action.dataset.type=type;action.disabled=!!error;return action;
  }
  function freeSite() {
    const vacant=me.land.filter(n=>!me.sites[n]&&!me.queue.some(j=>j.k===n));
    const options=vacant.filter(n=>!['needRoad','reserved'].includes(r.reason(w,me,n,'road')));
    const best=options.find(n=>n!==k&&r.farmable(n))??options.find(n=>n!==k)??options[0];
    if(best!=null)jump(best);else notify(t('needRoad'));
  }
  function estate() {
    const owner=r.domain(w,k),site=me.sites[k],job=me.queue.find(j=>j.k===k);
    if(job)return [heading(t('queue')),jobRow(job),btn(t('freeSite'),freeSite,'primary wide')];
    if(owner!==me)return [owner?btn(owner.name,()=>api.title('estate-'+owner.id),'wide'):r.soil(k)?order('claim'):note(t('water')),home()];
    if(site) {
      const hall=site.type==='hall';
      return [report&&hall?row(note(t('away')+' · '+report),btn('×',()=>{report='';render();})):null,
        hall?row(el('strong',null,me.holder),btn(t('rank'+me.rank),()=>api.title('estate-'+me.id),'loc')):heading(t(site.type)),
        hall?note(t(!r.count(me,'bakery')&&!me.queue.some(j=>j.type==='bakery')?'first':'roadHint')):null,
        !hall&&production(site.type,k)?staffing(k,site):null,
        btn(t('freeSite'),freeSite,'primary wide'),
        hall?line(t('land')+' '+me.land.length+'/'+(37+me.people),t('homes')+' '+me.people+'/'+r.beds(me)):null,
        hall?stock():null,hall?order('gather'):order('remove')];
    }
    const options=Object.keys(r.recipes).filter(type=>!['gather','remove','claim'].includes(type));
    const orders=options.map(order).sort((a,b)=>Number(a.disabled)-Number(b.disabled));
    return [heading(t('build')),note(t('roadHint')),small(t('time')),r.trees(me,k)?small(t('clearing')):null,orders];
  }
  function stock(){return [heading(t('Запаси')),el('div',{class:'stock'},Object.entries(me.stock).map(([id,n])=>row(t(id),el('b',null,n)))),small(t('capacity')+' · '+r.capacity(me))];}
  const home=()=>btn('⌂ '+me.name,()=>jump(me.seat),'wide');
  const timer=end=>el('time',{'data-end':end});
  const jobRow=j=>row(coord(j.k),t(j.type),timer(j.end));
  function tasks(){
    const workers=Object.entries(me.sites).filter(([n,s])=>s.type!=='hall'&&production(s.type,+n));
    return [heading(t('queue')+' · '+me.queue.length+'/8'),me.queue.length?me.queue.map(jobRow):small(t('empty')),
      me.queue.length?btn(t('cancel'),()=>sync({op:'cancel',k:me.queue.at(-1).k}),'wide'):null,
      heading(t('Люди')+' · '+r.free(me)+' '+t('idle')),workers.map(([n,s])=>staffing(+n,s)),stock(),
      heading(t('Літопис')),me.log.map(e=>el('div',{class:'entry'},small(date(e.time)),describe(e)))];
  }
  function market(){
    const select=el('select',{id:'item'},Object.keys(r.goods).map(id=>el('option',{value:id},t(id)+' · '+me.stock[id])));
    select.value=draft.item;
    select.onchange=()=>{draft.item=select.value;draft.price=r.goods[draft.item];render();};
    const lots=w.orders.filter(o=>o.item===draft.item);
    const base=r.goods[draft.item], trade=op=>sync({op,item:draft.item,amount:draft.amount,price:draft.price});
    return [heading(t('merchant')),select,row(input('amount',t('amount'),{type:'number',min:1,max:100}),input('price',t('price'),{type:'number',min:1,max:base*3})),
      row(btn(t('import')+' · '+base*3+' ◉',()=>trade('import')),btn(t('export')+' · '+Math.floor(base/2)+' ◉',()=>trade('export'))),
      small(t('price')+' · '+t('coin')+' '+me.stock.coin),
      heading(t('exchange')+' · '+r.region(me.seat)),
      r.count(me,'market')?btn(t('sell'),()=>trade('sell'),'primary wide'):note(t('needMarket')),
      lots.length?lots.map(o=>row(el('span',null,o.amount+' '+t(o.item),small(r.player(w,o.seller).name+' · '+o.price*o.amount+' ◉')),
        btn(t(o.seller===me.id?'withdraw':'import'),()=>sync({op:'trade',order:o.id})))):small(t('empty'))];
  }
  function switcher(){
    return [heading(t('switch')),w.players.filter(p=>p.id!==w.me).map(p=>btn(p.name,()=>sync({op:'switch',id:p.id}),'wide')),
      me?btn(t('new'),()=>sync({op:'switch',id:0}),'wide'):null];
  }
  function court(){
    const other=w.players.filter(p=>p.id!==me.id);
    const vassals=other.filter(p=>p.liege===me.id);
    return [heading(t('rank'+me.rank)+' · '+me.holder),note(t('politics')),
      me.liege||me.pledge?btn(t('release')+' · '+r.player(w,me.liege||me.pledge).name,()=>sync({op:'release'}),'wide'):null,
      me.liege&&r.player(w,me.liege).rank<3?btn(t(me.vote?'unvote':'vote'),()=>sync({op:'vote',yes:!me.vote}),'wide'):null,
      me.rank<3?[small(t('rankReq')),small(t('votes')+' '+vassals.filter(p=>p.vote).length+'/'+vassals.length),btn(t('promote'),()=>sync({op:'promote'}),'wide')]:null,
      heading(t('Володіння')+' · '+w.players.length),
      other.map(p=>row(el('div',null,btn(p.name,()=>api.title('estate-'+p.id),'loc'),small(t('rank'+p.rank)+' · '+p.people)),
        p.pledge===me.id?btn(t('accept'),()=>sync({op:'accept',target:p.id})):
        !me.liege&&!me.pledge&&p.liege!==me.id?btn(t('pledge'),()=>sync({op:'pledge',target:p.id})):null)),
      endpoint?small(t('serverInfo')):switcher()];
  }
  function guide(){
    const paths=[['land','buildings','resources'],['units','tasks','production'],['resources','market','funds'],['estate','court','district']];
    const link=id=>btn([symbols[id]||'✥',small(t(id))],()=>{
      if(['land','estate','district'].includes(id))jump(me.seat);
      else showSection(id==='production'?'buildings':id);
    });
    return [me?[heading(t('links')),block('paths',paths.map(path=>row(link(path[0]),'→',link(path[1]),'→',link(path[2]))))]:null,
      note(t('first')),note(t('roadHint')),note(t('daily')),note(t('craft')),heading(t('time')),
      Object.entries(r.recipes).filter(([,v])=>Object.keys(v.output).length).map(([id,v])=>row(t(id),small((bundle(v.input)||'')+' → '+bundle(v.output)))),
      note(t('politics')),small(t(endpoint?'serverInfo':'localInfo'))];
  }
  const register=$('register'),events=$('events');
  const sections=['funds','units','buildings','resources'];
  const symbols={funds:'◉',units:'♟',buildings:'♜',resources:'▦',tasks:'⚙',court:'♛',market:'⚖',guide:'❖',estate:'⌂',mapView:'✥',site:'⚑',manage:'♜'};
  const paintings=['lady','reeve','farmer','baker','wood','stone','grain','food','planks','ore','iron','tools','hall','barn','bakery','field'];
  function picture(id){
    const i=paintings.indexOf(id);
    return el('span',{class:'painting','aria-hidden':'true',style:'--col:'+(i%4)+';--line:'+Math.floor(i/4)});
  }
  const portrait=()=>picture(me&&me.color%2?'lady':'reeve');
  const workerArt=type=>picture(type==='bakery'?'baker':'farmer');
  let section='',filter='all',worker=null,feed=true;
  const block=(cls,...kids)=>el('div',{class:cls},kids);
  const badge=(id,value)=>block('metric',small(t(id)),el('strong',null,value));
  const ribbon=(...items)=>block('ribbon',items);
  const tabsFor=(names,active,fn)=>block('subtabs',names.map(id=>btn(t(id),()=>fn(id),active===id?'chosen':'')));
  const crest=()=>el('span',{class:'arms',style:'background-color:'+r.colors[me.color],'aria-hidden':'true'},'♜');
  function recent(){
    return me.log.slice(0,12).map(e=>{
      const n=e.event==='finished'?e.args[1]:e.event==='founded'?me.seat:null;
      const body=[e.event==='finished'?miniature(e.args[0]):portrait(),small(date(e.time)),describe(e)];
      return n!=null?btn(body,()=>jump(n),'event'):block('event',body);
    });
  }
  function mapOnly(){
    hide();api.closeTitle();
    $('map').focus({preventScroll:true});
  }
  function showSection(name){
    if(!me)return;
    api.closeTitle();survey(false);panel.hidden=true;
    section=name;filter=name==='resources'?'available':'all';worker=null;
    register.hidden=false;register.scrollTop=0;render();
  }
  function finances(){
    const list=me.statement||[];
    const total=sign=>list.reduce((n,e)=>n+(Math.sign(e.amount)===sign?e.amount:0),0);
    return [ribbon(badge('coin',me.stock.coin),badge('incoming','+'+total(1)),badge('outgoing',total(-1))),
      row(t('nextDay'),el('b',null,'+'+(me.people-(me.liege?Math.floor(me.people/5):0))+' ◉')),
      heading(t('statement')),list.length?list.map(e=>row(el('div',null,t(e.event),small(date(e.time))),
        el('b',{class:e.amount>0?'gain':'loss'},(e.amount>0?'+':'')+e.amount+' ◉'))):note(t('empty'))];
  }
  function workforce(){
    const crew=Object.entries(me.sites).filter(([,s])=>Object.keys(r.recipes[s.type]?.output||{}).length);
    const target=crew.find(([n])=>n===worker);
    if(target){
      const [n,s]=target;
      return [btn('‹ '+t('units'),()=>showSection('units')),block('profile',block('triptych',picture('reeve'),workerArt(s.type),miniature(s.type)),heading(t(s.type)),code(+n)),
        ribbon(badge('workplaces',s.on?'1/1':'0/1'),badge('production',production(s.type,+n))),
        staffing(+n,s),btn(t('locate'),()=>jump(+n),'primary wide')];
    }
    return [ribbon(badge('units',me.people),badge('idle',r.free(me)),badge('homes',r.beds(me)),badge('hour',Math.ceil(me.people/3))),
      row(portrait(),el('div',null,me.holder,small(t('rank'+me.rank))),btn(t('court'),()=>open('court'))),
      heading(t('workplaces')),crew.map(([n,s])=>row(btn([workerArt(s.type),t(s.type)],()=>{worker=n;render();},'loc'),coord(+n),status(+n,s),
        btn(t(s.on?'stop':'assign'),()=>sync({op:'work',k:+n,on:!s.on})))),
      !crew.length?note(t('first')):null,heading(t('queue')),me.queue.length?me.queue.map(jobRow):small(t('empty')),
      btn(t('freeSite'),freeSite,'wide')];
  }
  function buildings(){
    const list=Object.entries(me.sites).sort(([a],[b])=>r.distance(+a,me.seat)-r.distance(+b,me.seat));
    const types=[...new Set(list.map(([,s])=>s.type))];
    if(!types.includes(filter))filter='all';
    return [ribbon(badge('land',me.land.length),badge('buildings',list.length),badge('homes',me.people+'/'+r.beds(me)),badge('capacity',r.capacity(me))),
      block('gallery',['all',...types].map(id=>btn([id==='all'?'✥':miniature(id),small(t(id)),id==='all'?list.length:r.count(me,id)],()=>{filter=id;render();},id===filter?'chosen':''))),
      row(t('buildings'),t('distance')),list.filter(([,s])=>filter==='all'||filter===s.type).map(([n,s])=>
        row(btn([miniature(s.type),t(s.type)],()=>jump(+n),'loc'),coord(+n),small(s.type!=='hall'&&production(s.type,+n)?status(+n,s):''),r.distance(+n,me.seat))),
      btn(t('freeSite'),freeSite,'primary wide')];
  }
  function resources(){
    const items=Object.keys(r.goods);
    const trade=id=>{draft.item=id;draft.price=r.goods[id];draft.amount=1;showSection('market');};
    return [ribbon(badge('coin',me.stock.coin),badge('capacity',r.capacity(me)),badge('listedGoods',w.orders.length)),
      block('gallery',items.filter(id=>me.stock[id]).map(id=>btn([picture(id),small(t(id)),me.stock[id]],()=>trade(id)))),
      tabsFor(['available','missing','listedGoods'],filter,id=>{filter=id;render();}),
      filter==='listedGoods'?el('table',{class:'offers'},
        el('thead',null,el('tr',null,['resources','supply','price','market'].map(key=>el('th',{scope:'col'},t(key))))),
        el('tbody',null,items.map(id=>{
        const lots=w.orders.filter(o=>o.item===id);
        return el('tr',null,el('th',{scope:'row'},picture(id),t(id)),el('td',null,lots.reduce((n,o)=>n+o.amount,0)),
          el('td',null,lots.length?Math.min(...lots.map(o=>o.price))+' ◉':'—'),el('td',null,btn(t('market'),()=>trade(id))));
      }))):items.filter(id=>!!me.stock[id]===(filter==='available')).map(id=>row(el('span',null,picture(id),t(id)),el('meter',{min:0,max:r.capacity(me),value:me.stock[id]}),me.stock[id],btn(t('market'),()=>trade(id)))),
      btn(t('exchange'),()=>showSection('market'),'wide')];
  }
  function office(){
    const amounts=[me.stock.coin,me.people,Object.keys(me.sites).length,Object.keys(r.goods).filter(i=>me.stock[i]).length];
    const content=({funds:finances,units:workforce,buildings,resources,market,tasks,court,guide})[section]();
    const menu=block('menu',block('heraldry',crest(),portrait()),el('h2',null,me.name),small(t('district')+' '+r.region(me.seat)+' · '+code(me.seat)),
      sections.map((id,i)=>btn([symbols[id]+'  '+t(id),el('b',null,amounts[i])],()=>showSection(id),id===section?'chosen':'')),
      heading(me.holder),small(t('rank'+me.rank)),btn(t('locate'),()=>jump(me.seat)));
    register.replaceChildren(block('desk',row(btn('‹ '+t('mapView'),mapOnly),t('manage')+'  /  '+me.name+'  /  '+t(section)),
      menu,block('records',el('h2',null,t(section)),content),block('journal',heading(t('history')),recent())));
  }
  function navigation(){
    const identity=$('dynasty');
    identity.replaceChildren(...(me?[btn([portrait(),crest()],()=>showSection('units'),'identity')]:[picture('lady')]));
    if(me)identity.firstChild.setAttribute('aria-label',me.holder);
    const ids=me?['mapView','estate','manage','tasks','market','court','guide']:['mapView','site','guide'];
    const current=section?(sections.includes(section)?'manage':section):panel.hidden?'mapView':!me&&tab==='estate'?'site':tab;
    $('tabs').replaceChildren(...ids.map(id=>{
      const b=btn([el('span',{'aria-hidden':'true'},symbols[id]),el('span',null,t(id)),id==='tasks'&&me.queue.length?' '+me.queue.length:''],
        ()=>id==='mapView'?mapOnly():id==='manage'?showSection('funds'):open(id==='site'?'estate':id),current===id?'current':'');
      b.title=t(id);return b;
    }));
    events.hidden=!me||!panel.hidden||!register.hidden||!$('title-page').hidden;
    if(me)events.replaceChildren(btn((feed?'▾ ':'▸ ')+t('history'),()=>{feed=!feed;navigation();},'toggle'),...(feed?recent():[]));
  }

  function miniature(type){
    if(paintings.includes(type))return picture(type);
    const index=holdingTypes.indexOf(type);
    if(index>=0)return el('span',{class:'painting holding','aria-hidden':'true',style:'--col:'+(index%4)+';--line:'+Math.floor(index/4)});
    const tile=el('canvas',{width:120,height:120,'aria-hidden':'true'});
    const g=tile.getContext('2d'),[x,y]=Hex.center(...r.coords(me.seat));
    g.setTransform(82,0,0,82,60-x*82,65-y*82);
    paintRealm(g,82,w,r,null,api.hex,api.edgePath,{type,k:me.seat,color:r.colors[me.color]});
    return tile;
  }
  function render(preserve=false) {
    if(!w)return;
    if(k==null)k=me?.seat??suggest();
    const old=panel.scrollTop;
    if(!me){section='';register.hidden=true;if(tab!=='guide')tab='estate';}
    navigation();
    ledger.hidden=!me;
    if(me)ledger.replaceChildren(btn('⌂ '+me.name,()=>jump(me.seat)),...['food','wood','stone','coin'].map(id=>el('span',null,t(id)+' ',el('b',null,me.stock[id]))),
      el('span',null,t('idle')+' '+r.free(me)+'/'+me.people),el('span',null,t('season'+r.season(w.time))),
      el('span',null,t('next')+' ',timer(w.time-w.time%r.tick+r.tick)),...(me.queue[0]?[btn([t(me.queue[0].type)+' ',timer(me.queue[0].end)],()=>open('tasks'))]:[]));
    if(section){office();updateTimers();return;}
    if(panel.hidden||k==null)return;
    if(!inspector.hidden)facts();
    const title=tab==='estate'?(me?.name||t('site')):t(tab);
    const content=tab==='guide'?guide():!me?founding():({tasks,estate,market,court})[tab]();
    const head=el('div',{class:'head'},row(el('h2',null,title),btn('×',hide,'close')));
    if(tab==='estate')head.append(row(btn(code(k)+' · '+AtlasI18n.materialLabel(api.ground.read(...r.coords(k)).surface),()=>jump(k),'loc'),
      btn(t('details'),expand,'inspect')));
    if(tab==='estate'&&k===(me?.seat??k))head.append(block('views',
      btn(t('cityView'),()=>{if(me)hide();else collapse();api.panorama(k,!me);}),
      btn(t('overviewLand'),()=>{collapse();jump(k);})));
    const body=el('div',{class:'body'},me&&tab==='estate'?block('actions',
      btn('♜ '+t('buildings'),()=>showSection('buildings')),btn('♟ '+t('units'),()=>showSection('units')),btn('▦ '+t('resources'),()=>showSection('resources'))):null,content);
    panel.replaceChildren(head,body);
    panel.scrollTop=preserve?old:0;
    updateTimers();
  }
  function updateTimers(){
    $('today').textContent=new Date(now()).toLocaleDateString(lang,{day:'numeric',month:'long',year:'numeric'});
    $('clock').textContent=new Date(now()).toLocaleTimeString(lang,{hour12:false});
    for(const node of document.querySelectorAll('time[data-end]')) {
      const n=Math.max(0,Math.ceil((+node.dataset.end-now())/1000));
      node.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
    }
  }
  async function start(target,title) {
    $('mode').textContent=t(endpoint?'online':'local');
    if(!await sync()) {$('tabs').append(btn('↻',()=>location.reload()));return;}
    initial=false;
    const requested=new URL(location.href).searchParams.get('view');
    $('close').textContent='← '+t('backMap');
    if(target){k=r.key(...target);if(title)inspector.hidden=true;else if(new URL(location.href).searchParams.has('zoom'))selected(k);else jump(k);}
    else if(title&&WORLD_TITLES.titles.some(p=>String(p.id)===title)){k=me?.seat??suggest();render();}
    else jump(me?.seat??suggest());
    if(title&&w.players.some(p=>'estate-'+p.id===title))api.title(title);
    if(!title&&k!=null&&requested==='land')expand();
    else if(me&&!title&&sections.includes(requested))showSection(requested);
    else if(!title&&!target){
      if(me)hide();
      api.panorama(k,!me);
    }
    updateTimers();
    let lastPoll=Date.now();
    setInterval(()=>{
      if(document.hidden)return;
      updateTimers();
      if(!locked&&Date.now()-lastPoll>=900&&(Date.now()-lastPoll>=30000||me?.queue[0]?.end<=now()||Math.floor(now()/r.tick)>Math.floor(w.time/r.tick))) {
        lastPoll=Date.now();sync();
      }
    },1000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
    window.addEventListener('storage',e=>{if(!endpoint&&e.key===saveKey)sync();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&section)mapOnly();else if(e.key==='Escape'&&!panel.hidden){if(inspector.hidden)hide();else collapse();}});
  }
  function inspect(){
    if(!w||k==null)return;
    survey(true);facts();$('survey').scrollTop=0;
  }
  return {start,selected,hide,collapse,inspect,clear(){k=null;hide();},
    draw(g,s){if(w)paintRealm(g,s,w,r,preview?{...preview,center:k}:null,api.hex,api.edgePath,null,city,holdings);}};
}
