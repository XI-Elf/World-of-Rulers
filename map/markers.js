'use strict';
// Draw in world coordinates. Settlement layers never change the underlying tile data.
const holdingTypes=['field','house','woodlot','quarry','bakery','sawmill','pit','foundry','forge','barn','orchard','fishery','market','shrine','plant','road'];
function paintRealm(g,s,w,r,preview,hex,edgePath,icon=null,city=null,holdings=null) {
  const position=k=>Hex.center(...r.coords(k));
  function border(land,color,ghost) {
    const outline=edgePath(Titles.edges(null,new Set(land)));
    g.lineJoin='round';g.lineCap='round';
    g.strokeStyle='#2c2518aa';g.lineWidth=4/s;g.stroke(outline);
    if(ghost)g.setLineDash([7/s,4/s]);
    g.strokeStyle=color;g.lineWidth=2.5/s;g.stroke(outline);g.setLineDash([]);
  }
  function structure(k,type,color) {
    const [x,y]=position(k);
    const index=holdingTypes.indexOf(type);
    if(index>=0&&holdings?.naturalWidth&&s>=16){
      const side=holdings.naturalWidth/4;
      const extent=type==='road'?.32:['field','orchard','house'].includes(type)?1.15:.82;
      g.drawImage(holdings,(index%4)*side+2,Math.floor(index/4)*side+2,side-4,side-4,
        x-extent/2,y-extent/2,extent,extent);
      return;
    }
    if(type==='hall'&&s>=45&&city?.naturalWidth){
      g.save();g.imageSmoothingQuality='high';
      g.drawImage(city,x-.75,y-.75,1.5,1.5);g.restore();return;
    }
    g.save();g.translate(x,y);g.scale(.01,.01);
    const poly=(color,...v)=>{
      g.beginPath();for(let i=0;i<v.length;i+=2)g[i?'lineTo':'moveTo'](v[i],v[i+1]);
      g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#302619';g.lineWidth=1.6;g.stroke();
    };
    const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    // Inked gables and the civic courtyard share a single anchor per occupied hex.
    function gable(x,y,size,roof,tower=false){
      g.save();g.translate(x,y);g.scale(size,size);
      const wall=tower?-24:-12;
      poly('#695f4a77',-9,0,10,0,17,4,-4,4);
      poly('#af9978',0,wall,10,wall-2,10,-2,0,0);
      poly('#e8d6ab',-9,0,-9,wall,-4.5,wall-7,0,wall,0,0);
      poly(roof,-4.5,wall-7,5,wall-9,11,wall-2,0,wall);
      g.lineWidth=.7;g.strokeStyle='#eee4ce88';
      for(let j=1;j<5;j++){
        g.beginPath();g.moveTo(-4+j*1.1,wall-7+j*1.4);g.lineTo(5+j*1.1,wall-9+j*1.4);g.stroke();
      }
      box(-6,-6,3,6,'#392f27');
      for(let a=wall+2;a<-5;a+=6){
        box(-6,a,2,3,'#3a322c');box(2,a,1.8,3,'#342f2a');box(6,a-1,1.8,3,'#342f2a');
      }
      if(tower){
        poly('#4a5260',-10,wall-1,-1,wall-19,11,wall-2,-2,wall+1);
        box(-1.5,wall-28,1,10,'#473625');poly(color,-1,wall-28,10,wall-25,-1,wall-22);
      }
      g.restore();
    }
    if(type==='hall'||type==='house'){
      const town=type==='hall';
      const roofs=['#575769','#766657','#7e4938','#565552','#655244'];
      poly('#d2b98bba',-59,-31,51,-37,62,31,-51,43);
      for(let j=0;j<3;j++)for(let i=0;i<5;i++){
        if(town&&j===1&&i>0&&i<4)continue;
        if(!town&&(i+j)%3===0)continue;
        gable(-44+i*22+(j%2)*3,-19+j*26+(i*7%5),.75+(i+j)%3*.11,roofs[(i*3+j)%5]);
      }
      if(town){
        poly('#b8a580',-35,-23,35,-23,35,21,-35,21);
        poly('#e1c998',-30,-19,30,-19,30,16,-30,16);
        gable(-19,10,1.1,'#505361');gable(16,9,1.3,'#515462');gable(1,13,1.35,color,true);
        for(const i of [-35,35])gable(i,25,.84,color,true);
        box(-4,16,8,6,'#3b2b1c');
      }
      g.restore();return;
    }
    if(type==='field'||type==='orchard'||type==='plant') {
      g.rotate(-.3);
      poly('#896438',-54,-44,49,-44,49,45,-54,45);
      for(let i=-46;i<50;i+=10)box(i,-41,5,82,'#dbb755');
      if(type!=='field')for(let i=-38;i<43;i+=24)for(let j=-31;j<38;j+=21){
        g.fillStyle='#49632d';g.beginPath();g.arc(i,j,9,0,Math.PI*2);g.fill();
        box(i-6,j-6,7,6,'#a3af61');
      }
    } else if(type==='road') {
      g.fillStyle='#d5b984';g.beginPath();g.arc(0,0,12,0,Math.PI*2);g.fill();
    } else if(type==='quarry'||type==='pit') {
      for(let i=0;i<4;i++){
        g.fillStyle=['#88775c','#c5b59e','#695843','#40362a'][i];
        g.beginPath();g.ellipse(0,6+i*3,56-i*10,39-i*7,-.3,0,7);g.fill();
      }
      for(let j=0;j<3;j++){
        const a=-43+j*14;
        poly('#caba9e',a,29,a+5,18,a+16,17,a+15,29,a+6,33);
      }
      if(type==='pit'){
        box(-17,-28,7,51,'#4d3321');box(12,-28,7,42,'#4d3321');
        box(-23,-33,48,8,'#a67d49');box(-2,-28,2,37,'#ded0a8');
        box(-7,7,14,12,'#8a653a');
      }
    } else {
      const hall=type==='hall', roof=hall?color:['forge','foundry','pit','quarry'].includes(type)?'#454445':'#984226';
      g.fillStyle='#30251065';g.beginPath();g.ellipse(7,19,53,22,.22,0,7);g.fill();
      if(hall)g.scale(1.23,1.23);
      poly('#dec38f',-36,-10,13,-4,13,30,-36,21);
      poly('#a6875a',13,-4,30,-19,46,-6,46,15,13,30);
      poly(roof,-44,-9,-22,-34,34,-26,13,0);
      poly('#673324',13,0,34,-26,51,-5,42,-5,32,-16,20,1);
      box(-22,4,10,19,'#3a271e');box(-6,5,8,9,'#493729');box(24,3,9,11,'#453324');
      if(['forge','foundry','bakery'].includes(type)){
        box(-14,-43,11,23,'#684c39');box(-16,-43,15,4,'#41352d');
        for(let i=0;i<3;i++){
          g.fillStyle='#e8dcc479';g.beginPath();g.arc(-8+i*6,-50-i*6,6+i*1.8,0,7);g.fill();
        }
        if(type==='foundry'){box(7,-51,11,32,'#473b35');box(5,-51,15,5,'#322722');}
        if(type!=='bakery')box(-20,11,6,8,'#ffae36');
      }
      if(['woodlot','sawmill'].includes(type)){
        for(let i=0;i<3;i++){
          box(6,13+i*7,33,6,'#604328');box(6,13+i*7,7,6,'#ddac6d');
        }
        if(type==='sawmill'){
          g.strokeStyle='#402a1b';g.lineWidth=4;g.beginPath();g.arc(-34,18,15,0,7);g.stroke();
          for(let i=0;i<4;i++){
            g.save();g.translate(-34,18);g.rotate(i*Math.PI/4);box(-15,-1,30,2,'#51351f');g.restore();
          }
        }
      }
      if(type==='fishery') {
        poly('#6a4025',-37,23,18,30,31,25,19,39,-25,36);
        box(-6,6,2,23,'#39291b');poly('#efe0b3',-4,5,13,24,-4,23);
      }
      if(type==='barn')for(let i=0;i<3;i++){
        box(1+i*13,14,12,16,'#ba8536');box(1+i*13,18,12,3,'#f4d67f');
      }
      if(hall||type==='shrine') {
        box(0,-59,3,31,'#463321');poly(color,2,-59,31,-52,2,-45);
        box(-32,-15,40,2,'#efc782');
      }
      if(type==='market')for(let i=0;i<6;i++)box(i*8-35,-10,8,10,i%2?'#f1da96':'#a63927');
    }
    g.restore();
  }
  g.save();
  if(icon){structure(icon.k,icon.type,icon.color);g.restore();return;}
  if(preview?.land?.length&&s>=4) {
    g.fillStyle=preview.error?'#85352726':'#ffd2631e';
    for(const k of preview.land){hex(g,...position(k));g.fill();}
    border(preview.land,preview.error?'#f08773':'#ffe299',true);
  }
  if(preview?.center!=null&&!preview.error&&s>=45){
    const [x,y]=position(preview.center);
    structure(preview.center,'hall','#872e29');
    g.save();g.translate(x,y+.76);g.scale(1/s,1/s);
    g.font='bold 15px Georgia';g.textAlign='center';
    const title=Words.t('plan'),width=g.measureText(title).width+24;
    g.fillStyle='#241e18e8';g.fillRect(-width/2,-10,width,26);
    g.fillStyle='#ffeba5';g.fillText(title,0,8);g.restore();
  }
  for(const p of w.players) {
    const color=r.colors[p.color], [x,y]=position(p.seat);
    if(s<6) {
      g.beginPath();g.arc(x,y,5/s,0,7);g.fillStyle=color;g.fill();
      g.lineWidth=1.5/s;g.strokeStyle='#ffedb5';g.stroke();continue;
    }
    if(p.id===w.me&&s<100) for(const k of p.land){
      hex(g,...position(k));g.lineWidth=.75/s;g.strokeStyle='#ffffd04d';g.stroke();
    }
    if(s<190)border(p.land,color,false);
    if(s>=16)for(const k of p.land) {
      const density=r.trees(p,k);
      if(!density)continue;
      const [cx,cy]=position(k);
      for(let i=0;i<density*26;i++) {
        const angle=i*2.4, radius=.14*Math.sqrt(i);
        const tx=cx+radius*Math.cos(angle),ty=cy+radius*Math.sin(angle);
        g.beginPath();g.ellipse(tx+.04,ty+.06,.14,.11,.4,0,7);g.fillStyle='#241c1340';g.fill();
        g.strokeStyle='#35392a';g.lineWidth=.018;
        g.beginPath();g.moveTo(tx,ty+.1);g.lineTo(tx,ty-.26);g.stroke();
        for(let j=0;j<4;j++){
          const w=.12-j*.021,h=ty-j*.05;
          g.beginPath();g.moveTo(tx-w,h);g.lineTo(tx,h-.13);g.lineTo(tx+w,h);g.lineTo(tx,h-.03);g.closePath();
          g.fillStyle=i%2?'#718153':'#52664a';g.fill();g.stroke();
        }
      }
    }
    for(const [k,site] of Object.entries(p.sites))if(site.type==='road'){
      for(const n of r.near(+k))if(p.sites[n]){
        g.beginPath();g.moveTo(...position(+k));g.lineTo(...position(n));
        g.strokeStyle='#5b402c';g.lineWidth=.22;g.stroke();g.strokeStyle='#d5b984';g.lineWidth=.16;g.stroke();
      }
    }
    for(const [k,site] of Object.entries(p.sites)) {
      structure(+k,site.type,color);
      if(s>=32&&s<210&&!['hall','road'].includes(site.type)){
        const [cx,cy]=position(+k);
        g.save();g.translate(cx,cy+.56);g.scale(1/s,1/s);
        g.font='bold 11px system-ui';g.textAlign='center';g.lineWidth=3;
        g.strokeStyle='#211909';g.fillStyle='#fff5cd';const title=Words.t(site.type);
        g.strokeText(title,0,0);g.fillText(title,0,0);g.restore();
      }
    }
    for(const job of p.queue) {
      hex(g,...position(job.k),.8);g.strokeStyle='#ffe8a0';g.lineWidth=2/s;
      g.setLineDash([4/s,3/s]);g.stroke();g.setLineDash([]);g.fillStyle='#39251362';g.fill();
    }
    g.save();g.translate(x,y+(s>=45?.79:.61));g.scale(1/s,1/s);g.textAlign='center';g.font='bold '+(s>=40?14:11)+'px Georgia';
    const label=p.name.length>13?p.name.slice(0,12)+'…':p.name;
    const width=g.measureText(label).width+12;
    g.fillStyle='#231e17e6';g.fillRect(-width/2,-16,width,23);
    g.strokeStyle='#e2bc7c';g.lineWidth=1;g.strokeRect(-width/2,-16,width,23);
    g.fillStyle='#fff0cd';g.fillText(label,0,0);g.restore();
  }
  g.restore();
}
