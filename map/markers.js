'use strict';
// Draw in world coordinates. Settlement layers never change the underlying tile data.
function paintRealm(g,s,w,r,preview,hex,edgePath) {
  const position=k=>Hex.center(...r.coords(k));
  const titleMarks=typeof Markers!=='undefined';
  function border(land,color,ghost) {
    const outline=edgePath(Titles.edges(null,new Set(land)));
    g.lineJoin='round';g.lineCap='round';
    g.strokeStyle='#2c2518aa';g.lineWidth=4/s;g.stroke(outline);
    if(ghost)g.setLineDash([7/s,4/s]);
    g.strokeStyle=color;g.lineWidth=2.5/s;g.stroke(outline);g.setLineDash([]);
  }
  function structure(k,type,color) {
    const [x,y]=position(k);
    g.save();g.translate(x,y);g.scale(.01,.01);
    const poly=(color,...v)=>{
      g.beginPath();for(let i=0;i<v.length;i+=2)g[i?'lineTo':'moveTo'](v[i],v[i+1]);
      g.closePath();g.fillStyle=color;g.fill();g.strokeStyle='#302619';g.lineWidth=1.6;g.stroke();
    };
    const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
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
  if(preview?.land?.length&&s>=4) {
    g.fillStyle=preview.error?'#85352726':'#ffd2631e';
    for(const k of preview.land){hex(g,...position(k));g.fill();}
    border(preview.land,preview.error?'#f08773':'#ffe299',true);
  }
  for(const p of w.players) {
    const color=r.colors[p.color], [x,y]=position(p.seat);
    if(s<6) {
      if(!titleMarks){g.beginPath();g.arc(x,y,5/s,0,7);g.fillStyle=color;g.fill();
      g.lineWidth=1.5/s;g.strokeStyle='#ffedb5';g.stroke();}continue;
    }
    if(p.id===w.me) for(const k of p.land){
      hex(g,...position(k));g.lineWidth=.75/s;g.strokeStyle='#ffffd04d';g.stroke();
    }
    border(p.land,color,false);
    if(s>=16)for(const k of p.land) {
      const density=r.trees(p,k);
      if(!density)continue;
      const [cx,cy]=position(k);
      for(let i=0;i<density*26;i++) {
        const angle=i*2.4, radius=.14*Math.sqrt(i);
        const tx=cx+radius*Math.cos(angle),ty=cy+radius*Math.sin(angle);
        g.beginPath();g.ellipse(tx+.04,ty+.06,.14,.11,.4,0,7);g.fillStyle='#241c1340';g.fill();
        g.beginPath();g.arc(tx,ty,.12,0,7);g.fillStyle=i%2?'#57643b':'#465c38';g.fill();
        g.beginPath();g.arc(tx-.033,ty-.045,.069,0,7);g.fillStyle='#879152';g.fill();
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
      if(s>=32&&!['hall','road'].includes(site.type)){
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
    if(titleMarks)continue; // title-markers.js draws the estate's shield and name on top
    g.save();g.translate(x,y+.61);g.scale(1/s,1/s);g.textAlign='center';g.font='bold '+(s>=40?14:11)+'px Georgia';
    const label=p.name.length>13?p.name.slice(0,12)+'…':p.name;
    const width=g.measureText(label).width+12;
    g.fillStyle='#231e17e6';g.fillRect(-width/2,-16,width,23);
    g.strokeStyle='#e2bc7c';g.lineWidth=1;g.strokeRect(-width/2,-16,width,23);
    g.fillStyle='#fff0cd';g.fillText(label,0,0);g.restore();
  }
  g.restore();
}
