/* Surface material and vegetation are independent properties of a hex. */
'use strict';
const Ground=(()=>{
  const SIZE=384, VARIANTS=7;
  const kinds=[
    ['loam','Суглинок'],['clay','Глина'],['sand','Пісок'],['silt','Річковий намул'],
    ['peat','Торф'],['gravel','Гравій'],['rock','Скельна порода'],
    ['snow','Сніг і мерзлий ґрунт'],['chalk','Вапняковий ґрунт']
  ];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const blend=(a,b,w)=>a+(b-a)*w;
  function noise(World,c,r,period,seed){
    const a=Math.floor(c/period),b=Math.floor(r/period),x=c/period-a,y=r/period-b;
    const xx=x*x*(3-2*x),yy=y*y*(3-2*y);
    return blend(blend(World.hash(a,b,seed),World.hash(a+1,b,seed),xx),blend(World.hash(a,b+1,seed),World.hash(a+1,b+1,seed),xx),yy);
  }
  // For an axial row, each successive hex moves to the next matching swatch.
  // Rows use two extra phase steps so this is a hex cycle, not stripe bands.
  function variantAt(c,r,phase=0){return ((c-Math.floor(r/2)+3*r+phase)%7+7)%7}
  function create(World,tiles,streams){
    const {W,H,hash}=World,memo=new Map(),water=(c,r)=>c<0||r<0||c>=W||r>=H||(tiles[r*W+c]&15)<3;
    const height=v=>((v>>4)&63)-16;
    function read(c,r){
      if(water(c,r)||!Number.isInteger(c)||!Number.isInteger(r))return null;
      const i=r*W+c;
      if(memo.has(i))return memo.get(i);
      const v=tiles[i],b=v&15,z=height(v)*95,wet=v>>10;
      let slope=0,n=0,nearRiver=false,minZ=z;
      for(const [x,y] of World.neighbors(c,r)){
        const j=y*W+x,a=tiles[j];
        if(streams&&streams[j])nearRiver=true;
        if((a&15)<3)continue;
        const neighbour=height(a)*95;slope+=Math.abs(z-neighbour);n++;minZ=Math.min(minZ,neighbour);
      }
      slope/=Math.max(n,1);
      const lithology=.64*noise(World,c,r,17,900)+.36*noise(World,c,r,6,905);
      const drainage=.58*noise(World,c,r,12,909)+.42*noise(World,c,r,5,910);
      const altitude=z+200*(lithology-.5);
      let g;
      if (b===3) g=lithology>.63?5:2;
      else if (altitude>2260 || (b===8&&lithology>.46)) g=7;
      else if (altitude>1570 && (slope>112||lithology>.58)) g=6;
      else if (nearRiver && z<1050 && z-minZ<210 && lithology<.71) g=3;
      else if ((b===10||wet===3)&&drainage>.49 && z<730&&slope<125) g=4;
      else if (altitude>1100||(slope>114&&z>570)||(lithology>.71&&z>380)) g=5;
      else if (wet<2&& (b===9||drainage<.31)) g=lithology>.46?8:1;
      else if (wet>1 && z<650 && drainage>.55 && lithology<.52) g=3;
      else if (lithology<.425|| (b===11&&drainage<.43)) g=1;
      else g=0;
      const patch=.61*noise(World,c,r,10,914)+.39*noise(World,c,r,3,915);
      let density=0;
      if(g!==7 && g!==2 && z<2160){
        const open=(b===5?(.30+patch*.69):Math.max(0,(patch-.50)*1.12+(wet-1)*.047));
        const penalty=[1,.82,.22,.94,.72,.66,.50,0,.39][g];
        density=clamp(open*penalty*(z>1500?.64:1)*(b===10?.63:1),0,.93);
        if(density<.11)density=0;
      }
      const trees=density===0?'Без дерев':density>.60?'Густий ліс':density>.31?'Рідколісся':'Поодинокі дерева';
      const record={surface:kinds[g][0],label:kinds[g][1],variant:variantAt(c,r,Math.floor(hash(g,0,926)*7)),density,vegetation:trees,conifer:z>875||g===4||g===5||g===6,river:!!(streams&&streams[i])};
      if(memo.size>19000)memo.clear();
      memo.set(i,record);return record;
    }
    return {read};
  }
  function renderer(World,Hex,model,redraw){
    const {SQ,center}=Hex, imgs=new Map(), masks=new Map(), crowns=new Map();
    const half=SQ/2, COVER=1.32;
    const corners=Array.from({length:6},(_,i)=>[Math.cos((i/3-.5)*Math.PI),Math.sin((i/3-.5)*Math.PI)]);
    let edgeMask=null;
    function mask(){
      if(edgeMask)return edgeMask;
      const art=document.createElement('canvas');art.width=art.height=SIZE;
      const g=art.getContext('2d'), img=g.createImageData(SIZE,SIZE);
      for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
        const xx=Math.abs(2*(x+.5)/SIZE-1),yy=Math.abs(2*(y+.5)/SIZE-1);
        const d=COVER*Math.max(xx/half,yy+xx/SQ);
        const a=clamp((1.30-d)/.31,0,1);
        img.data[(y*SIZE+x)*4+3]=255*a*a*(3-2*a);
      }
      g.putImageData(img,0,0);edgeMask=art;return art;
    }
    function surface(key,variant){
      let image=imgs.get(key);
      if(!image){
        image=new Image();image.decoding='async';imgs.set(key,image);
        image.onload=redraw;image.src='./textures/'+key+'.webp';
      }
      if(image.naturalWidth!==SIZE*VARIANTS)return null;
      const id=key+variant;
      if(masks.has(id)){const a=masks.get(id);masks.delete(id);masks.set(id,a);return a}
      const art=document.createElement('canvas');art.width=art.height=SIZE;
      const g=art.getContext('2d');g.drawImage(image,variant*SIZE,0,SIZE,SIZE,0,0,SIZE,SIZE);
      g.globalCompositeOperation='destination-in';g.drawImage(mask(),0,0);
      if(masks.size>=25)masks.delete(masks.keys().next().value);
      masks.set(id,art);return art;
    }
    function crown(type,k) {
      const id=type+':'+k;if(crowns.has(id))return crowns.get(id);
      const art=document.createElement('canvas');art.width=art.height=64;
      const g=art.getContext('2d'), pine=type===1;
      g.translate(30,28);
      const r=(j,s)=>World.hash(k+13,j,s);
      g.fillStyle='#1d281d64';g.beginPath();g.ellipse(7,7,14,10,.55,0,Math.PI*2);g.fill();
      const light=k%3===0?'#9c9c64':pine?'#7b8b55':'#a0a56a',dark=pine?'#354d3a':'#43583b';
      const shade=g.createRadialGradient(-6,-6,2,3,3,19);
      shade.addColorStop(0,light);shade.addColorStop(.68,pine?'#566d49':'#6c814e');shade.addColorStop(1,dark);
      g.fillStyle=shade;g.beginPath();
      const points=pine?10:18;
      for(let i=0;i<points;i++){const a=i/points*Math.PI*2,d=(pine?12.9:15.5)+(r(i,951)-.5)*(pine?7.5:5.5);g[i?'lineTo':'moveTo'](Math.cos(a)*d,Math.sin(a)*d)}
      g.closePath();g.fill();
      for(let i=0;i<(pine?23:17);i++){
        const theta=r(i,952)*Math.PI*2,amp=Math.sqrt(r(i,953))*13,
        x=Math.cos(theta)*amp,y=Math.sin(theta)*amp;
        g.fillStyle=i%3===0?'#c5b9796f':i%3===1?'#31433578':'#7f935855';
        g.beginPath();g.ellipse(x,y,1.2+r(i,954)*3.2,pine?1.10:1.75,-.42,0,Math.PI*2);g.fill();
      }
      crowns.set(id,art);return art;
    }
    function visible(ox,oy,vw,vh,s) {
      return [Math.max(0,Math.floor(-ox/(s*SQ))-2),Math.min(World.W-1,Math.ceil((vw-ox)/(s*SQ))+2),
        Math.max(0,Math.floor(-oy/(s*1.5))-2),Math.min(World.H-1,Math.ceil((vh-oy)/(s*1.5))+2)];
    }
    function draw(ctx,ox,oy,vw,vh,scale,enableTrees=true){
      const [c0,c1,r0,r1]=visible(ox,oy,vw,vh,scale), chosen=[];
      const strength=clamp((scale-23)/26,0,.86);
      if(strength<=0)return {surfaces:0,crowns:0};
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      const dry=[];
      for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const info=model.read(c,r);if(info)dry.push([c,r,...center(c,r),info]);
      }
      ctx.save();ctx.beginPath();
      for(const [,,x,y] of dry){
        for(let j=0;j<6;j++)ctx[j?'lineTo':'moveTo'](x+corners[j][0]*1.002,y+corners[j][1]*1.002);
        ctx.closePath();
      }
      ctx.clip();
      ctx.globalAlpha=strength;
      let surfaces=0,count=0;
      for(const [c,r,x,y,info] of dry){
        const art=surface(info.surface,info.variant);
        if(art){ctx.drawImage(art,x-COVER,y-COVER,2*COVER,2*COVER);surfaces++}
        if(enableTrees&&info.density>0)chosen.push([c,r,x,y,info]);
      }
      ctx.restore();
      ctx.globalAlpha=clamp((scale-26)/26,0,1);
      if(ctx.globalAlpha>0)for(const [c,r,x,y,d] of chosen){
        for(let t=0;t<126;t++){
          const j=t+1;
          const hx=World.hash(c,r,962+j*4),hy=World.hash(c,r,963+j*4);
          const xx=(hx*2-1)*.88, yy=hy*2-1;
          const cluster=noise(World,c+xx/SQ,r+yy/1.5,1.14,997);
          if(Math.abs(yy)+Math.abs(xx)/SQ>.97||World.hash(c,r,964+j*4)>d.density*(.52+.92*cluster))continue;
          const size=.14+World.hash(c,r,965+j*4)*.245,
          sprite=crown(d.conifer?1:0, Math.min(11,Math.floor(World.hash(c,r,966+j*4)*12)));
          ctx.drawImage(sprite,x+xx-size*.5,y+yy-size*.45,size,size);count++;
        }
      }
      ctx.restore();return {surfaces,crowns:count};
    }
    return {draw};
  }
  return {kinds,VARIANTS,SIZE,variantAt,create,renderer};
})();
if(typeof module!=='undefined')module.exports=Ground;
