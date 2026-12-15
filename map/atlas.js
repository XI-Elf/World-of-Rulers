'use strict';
(() => {
  let game;
  const MAX_ZOOM=650;
  const $=id=>document.getElementById(id);
  const {t,locale,language,switchLanguage,materialLabel}=AtlasI18n;
  const {W,H}=World, {SQ,center,pick,inside,code,parse}=Hex;
  const MX=SQ*(W+.5), MY=(H-1)*1.5+2;
  const names=[t('Океанічна безодня'),t('Відкрите море'),t('Мілководдя'),t('Узбережжя'),t('Рівнина'),t('Ліс'),t('Пагорби'),t('Гори'),t('Високогір’я'),t('Посушливі землі'),t('Болота'),t('Холодний степ')];
  const moistureNames=[t('суха'),t('помірна'),t('волога'),t('дуже волога')];
  const terrain=['#304e61','#497386','#759d9e','#c8ba89','#afb286','#687950','#aa9976','#86776a','#dad6bc','#baa274','#718978','#a3ad9f'];
  const relief=['#273e58','#416581','#678f9d','#ddd5a0','#c4c795','#b3bb8c','#a69469','#887465','#e6e0cf','#c4c795','#c4c795','#b3bb8c'];
  const palettes={terrain,relief}, rgb={};
  for(const [id, colors] of Object.entries(palettes)) rgb[id]=colors.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
  const cv=$('map'), ctx=cv.getContext('2d',{alpha:false}), mini=$('mini').firstElementChild, mc=mini.getContext('2d');
  const tiles=new Uint16Array(W*H), stream=new Uint8Array(W*H), bed=new Int16Array(W*H), pictures={};
  let layer='terrain',selected=null,scale=1,ox=0,oy=0,vw=0,vh=0,px=1,frame=0,ready=false;
  let showGrid=false, ground=null, material=null, painter=null, pendingPaint=[], paintTimer=0;
  const painted=new Image(), detailCache=new Map(), BLOCK=30, PIXELS=156, LIMIT=54;
  painted.onload=()=>queue();
  painted.src='./painted.png';
  function paintedReady(){return painted.complete&&painted.naturalWidth>0}
  function paintDetail(key, bx, by){
    const art=document.createElement('canvas');art.width=art.height=PIXELS;
    const d=art.getContext('2d'), img=d.createImageData(PIXELS,PIXELS);
    for(let y=0;y<PIXELS;y++)for(let x=0;x<PIXELS;x++){
      const i=(y*PIXELS+x)*4, wx=bx*BLOCK+(x+.5)*BLOCK/PIXELS, wy=by*BLOCK+(y+.5)*BLOCK/PIXELS;
      if((cell(...pick(wx,wy))&15)<3)continue;
      const rgb=painter.sample(wx,wy,true);
      img.data[i]=rgb>>16;img.data[i+1]=rgb>>8&255;img.data[i+2]=rgb&255;img.data[i+3]=255;
    }
    d.putImageData(img,0,0);
    if(detailCache.size>=LIMIT)detailCache.delete(detailCache.keys().next().value);
    detailCache.set(key,art);queue();
  }
  function schedulePaint(){
    if(paintTimer||!pendingPaint.length)return;
    paintTimer=setTimeout(()=>{
      paintTimer=0;
      const next=pendingPaint.shift();
      if(layer==='terrain'&&scale>=8&&next&&!detailCache.has(next[0])){
        if(!painter)painter=Cartography.create(World,Hex,tiles,ground,Ground.pigments);
        paintDetail(...next);
      }
      if(pendingPaint.length) schedulePaint();
    },16);
  }
  function detailedLayer(){
    pendingPaint=[];
    if(layer!=='terrain'||scale<Math.max(8,Math.sqrt(vw*vh/(BLOCK*BLOCK*30))))return;
    const left=Math.max(0,Math.floor(-ox/(scale*BLOCK)));
    const right=Math.min(Math.ceil(MX/BLOCK)-1,Math.floor((vw-ox)/(scale*BLOCK)));
    const top=Math.max(0,Math.floor(-oy/(scale*BLOCK)));
    const bottom=Math.min(Math.ceil(MY/BLOCK)-1,Math.floor((vh-oy)/(scale*BLOCK)));
    // Render only blocks that touch dry land. Ocean keeps the existing paint.
    for(let by=top;by<=bottom;by++)for(let bx=left;bx<=right;bx++){
      if(!blockHasLand(bx,by))continue;
      const key=by*100+bx, picture=detailCache.get(key);
      if(picture){detailCache.delete(key);detailCache.set(key,picture);ctx.drawImage(picture,bx*BLOCK,by*BLOCK,BLOCK,BLOCK)}
      else pendingPaint.push([key,bx,by]);
    }
    const x=(vw/2-ox)/(scale*BLOCK),y=(vh/2-oy)/(scale*BLOCK);
    pendingPaint.sort((a,b)=>(a[1]+.5-x)**2+(a[2]+.5-y)**2-((b[1]+.5-x)**2+(b[2]+.5-y)**2));
    schedulePaint();
  }
  const groundBlocks=new Map();
  function blockHasLand(bx,by){
    const key=by*100+bx;
    if(groundBlocks.has(key))return groundBlocks.get(key);
    const c0=Math.max(0,Math.floor(bx*BLOCK/SQ)-2),c1=Math.min(W-1,Math.ceil((bx+1)*BLOCK/SQ)+1);
    const r0=Math.max(0,Math.floor(by*BLOCK/1.5)-2),r1=Math.min(H-1,Math.ceil((by+1)*BLOCK/1.5)+1);
    for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)if((cell(c,r)&15)>=3){groundBlocks.set(key,true);return true}
    groundBlocks.set(key,false);return false;
  }
  const bounds=(n,a,b)=>Math.max(a,Math.min(b,n));
  const cell=(c,r)=>inside(c,r)?tiles[r*W+c]:0;
  const h=(v)=>(v>>4)&63;
  function paper(x,y,step,seed){
    const c=Math.floor(x/step),r=Math.floor(y/step),a=x/step-c,b=y/step-r;
    const u=a*a*(3-2*a),v=b*b*(3-2*b);
    return (1-v)*((1-u)*World.hash(c,r,seed)+u*World.hash(c+1,r,seed))+
      v*((1-u)*World.hash(c,r+1,seed)+u*World.hash(c+1,r+1,seed));
  }
  function pigment(c,r,mode) {
    const v=cell(c,r), b=v&15, z=h(v);
    const band=mode==='relief'&&b>=3?(z<18?3:z<21?4:z<24?5:z<29?6:z<40?7:8):b;
    const slope=(h(cell(c+1,r+1))-h(cell(c-1,r-1)));
    const grain=(World.hash(c,r,77)-.5)*6+(paper(c,r,8,15)-.5)*15+(paper(c,r,27,40)-.5)*17;
    const tone=b<3?(z-8)*.78+grain*.42:bounds(slope*4.5,-28,26)+(z-21)*.46+grain;
    return [rgb[mode][band],tone];
  }
  const channels=new WeakMap();
  function channel(branch){
    if(channels.has(branch))return channels.get(branch);
    const points=branch.cells.map(i=>center(i%W,Math.floor(i/W)));
    const end=branch.cells.at(-1);
    if(branch.kind==='main'){
      const mouth=World.neighbors(end%W,Math.floor(end/W)).find(([c,r])=>(cell(c,r)&15)<3);
      if(mouth)points.push(center(...mouth));
    }
    const path=new Path2D();
    path.moveTo(...points[0]);
    for(let i=1;i<points.length;i++){
      const a=points[Math.max(0,i-2)],b=points[i-1],c=points[i],d=points[Math.min(points.length-1,i+1)];
      const bend=(World.hash(branch.cells[i-1],i,413)-.5)*.19;
      const dx=(b[1]-c[1])*bend,dy=(c[0]-b[0])*bend;
      path.bezierCurveTo(b[0]+(c[0]-a[0])/6+dx,b[1]+(c[1]-a[1])/6+dy,
        c[0]-(d[0]-b[0])/6+dx,c[1]-(d[1]-b[1])/6+dy,c[0],c[1]);
    }
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const entry={path,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
    channels.set(branch,entry);return entry;
  }
  function rivers(g,width){
    g.save();g.lineJoin='round';g.lineCap='round';
    for(const branch of WORLD_RIVERS){
      const {path}=channel(branch),span=width*(branch.kind==='main'?1:.69);
      for(const [factor,tone] of [[.87,'#524538'],[.855,'#e0cb94'],[.82,'#668483'],[.8,'#a4c7c8'],[.72,'#689aac']]){
        g.lineWidth=span*factor;g.strokeStyle=tone;g.stroke(path);
      }
    }
    g.restore();
  }
  // World-anchored paper grain keeps magnified ground and water from looking flat.
  let paperTile;
  function grain(g,s,x,y,width,height){
    if(s<85)return;
    if(!paperTile){
      paperTile=document.createElement('canvas');paperTile.width=paperTile.height=384;
      const d=paperTile.getContext('2d'),pixels=d.createImageData(384,384);
      for(let i=0;i<pixels.data.length;i+=4){
        const v=World.hash(i%1536,i>>10,379);
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v<.5?25:253;
        pixels.data[i+3]=Math.abs(v-.5)*58;
      }
      d.putImageData(pixels,0,0);
    }
    g.save();g.globalAlpha=Math.min(1,(s-85)/170);
    const pattern=g.createPattern(paperTile,'repeat');
    pattern.setTransform(new DOMMatrix().scale(1/300));
    g.fillStyle=pattern;g.fillRect(-x/s,-y/s,width/s,height/s);g.restore();
  }
  function overview(mode) {
    if(mode==='terrain'&&paintedReady())return painted;
    if(pictures[mode])return pictures[mode];
    const art=document.createElement('canvas'); art.width=1250; art.height=Math.round(1250*MY/MX);
    const ac=art.getContext('2d'), im=ac.createImageData(art.width,art.height);
    for(let y=0;y<art.height;y++)for(let x=0;x<art.width;x++){
      const [c,r]=pick((x+.5)*MX/art.width,(y+.5)*MY/art.height);
      const [base,tone]=pigment(c,r,mode), j=(y*art.width+x)*4;
      im.data[j]=base[0]+tone; im.data[j+1]=base[1]+tone; im.data[j+2]=base[2]+tone; im.data[j+3]=255;
    }
    ac.putImageData(im,0,0);ac.scale(art.width/MX,art.height/MY);rivers(ac,1.07);return (pictures[mode]=art);
  }
  const vertices=Array.from({length:6},(_,i)=>{const a=Math.PI*(i/3-.5);return [Math.cos(a),Math.sin(a)]});
  function hex(g,x,y,r=1) {
    g.beginPath(); for(let i=0;i<6;i++){const [dx,dy]=vertices[i];g[i?'lineTo':'moveTo'](x+dx*r,y+dy*r)}g.closePath();
  }
  // A separate camera keeps the parcel centred even when the atlas is at world scale.
  function drawPlot(img){
    if(!selected||$('inspector').hidden)return;
    const plot=$('plot'),g=plot.getContext('2d'),size=plot.width;
    const [x,y]=center(...selected),s=size/2.15,left=size/2-s*x,top=size/2-s*y;
    g.setTransform(1,0,0,1,0,0);
    g.fillStyle='#162436';g.fillRect(0,0,size,size);
    g.setTransform(s,0,0,s,left,top);
    g.drawImage(img,0,0,MX,MY);
    material.draw(g,left,top,size,size,s);
    rivers(g,.72);
    material.drawRivers(g,WORLD_RIVERS,left,top,size,size,s,channel);
    grain(g,s,left,top,size,size);
    game?.draw(g,s);
    hex(g,x,y);
    g.strokeStyle='#241c14aa';g.lineWidth=7/s;g.stroke();
    g.strokeStyle='#ffe39a';g.lineWidth=3/s;g.stroke();
    const local=$('vicinity'),d=local.getContext('2d');
    d.setTransform(1,0,0,1,0,0);d.fillStyle='#193447';d.fillRect(0,0,400,400);
    d.setTransform(18,0,0,18,200-x*18,200-y*18);
    d.drawImage(img,0,0,MX,MY);rivers(d,.72);game?.draw(d,18);
    d.beginPath();d.arc(x,y,1.5,0,Math.PI*2);d.lineWidth=.14;d.strokeStyle='#fff9bc';d.stroke();
  }
  function draw(){
    frame=0;
    if(!ready||!vw||!vh) return;
    ctx.setTransform(px,0,0,px,0,0);ctx.fillStyle='#263c47';ctx.fillRect(0,0,vw,vh);
    ctx.translate(ox,oy);ctx.scale(scale,scale);
    const img=overview(layer);ctx.imageSmoothingEnabled=true;ctx.drawImage(img,0,0,MX,MY);
    detailedLayer();
    if(layer==='terrain'&&scale>=23&&material){
      const quality=material.draw(ctx,ox,oy,vw,vh,scale);
      cv.dataset.texturedHexes=quality.surfaces;
      cv.dataset.texturedWater=quality.water;
    }else{delete cv.dataset.texturedHexes;delete cv.dataset.texturedWater;}
    if(scale>=5&&(layer==='relief'||showGrid)) {
      const c0=Math.max(0,Math.floor(-ox/(scale*SQ))-2), c1=Math.min(W-1,Math.ceil((vw-ox)/(scale*SQ))+1);
      const r0=Math.max(0,Math.floor(-oy/(scale*1.5))-2), r1=Math.min(H-1,Math.ceil((vh-oy)/(scale*1.5))+1);
      if(layer==='relief')for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const [x,y]=center(c,r), [color,tone]=pigment(c,r,layer);
        ctx.fillStyle='rgb('+color.map(a=>bounds(Math.round(a+tone),0,255)).join(',')+')';
        hex(ctx,x,y,1.014);ctx.fill();
      }
      for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const [x,y]=center(c,r), b=cell(c,r)&15;
        if(showGrid){hex(ctx,x,y);ctx.strokeStyle=b<3?'#2035454c':'#332b224f';ctx.lineWidth=.8/scale;ctx.stroke()}
      }
    }
    if(scale>=5) rivers(ctx,.72);
    else if(layer==='terrain'&&paintedReady())rivers(ctx,Math.max(1.0,.62/scale));
    if(layer==='terrain'&&material&&scale>=28)cv.dataset.texturedRiver=material.drawRivers(ctx,WORLD_RIVERS,ox,oy,vw,vh,scale,channel);
    else delete cv.dataset.texturedRiver;
    grain(ctx,scale,ox,oy,vw,vh);
    if(scale<190)drawDomain();
    game?.draw(ctx,scale);
    if(selected&&scale<190) {
      const [x,y]=center(...selected);
      ctx.lineWidth=2.5/scale;ctx.strokeStyle='#fff2b0';
      if(scale>=5){hex(ctx,x,y);ctx.fillStyle='#fff1b02c';ctx.fill();ctx.stroke()}
      else {ctx.beginPath();ctx.arc(x,y,5/scale,0,Math.PI*2);ctx.stroke()}
    }
    drawMini(img);
    drawPlot(img);
    const loc=pick((vw/2-ox)/scale,(vh/2-oy)/scale);
    $('center-code').textContent=inside(...loc)?t('Центр ')+code(...loc):'1000 × 1000';
    $('magnify').value=100*Math.log(scale/fitScale())/Math.log(MAX_ZOOM/fitScale());
    $('scale-text').textContent=Math.max(1,Math.round(vw/(scale*SQ)))+t(' гексів завширшки');
    cv.dataset.scale=String(scale);
  }
  function drawMini(img){
    const w=mini.width, ht=mini.height;
    mc.drawImage(img,0,0,w,ht);
    const x=-ox/scale/MX*w,y=-oy/scale/MY*ht, ww=vw/scale/MX*w,hh=vh/scale/MY*ht;
    mc.strokeStyle='#fff2b2';mc.lineWidth=2;
    const l=bounds(x,1,w-1),t=bounds(y,1,ht-1),r=bounds(x+ww,1,w-1),b=bounds(y+hh,1,ht-1);
    mc.strokeRect(l,t,Math.max(2,r-l),Math.max(2,b-t));
  }
  function queue(){if(!frame) frame=requestAnimationFrame(draw)}
  function fitScale(){return Math.min(vw/MX,vh/MY)*.98}
  function limit(){
    const w=MX*scale,ht=MY*scale;
    ox=w<=vw?(vw-w)/2:bounds(ox,vw-w-vw*.40,vw*.40);
    oy=ht<=vh?(vh-ht)/2:bounds(oy,vh-ht-vh*.40,vh*.40);
  }
  function focus(x,y,next,vertical=.5){scale=next;ox=vw/2-x*scale;oy=vh*vertical-y*scale;limit();queue()}
  function fit(){focus(MX/2,MY/2,fitScale())}
  function cityScale(side=false){
    const mobile=vw<=690, room=vw-(side&&!mobile?360:0);
    return Math.max(58,Math.round(Math.min(room*.43,vh*(side&&mobile?.265:.49),MAX_ZOOM)));
  }
  function panorama(n,side=false){
    const mobile=vw<=690;
    focus(...center(n%W,Math.floor(n/W)),cityScale(side),mobile&&side?.25:.5);
    if(!mobile)ox+=side?176:Math.min(120,vw*.08);
    limit();queue();
  }
  function zoom(x,y,f){if(!ready)return;const s=bounds(scale*f,fitScale(),MAX_ZOOM);ox=x-(x-ox)*s/scale;oy=y-(y-oy)*s/scale;scale=s;limit();queue()}
  function resize(){
    const oldW=vw,oldH=vh,wasFit=oldW&&Math.abs(scale-fitScale())<.00001;
    const x=(oldW/2-ox)/scale,y=(oldH/2-oy)/scale;
    vw=cv.clientWidth;vh=cv.clientHeight;px=Math.min(devicePixelRatio||1,2);
    cv.width=Math.round(vw*px);cv.height=Math.round(vh*px);
    if(!oldW||wasFit)fit();else focus(x,y,Math.max(scale,fitScale()));
  }
  function remember(next){
    if(location.protocol!=='file:')history.replaceState(null,'',next);
  }
  function url(select){
    const u=new URL(location.href);
    if(!select)u.searchParams.delete('view');
    if(select){u.searchParams.set('hex',code(...select));}else {u.searchParams.delete('hex');u.searchParams.delete('zoom');}
    u.searchParams.set('lang',language);
    return u;
  }
  function surfaceAt(c,r){
    const specimen=ground?.read(c,r);
    return specimen?materialLabel(specimen.surface):names[cell(c,r)&15];
  }
  function select(c,r,{detail=false,record=true}={}){
    const data=World.tile(tiles,c,r);if(!data)return false;
    selected=[c,r];$('coords').value=code(c,r);$('search-error').hidden=true;$('coords').removeAttribute('aria-invalid');
    const index=r*W+c,fresh=!!stream[index];
    $('tile-title').textContent=fresh?materialLabel('river'):surfaceAt(c,r);
    $('tile-coords').textContent=code(c,r);
    $('elev-label').textContent=fresh?t('Висота русла'):data.biome<3?t('Глибина'):t('Висота');
    $('elev').textContent=(fresh?bed[index]:data.biome<3?Math.abs(data.elevation):data.elevation).toLocaleString(locale)+t(' м');
    $('moisture').textContent=data.biome<3?'—':moistureNames[data.moisture];
    const items=World.neighbors(c,r).map(([x,y])=>{const button=document.createElement('button');button.type='button';button.textContent=code(x,y);button.title=stream[y*W+x]?materialLabel('river'):surfaceAt(x,y);button.onclick=()=>{select(x,y,{detail:true});$('detail').focus({preventScroll:true})};return button});
    $('neighbors').replaceChildren(...items);
    const own=db?Titles.at(db,c,r):-1;setOwner(own);setDomain(own>=0?own:pageIndex);
    $('inspector').hidden=false;$('share').textContent=t('Посилання');
    if(game)game.selected(index);
    if(record){const u=url(selected);u.searchParams.delete('zoom');remember(u);}
    if(detail)focus(...center(c,r),Math.max(scale,20),matchMedia('(max-width:690px)').matches?.32:.5);
    queue();return true;
  }
  function clear(){selected=null;game?.clear();$('inspector').hidden=true;$('coords').value='';setDomain(pageIndex);remember(url(null));queue()}
  // Merge the static atlas registry with the player's current realm.
  let db=null, domain=null, pageIndex=-1;
  const page=$('title-page'), fmt=n=>Number(n).toLocaleString(locale);
  const SIDES=[[3,4],[0,1],[4,5],[5,0],[2,3],[1,2]];
  const corner=(x,y,i)=>{const a=Math.PI/180*(60*i-30);return [x+Math.cos(a),y+Math.sin(a)]};
  function edgePath(list,p=new Path2D(),k=1,dx=0,dy=0){
    for(let i=0;i<list.length;i+=3){
      const [x,y]=center(list[i],list[i+1]),[a,b]=SIDES[list[i+2]],[x0,y0]=corner(x,y,a),[x1,y1]=corner(x,y,b);
      p.moveTo((x0-dx)*k,(y0-dy)*k);p.lineTo((x1-dx)*k,(y1-dy)*k);
    }
    return p;
  }
  function setDomain(i){
    if(!db||i==null||i<0){domain=null;return}
    if(domain&&domain.index===i)return;
    const T=db.list[i],realm=Titles.realm(db,i),fill=new Path2D();
    for(const k of T.tiles){const [x,y]=center(k%W,Math.floor(k/W));for(let j=0;j<6;j++){const [px,py]=corner(x,y,j);fill[j?'lineTo':'moveTo'](px,py)}fill.closePath()}
    domain={index:i,fill,own:edgePath(Titles.edges(db,new Set(T.tiles))),realm:realm.length>T.tiles.length?edgePath(Titles.edges(db,new Set(realm))):null};
  }
  function drawDomain(){
    if(!domain)return;
    ctx.fillStyle='#fff2b024';ctx.fill(domain.fill);ctx.lineCap='round';
    if(domain.realm){ctx.setLineDash([4/scale,3/scale]);ctx.strokeStyle='#fff2b0c0';ctx.lineWidth=1.3/scale;ctx.stroke(domain.realm);ctx.setLineDash([])}
    ctx.strokeStyle='#fff2b0';ctx.lineWidth=2.2/scale;ctx.stroke(domain.own);
  }
  function el(tag,props,...kids){
    const e=document.createElement(tag);
    if(props)for(const k in props){if(k==='on')e.onclick=props.on;else if(k==='text')e.textContent=props.text;else e.setAttribute(k,props[k])}
    for(const c of kids.flat(Infinity))if(c!=null&&c!==false)e.append(c instanceof Node?c:String(c));
    return e;
  }
  const titleLink=i=>el('button',{type:'button',class:'link',on:()=>openTitle(i,true)},db.list[i].name);
  const refs=ids=>(Array.isArray(ids)?ids:[]).map(id=>db.byId.has(String(id))?db.byId.get(String(id)):null).filter(i=>i!=null);
  const joined=nodes=>nodes.flatMap((n,i)=>i?[', ',n]:[n]);
  const person=p=>typeof p==='string'?p:p&&p.name?(p.role?p.name+': '+p.role:p.name):null;
  function pairs(v){if(!v)return [];if(Array.isArray(v))return v.map(x=>Array.isArray(x)?x:[x.name??x.label,x.amount??x.count??x.value]);return Object.entries(v)}
  function facts(rows){
    rows=rows.filter(r=>r[1]!=null&&r[1]!==''&&!(Array.isArray(r[1])&&!r[1].length));
    return rows.length?el('dl',null,rows.map(([k,v])=>el('div',null,el('dt',null,k),el('dd',null,v)))):null;
  }
  function table(title,v){const p=pairs(v);return p.length?[el('h3',null,title),el('table',null,p.map(([k,n])=>el('tr',null,el('td',null,k),el('td',{class:'n'},typeof n==='number'?fmt(n):n))))]:null}
  function makeup(s){
    const rows=s.biomes.map((n,b)=>[b,n]).filter(r=>r[1]).sort((a,b)=>b[1]-a[1]);
    return el('table',null,rows.map(([b,n])=>el('tr',null,
      el('td',null,el('span',{class:'bar',style:'width:'+Math.max(2,Math.round(80*n/s.count))+'px;background:'+(terrain[b]||'#888')}),names[b]||'—'),
      el('td',{class:'n'},fmt(n)+' · '+Math.round(100*n/s.count)+'%'))));
  }
  function tree(node,me){
    const T=db.list[node.index],h=person(T.holder);
    return el('li',{class:node.index===me?'me':''},node.index===me?el('span',null,T.name):titleLink(node.index),h?el('span',{class:'muted'},' · '+h):null,
      node.children.length?el('ul',null,node.children.map(n=>tree(n,me))):null);
  }
  function domainCanvas(T){
    const b=T.stats.box,pc=Math.max(2,Math.round((b.c1-b.c0)*.12)),pr=Math.max(2,Math.round((b.r1-b.r0)*.12));
    const x0=SQ*(b.c0-pc),x1=SQ*(b.c1+pc+1.5),y0=1.5*(b.r0-pr),y1=1.5*(b.r1+pr)+2,w=320;
    const ht=Math.max(110,Math.min(240,Math.round(w*(y1-y0)/(x1-x0)))),k=Math.min(w/(x1-x0),ht/(y1-y0)),cx0=(x0+x1)/2-w/2/k,cy0=(y0+y1)/2-ht/2/k;
    const c=el('canvas',{title:t('Показати на карті')});c.width=w;c.height=ht;
    const g=c.getContext('2d'),img=g.createImageData(w,ht),realm=new Set(Titles.realm(db,T.index));
    for(let y=0;y<ht;y++)for(let x=0;x<w;x++){
      const [cc,rr]=pick(cx0+(x+.5)/k,cy0+(y+.5)/k),ok=inside(cc,rr),p=rgb.terrain[ok?cell(cc,rr)&15:0]||rgb.terrain[0];
      const f=!ok?.25:db.owner[rr*W+cc]===T.index?1:realm.has(rr*W+cc)?.7:.35,i=(y*w+x)*4;
      img.data[i]=p[0]*f+40*(1-f);img.data[i+1]=p[1]*f+43*(1-f);img.data[i+2]=p[2]*f+36*(1-f);img.data[i+3]=255;
    }
    g.putImageData(img,0,0);g.strokeStyle='#fff2b0';g.lineWidth=1.6;g.stroke(edgePath(Titles.edges(db,new Set(T.tiles)),new Path2D(),k,cx0,cy0));
    c.onclick=()=>showOnMap(T.index);return c;
  }
  function renderTitle(i){
    const T=db.list[i],s=T.stats,up=Titles.chain(db,i),vas=Titles.descendants(db,i),realm=vas.length?Titles.stats(db,Titles.realm(db,i)):null,n=db.list.length;
    const head=el('div',{class:'inspect-header'},el('span',{class:'eyebrow'},t('ТИТУЛ')),el('span',{class:'nav'},
      n>1?[el('button',{type:'button',title:t('Попередній титул'),'aria-label':t('Попередній титул'),on:()=>openTitle((i+n-1)%n,true)},'‹'),el('button',{type:'button',title:t('Наступний титул'),'aria-label':t('Наступний титул'),on:()=>openTitle((i+1)%n,true)},'›')]:null,
      el('button',{type:'button',class:'close','aria-label':t('Закрити сторінку титулу'),on:()=>{closeTitle();cv.focus({preventScroll:true})}},'×')));
    const parts=[head,el('h2',{id:'title-name'},T.name)];
    if(T.rank||T.founded)parts.push(el('p',{class:'sub'},[T.rank,T.founded?t('заснований ')+T.founded:null].filter(Boolean).join(' · ')));
    if(up.length)parts.push(el('p',{class:'sub'},up.flatMap((j,k)=>k?[' › ',titleLink(j)]:[titleLink(j)])));
    parts.push(facts([[t('Площа'),s.count?fmt(s.count)+t(' гекс.')+(s.water?' ('+fmt(s.land)+t(' суходолу)'):''):t('без землі')],[t('Разом з васалами'),realm?fmt(realm.count)+t(' гекс.'):null],
      [t('Населення'),T.population!=null?fmt(T.population):null],[t('Скарбниця'),T.treasury!=null?fmt(T.treasury):null],[t('Власник'),person(T.holder)],
      [t('Сюзерен'),up.length?titleLink(up[0]):null],[t('Союзники'),joined(refs(T.allies).map(titleLink))],[t('Торгівля з'),joined(refs(T.trade).map(titleLink))],[t('Межує з'),joined(s.neighbours.map(titleLink))]]));
    if(s.count)parts.push(el('h3',null,t('Володіння')),domainCanvas(T),
      el('div',{class:'tile-actions'},el('button',{type:'button',on:()=>showOnMap(i)},t('Показати на карті')),T.seat?el('button',{type:'button',on:()=>select(T.seat[0],T.seat[1],{detail:true})},t('Осідок ')+code(T.seat[0],T.seat[1])):null),
      facts([[t('Висоти'),s.elevation.min===s.elevation.max?fmt(s.elevation.min)+t(' м'):fmt(s.elevation.min)+' … '+fmt(s.elevation.max)+t(' м')],[t('Середня висота'),s.elevation.min===s.elevation.max?null:fmt(s.elevation.mean)+t(' м')],[t('Узбережжя'),s.coast?fmt(s.coast)+t(' гекс.'):null]]),
      el('h3',null,t('Місцевість')),makeup(s));
    if(up.length||vas.length)parts.push(el('h3',null,t('Ієрархія')),el('ul',{class:'tree'},tree(Titles.tree(db,i),i)));
    const mem=(Array.isArray(T.members)?T.members:[]).map(person).filter(Boolean);
    if(mem.length)parts.push(el('h3',null,t('Люди')),el('ul',null,mem.map(m=>el('li',null,m))));
    parts.push(table(t('Ремесла'),T.workers),table(t('Будівлі й угіддя'),T.buildings),table(t('Запаси'),T.stocks));
    const ch=Array.isArray(T.chronicle)?T.chronicle:[];
    if(ch.length)parts.push(el('h3',null,t('Літопис')),el('table',null,ch.map(e=>el('tr',null,el('td',{class:'muted'},e.date||''),el('td',null,e.text||String(e))))));
    page.replaceChildren(...parts.flat(Infinity).filter(Boolean));
  }
  function setOwner(i){
    $('owner').replaceChildren(db&&i>=0?titleLink(i):t('нічия земля'));
  }
  function titleUrl(i){const u=new URL(location.href);if(i>=0)u.searchParams.set('title',String(db.list[i].id));else u.searchParams.delete('title');return u}
  function openTitle(i,locate){
    if(!db||!db.list[i])return;
    game?.hide();$('events').hidden=true;pageIndex=i;renderTitle(i);page.hidden=false;page.scrollTop=0;
    setDomain(i);remember(titleUrl(i));
    if(locate&&db.list[i].stats.count&&!narrow())showOnMap(i);else queue();
  }
  function closeTitle(){
    if(page.hidden)return;
    page.hidden=true;pageIndex=-1;setDomain(selected&&db?Titles.at(db,...selected):-1);
    remember(titleUrl(-1));queue();
  }
  const narrow=()=>matchMedia('(max-width:690px)').matches;
  function showOnMap(i){
    const b=db.list[i].stats.box;if(!b)return;
    if(narrow())closeTitle();
    setDomain(i);
    const pw=page.hidden?0:page.offsetWidth+74,cx=SQ*(b.c0+b.c1+1.5)/2,cy=(1.5*b.r0+1.5*b.r1+2)/2;
    const s=bounds(Math.min((vw-pw)/(SQ*(b.c1-b.c0+1.5)),vh/(1.5*(b.r1-b.r0)+2))*.75,fitScale(),40);
    scale=s;ox=(vw-pw)/2-cx*s;oy=vh/2-cy*s;limit();queue();
  }
  page.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeTitle();cv.focus({preventScroll:true})}});
  function point(e){const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom(...point(e),Math.exp(-e.deltaY*(e.deltaMode===1?.045:.0019)))},{passive:false});
  const contacts=new Map();let gesture=null,skipTap=false;
  function frameInput(){
    const a=[...contacts.values()];if(!a.length)return null;
    if(a.length===1)return {x:a[0][0],y:a[0][1],spread:0};
    return {x:(a[0][0]+a[1][0])/2,y:(a[0][1]+a[1][1])/2,spread:Math.hypot(a[1][0]-a[0][0],a[1][1]-a[0][1])};
  }
  cv.addEventListener('pointerdown',e=>{
    if(!ready||e.button!==0)return;cv.focus({preventScroll:true});cv.setPointerCapture(e.pointerId);
    if(!contacts.size)skipTap=false;
    contacts.set(e.pointerId,point(e));if(contacts.size>1)skipTap=true;
    gesture={...frameInput(),ox,oy,scale};
  });
  cv.addEventListener('pointermove',e=>{
    if(!contacts.has(e.pointerId)||!gesture)return;
    contacts.set(e.pointerId,point(e));let p=frameInput();
    if(!skipTap&&Math.hypot(p.x-gesture.x,p.y-gesture.y)<5)return;
    skipTap=true;
    const s=gesture.spread>2?bounds(gesture.scale*p.spread/gesture.spread,fitScale(),MAX_ZOOM):gesture.scale;
    ox=p.x-(gesture.x-gesture.ox)*s/gesture.scale;oy=p.y-(gesture.y-gesture.oy)*s/gesture.scale;scale=s;limit();queue();
  });
  function pointerEnd(e,cancel){
    if(!contacts.has(e.pointerId))return;
    if(!cancel&&contacts.size===1&&!skipTap){
      const [x,y]=point(e);
      if(Math.hypot(x-gesture.x,y-gesture.y)<5){
        const cell=pick((x-ox)/scale,(y-oy)/scale);
        if(select(...cell)&&game)game.inspect();
      }
    }
    contacts.delete(e.pointerId);
    gesture=contacts.size?{...frameInput(),ox,oy,scale}:null;
  }
  cv.addEventListener('pointerup',e=>pointerEnd(e,false));cv.addEventListener('pointercancel',e=>pointerEnd(e,true));
  cv.addEventListener('lostpointercapture',e=>pointerEnd(e,true));
  cv.addEventListener('keydown',e=>{
    if(!ready)return;
    switch(e.key){
      case 'ArrowUp':oy+=65;break;case 'ArrowDown':oy-=65;break;case 'ArrowLeft':ox+=65;break;case 'ArrowRight':ox-=65;break;
      case 'Home':fit();break;case '+':case '=':zoom(vw/2,vh/2,1.6);break;case '-':zoom(vw/2,vh/2,1/1.6);break;
      case 'Enter':select(...pick((vw/2-ox)/scale,(vh/2-oy)/scale));break;case 'Escape':clear();break;
      default:return;
    }e.preventDefault();limit();queue();
  });
  $('mini').onclick=e=>{
    if(!ready)return;
    const r=mini.getBoundingClientRect(),x=e.detail?bounds((e.clientX-r.left)/r.width,0,1):.5,y=e.detail?bounds((e.clientY-r.top)/r.height,0,1):.5;
    focus(x*MX,y*MY,Math.max(scale,3));
  };
  $('search').onsubmit=e=>{
    e.preventDefault();if(!ready)return;const target=parse($('coords').value);
    if(target)select(...target,{detail:true});
    else {$('search-error').hidden=false;$('coords').setAttribute('aria-invalid','true');$('coords').focus()}
  };
  $('coords').oninput=()=>{$('search-error').hidden=true;$('coords').removeAttribute('aria-invalid')};
  $('atlas-language').onchange=e=>switchLanguage(e.target.value);
  for(const id of ['plot','vicinity']){
    const canvas=$(id);
    canvas.onclick=e=>{
      if(!selected)return;
      const rect=canvas.getBoundingClientRect(),span=id==='plot'?2.15:400/18;
      const [x,y]=center(...selected);
      const size=Math.min(rect.width,rect.height);
      const dx=(e.clientX-rect.left-rect.width/2)/size,dy=(e.clientY-rect.top-rect.height/2)/size;
      if(Math.max(Math.abs(dx),Math.abs(dy))>.5)return;
      const target=pick(x+span*dx,y+span*dy);
      if(inside(...target))select(...target,{detail:true});
    };
  }
  $('magnify').oninput=e=>zoom(vw/2,vh/2,fitScale()*(MAX_ZOOM/fitScale())**(+e.target.value/100)/scale);
  $('overview').onclick=()=>{game?.hide();closeTitle();fit()};$('plus').onclick=()=>zoom(vw/2,vh/2,1.6);$('minus').onclick=()=>zoom(vw/2,vh/2,1/1.6);
  $('detail').onclick=()=>{
    if(!selected)return;
    game?.hide();
    focus(...center(...selected),cityScale(),matchMedia('(max-width:690px)').matches?.32:.5);
    const u=url(selected);u.searchParams.set('zoom',String(scale));remember(u);
  };
  $('close').onclick=()=>{game?.collapse()};
  $('share').onclick=async()=>{
    if(!selected)return;
    const link=url(selected).href;
    try{await navigator.clipboard.writeText(link);$('share').textContent=t('Скопійовано');$('announce').textContent=t('Посилання скопійовано.')}
    catch{window.prompt('Посилання на гекс',link)}
  };
  function start(){
    try{
      if(WORLD_CHUNKS.length!==10)throw Error('Missing atlas data');
      WORLD_CHUNKS.forEach((s,i)=>tiles.set(World.decode(s,100000),i*100000));
      for(const river of WORLD_RIVERS) river.cells.forEach((i,k)=>{stream[i]=1;bed[i]=river.bed[k]});
      if(typeof Titles!=='undefined'){db=Titles.load(typeof WORLD_TITLES!=='undefined'?WORLD_TITLES:null,tiles);if(db.errors.length)console.warn('World of Rulers titles:',db.errors)}
      ground=Ground.create(World,tiles,stream);
      material=Ground.renderer(World,Hex,ground,queue);
      overview(layer);ready=true;resize();
      const query=new URL(location.href).searchParams,target=parse(query.get('hex'));
      if(target){
        select(...target,{detail:true,record:false});
        const zoomParam=Number(query.get('zoom'));
        if(zoomParam>=9&&zoomParam<=MAX_ZOOM)focus(...center(...target),zoomParam,matchMedia('(max-width:690px)').matches?.32:.5);
      }
      else focus(...center(406,475),Math.max(14,fitScale()));
      const owned=db&&db.byId.get(new URL(location.href).searchParams.get('title')||'');
      if(owned!=null)openTitle(owned,!target);
      game=mountGame({
        ground,queue,hex,el,edgePath,tiles,clear,closeTitle,panorama,
        survey(active){
          const u=new URL(location.href);
          if(active)u.searchParams.set('view','land');else u.searchParams.delete('view');
          remember(u);queue();
        },
        jump(k,move=true){
          closeTitle();
          const point=[k%W,Math.floor(k/W)];
          if(!selected||code(...point)!==code(...selected))select(...point);
          if(move){
            const [x,y]=center(...point),mobile=narrow()&&vh>350,pw=mobile?0:Math.min(vw*.4,370);
            const s=bounds(Math.min((vw-pw)/14,vh/(mobile?21:12)),15,58);
            focus(x,y,s,mobile?.26:.49);
            ox+=pw/2;limit();queue();
          }
        },
        titles(list){
          const old=pageIndex>=0?db.list[pageIndex].id:null;
          db=Titles.load({version:1,titles:[...WORLD_TITLES.titles,...list]},tiles);
          domain=null;
          const i=selected?Titles.at(db,...selected):-1;
          setOwner(i);
          if(old!=null&&db.byId.has(old)){pageIndex=db.byId.get(old);renderTitle(pageIndex);}
          setDomain(pageIndex>=0?pageIndex:i);
        },
        title(id){openTitle(db.byId.get(id),true);}
      });
      game.start(target,query.get('title'));
      $('loading').hidden=true;document.body.dataset.atlas='ready';
    }catch(e){console.error(e);$('loading').textContent=t('Не вдалося завантажити карту. Спробуй оновити сторінку.')}
  }
  new ResizeObserver(resize).observe(cv);requestAnimationFrame(()=>setTimeout(start,0));
})();
