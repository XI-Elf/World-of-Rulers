'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const {W,H}=World, {SQ,center,pick,inside,code,parse}=Hex;
  const MX=SQ*(W+.5), MY=(H-1)*1.5+2;
  const names=['Океанічна безодня','Відкрите море','Мілководдя','Узбережжя','Рівнина','Ліс','Пагорби','Гори','Високогір’я','Посушливі землі','Болота','Холодний степ'];
  const moistureNames=['суха','помірна','волога','дуже волога'];
  const terrain=['#304e61','#497386','#759d9e','#c8ba89','#afb286','#687950','#aa9976','#86776a','#dad6bc','#baa274','#718978','#a3ad9f'];
  const relief=['#273e58','#416581','#678f9d','#ddd5a0','#c4c795','#b3bb8c','#a69469','#887465','#e6e0cf','#c4c795','#c4c795','#b3bb8c'];
  const palettes={terrain,relief}, rgb={};
  for(const [id, colors] of Object.entries(palettes)) rgb[id]=colors.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
  const cv=$('map'), ctx=cv.getContext('2d',{alpha:false}), mini=$('mini').firstElementChild, mc=mini.getContext('2d');
  const tiles=new Uint16Array(W*H), stream=new Uint8Array(W*H), bed=new Int16Array(W*H), pictures={}, symbols={};
  let layer='terrain',selected=null,scale=1,ox=0,oy=0,vw=0,vh=0,px=1,frame=0,ready=false;
  let showGrid=true;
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
  function rivers(g,width) {
    g.lineJoin='round';g.lineCap='round';
    for(const branch of WORLD_RIVERS){
      g.beginPath();
      branch.cells.forEach((i,k)=>{
        const [x,y]=center(i%W,Math.floor(i/W));
        g[k?'lineTo':'moveTo'](x,y);
        if(k===branch.cells.length-1&&branch.kind==='main'){
          const mouth=World.neighbors(i%W,Math.floor(i/W)).find(([c,r])=>(cell(c,r)&15)<3);
          if(mouth){const [sx,sy]=center(...mouth);g.lineTo((x+sx)/2,(y+sy)/2)}
        }
      });
      g.lineWidth=width*(branch.kind==='main'?1:.69);g.strokeStyle='#3b748d';g.stroke();
    }
  }
  function overview(mode) {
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
  function symbol(b,variant) {
    const key=b*32+variant;if(symbols[key])return symbols[key];
    const stamp=document.createElement('canvas');stamp.width=stamp.height=100;
    const p=stamp.getContext('2d');p.translate(50,50);p.scale(49,49);
    hex(p,0,0);p.clip();
    for(let j=0;j<105;j++){
      const x=World.hash(j,variant,91)*1.7-.85,y=World.hash(variant,j,43)*2-1;
      p.fillStyle=j&1?'#f5efc828':'#352a212a';p.fillRect(x,y,.025+(j%5)*.014,.016);
    }
    const line=(pts,color,w)=>{p.strokeStyle=color;p.lineWidth=w;p.beginPath();pts.forEach(([x,y],i)=>p[i?'lineTo':'moveTo'](x,y));p.stroke()};
    if(b===5) {
      for(let j=0;j<2+(variant%6);j++){
        const x=World.hash(variant,j,19)*1.53-.765,y=World.hash(j,variant,12)*1.45-.65, a=.10+.1*World.hash(variant,j,104);
        line([[x+.17,y+.15],[x,y+.09]],'#31433680',.045);
        line([[x,y+.17],[x,y-.28]],'#383b27',.033);
        p.fillStyle=j%2?'#465c3e':'#5b6d43';p.strokeStyle='#364333';p.lineWidth=.018;
        p.beginPath();p.ellipse(x,y-.07,a,a*1.27,0,0,Math.PI*2);p.fill();p.stroke();
        line([[x-a*.64,y-.1],[x,y-a*1.2],[x+a*.66,y-.12]],'#b0b07675',.024);
      }
    } else if([6,7,8].includes(b)){
      for(let j=0;j<1+(variant%3);j++){
        const x=World.hash(variant,j,61)*1.25-.625,y=World.hash(j,variant,32)*1.25-.58,a=(b===6?.18:.28)+.11*World.hash(j,variant,21);
        p.fillStyle=b===8?'#f3edd3b9':'#d2c39b8d';p.beginPath();p.moveTo(x-a,y+a*.61);p.lineTo(x,y-a);p.lineTo(x+a*.7,y+a*.6);p.closePath();p.fill();
        p.fillStyle=b===8?'#77776d93':'#4d463b85';p.beginPath();p.moveTo(x,y-a);p.lineTo(x+a*.26,y+a*.4);p.lineTo(x+a*.82,y+a*.69);p.closePath();p.fill();
        line([[x-a,y+a*.61],[x,y-a],[x+a*.82,y+a*.69]],'#514b3e88',.026);
        if(b>6)line([[x+.045,y-a*.54],[x-a*.19,y-a*.14],[x-a*.23,y+a*.17]],'#faf1d371',.023);
      }
    } else if(b<3 || b===10){
      for(let j=0;j<(b===10?9:3);j++){
        const x=World.hash(j,variant,19)*1.3-.65,y=World.hash(variant,j,53)*1.5-.75;
        line([[x-.13,y+.018],[x,y],[x+.14,y+.012]],b===10?'#344b3b84':'#e1e8cc66',.025);
        if(b===10)line([[x,y],[x-.04,y-.1],[x,y-.052],[x+.06,y-.13]],'#3c5948a0',.022);
      }
    } else {
      for(let j=0;j<10;j++){
        const x=World.hash(variant,j,89)*1.54-.77,y=World.hash(j,variant,10)*1.72-.86;
        line([[x-.048,y+.04],[x-.06,y],[x,y+.04],[x+.031,y-.052]],'#66643c52',.020);
      }
    }
    return (symbols[key]=stamp);
  }
  function draw(){
    frame=0;
    if(!ready||!vw||!vh) return;
    ctx.setTransform(px,0,0,px,0,0);ctx.fillStyle='#263c47';ctx.fillRect(0,0,vw,vh);
    ctx.translate(ox,oy);ctx.scale(scale,scale);
    const img=overview(layer);ctx.imageSmoothingEnabled=true;ctx.drawImage(img,0,0,MX,MY);
    if(scale>=5) {
      const c0=Math.max(0,Math.floor(-ox/(scale*SQ))-2), c1=Math.min(W-1,Math.ceil((vw-ox)/(scale*SQ))+1);
      const r0=Math.max(0,Math.floor(-oy/(scale*1.5))-2), r1=Math.min(H-1,Math.ceil((vh-oy)/(scale*1.5))+1);
      for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const [x,y]=center(c,r), [color,tone]=pigment(c,r,layer);
        ctx.fillStyle='rgb('+color.map(a=>bounds(Math.round(a+tone),0,255)).join(',')+')';
        hex(ctx,x,y,1.014);ctx.fill();
      }
      for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const [x,y]=center(c,r), b=cell(c,r)&15;
        if(layer==='terrain'&&scale>=12&&!stream[r*W+c]){
          ctx.globalAlpha=b<3?.66:.87;
          ctx.drawImage(symbol(b,Math.min(31,Math.floor(World.hash(c,r,60)*32))),x-1.02,y-1.02,2.04,2.04);
          ctx.globalAlpha=1;
        }
        if(showGrid){hex(ctx,x,y);ctx.strokeStyle=b<3?'#2035454c':'#332b224f';ctx.lineWidth=.8/scale;ctx.stroke()}
      }
    }
    if(scale>=5) rivers(ctx,.72);
    if(selected) {
      const [x,y]=center(...selected);
      ctx.lineWidth=2.5/scale;ctx.strokeStyle='#fff2b0';
      if(scale>=5){hex(ctx,x,y);ctx.fillStyle='#fff1b02c';ctx.fill();ctx.stroke()}
      else {ctx.beginPath();ctx.arc(x,y,5/scale,0,Math.PI*2);ctx.stroke()}
    }
    drawMini(img);
    const loc=pick((vw/2-ox)/scale,(vh/2-oy)/scale);
    $('center-code').textContent=inside(...loc)?'Центр '+code(...loc):'1000 × 1000';
    $('scale-text').textContent=Math.round(vw/(scale*SQ))+' гексів завширшки';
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
  function zoom(x,y,f){if(!ready)return;const s=bounds(scale*f,fitScale(),96);ox=x-(x-ox)*s/scale;oy=y-(y-oy)*s/scale;scale=s;limit();queue()}
  function resize(){
    const oldW=vw,oldH=vh,wasFit=oldW&&Math.abs(scale-fitScale())<.00001;
    const x=(oldW/2-ox)/scale,y=(oldH/2-oy)/scale;
    vw=cv.clientWidth;vh=cv.clientHeight;px=Math.min(devicePixelRatio||1,2);
    cv.width=Math.round(vw*px);cv.height=Math.round(vh*px);
    if(!oldW||wasFit)fit();else focus(x,y,Math.max(scale,fitScale()));
  }
  function url(select){
    const u=new URL(location.href);
    if(select){u.searchParams.set('hex',code(...select));}else u.searchParams.delete('hex');
    return u;
  }
  function select(c,r,{detail=false,record=true}={}){
    const data=World.tile(tiles,c,r);if(!data)return false;
    selected=[c,r];$('coords').value=code(c,r);$('search-error').hidden=true;$('coords').removeAttribute('aria-invalid');
    const index=r*W+c,fresh=!!stream[index];
    $('tile-title').textContent=fresh?'Річкове русло · '+names[data.biome].toLowerCase():names[data.biome];
    $('tile-coords').textContent=code(c,r);
    $('elev-label').textContent=fresh?'Висота русла':data.biome<3?'Глибина':'Висота';
    $('elev').textContent=(fresh?bed[index]:data.biome<3?Math.abs(data.elevation):data.elevation).toLocaleString('uk-UA')+' м';
    $('moisture').textContent=data.biome<3?'—':moistureNames[data.moisture];
    const items=World.neighbors(c,r).map(([x,y])=>{const button=document.createElement('button');button.type='button';button.textContent=code(x,y);button.title=stream[y*W+x]?'Річкове русло':names[cell(x,y)&15];button.onclick=()=>{select(x,y,{detail:scale>=5});$('detail').focus()};return button});
    $('neighbors').replaceChildren(...items);$('inspector').hidden=false;$('share').textContent='Посилання';
    if(record)history.replaceState(null,'',url(selected));
    if(detail)focus(...center(c,r),Math.max(scale,20),matchMedia('(max-width:690px)').matches?.32:.5);
    queue();return true;
  }
  function clear(){selected=null;$('inspector').hidden=true;$('coords').value='';history.replaceState(null,'',url(null));queue()}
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
    const s=gesture.spread>2?bounds(gesture.scale*p.spread/gesture.spread,fitScale(),96):gesture.scale;
    ox=p.x-(gesture.x-gesture.ox)*s/gesture.scale;oy=p.y-(gesture.y-gesture.oy)*s/gesture.scale;scale=s;limit();queue();
  });
  function pointerEnd(e,cancel){
    if(!contacts.has(e.pointerId))return;
    if(!cancel&&contacts.size===1&&!skipTap){
      const [x,y]=point(e);
      if(Math.hypot(x-gesture.x,y-gesture.y)<5)select(...pick((x-ox)/scale,(y-oy)/scale));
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
  $('overview').onclick=fit;$('plus').onclick=()=>zoom(vw/2,vh/2,1.6);$('minus').onclick=()=>zoom(vw/2,vh/2,1/1.6);
  $('detail').onclick=()=>selected&&select(...selected,{detail:true,record:false});
  $('close').onclick=()=>{clear();cv.focus({preventScroll:true})};
  $('share').onclick=async()=>{
    if(!selected)return;
    const link=url(selected).href;
    try{await navigator.clipboard.writeText(link);$('share').textContent='Скопійовано';$('announce').textContent='Посилання скопійовано.'}
    catch{window.prompt('Посилання на гекс',link)}
  };
  const legend=$('legend');
  $('layers').onclick=()=>{legend.hidden=!legend.hidden;$('layers').setAttribute('aria-expanded',String(!legend.hidden))};
  function updateLegend(){
    const rows=layer==='terrain'?names.map((n,i)=>[n,terrain[i]]):[['Глибоке море',relief[0]],['Мілководдя',relief[2]],['Низовини',relief[4]],['Пагорби',relief[6]],['Гори',relief[7]],['Високогір’я',relief[8]]];
    rows.push(['Річкове русло','#3b748d']);
    $('palette').replaceChildren(...rows.map(([n,color])=>{const li=document.createElement('li'),chip=document.createElement('i');chip.style.background=color;li.append(chip,n);return li}));
  }
  document.querySelectorAll('input[name=layer]').forEach(i=>i.onchange=()=>{
    if(!ready)return;layer=i.value;updateLegend();queue();
  });
  const grid=document.createElement('label'), check=document.createElement('input');check.type='checkbox';check.checked=true;check.onchange=()=>{showGrid=check.checked;queue()};grid.append(check,' Межі гексів');legend.querySelector('fieldset').append(grid);
  $('export').onclick=()=>{
    if(!ready)return;overview(layer).toBlob(blob=>{
      if(!blob)return;const a=document.createElement('a');const address=URL.createObjectURL(blob);a.href=address;a.download='world-of-rulers-'+layer+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(address),2000);
    });
  };
  function start(){
    try{
      if(WORLD_CHUNKS.length!==10)throw Error('Missing atlas data');
      WORLD_CHUNKS.forEach((s,i)=>tiles.set(World.decode(s,100000),i*100000));
      for(const river of WORLD_RIVERS) river.cells.forEach((i,k)=>{stream[i]=1;bed[i]=river.bed[k]});
      overview(layer);ready=true;resize();updateLegend();
      const target=parse(new URL(location.href).searchParams.get('hex'));
      if(target)select(...target,{detail:true,record:false});
      else focus(...center(406,475),Math.max(14,fitScale()));
      $('loading').hidden=true;document.body.dataset.atlas='ready';
    }catch(e){console.error(e);$('loading').textContent='Не вдалося завантажити карту. Спробуй оновити сторінку.'}
  }
  new ResizeObserver(resize).observe(cv);requestAnimationFrame(()=>setTimeout(start,0));
})();
