/* Material classification does not create or paint vegetation. */
'use strict';
const Ground=(()=>{
  const SIZE=384, VARIANTS=7;
  const kinds=[
    ['loam','Суглинок'],['clay','Глина'],['sand','Пісок'],['silt','Річковий намул'],
    ['peat','Торф'],['gravel','Гравій'],['rock','Скельна порода'],
    ['snow','Сніг і мерзлий ґрунт'],['chalk','Вапняковий ґрунт'],
    ['abyss','Океанічна безодня'],['sea','Відкрите море'],['shelf','Морське мілководдя'],
    ['river','Річкова вода']
  ];
  const pigments=[[151,128,89],[157,118,88],[192,167,115],[133,125,96],[100,94,71],
    [150,140,115],[142,129,109],[218,221,209],[176,151,107],[48,78,97],[73,115,134],[117,157,158],[59,116,141]];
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
    const {W,H,hash}=World,memo=new Map(),valid=(c,r)=>Number.isInteger(c)&&Number.isInteger(r)&&c>=0&&r>=0&&c<W&&r<H;
    const height=v=>((v>>4)&63)-16;
    function read(c,r){
      if(!valid(c,r))return null;
      const i=r*W+c;
      if(memo.has(i))return memo.get(i);
      const v=tiles[i],b=v&15,z=height(v)*95,wet=v>>10;
      if(b<3){
        const g=9+b;
        return {surface:kinds[g][0],label:kinds[g][1],g,variant:variantAt(c,r,g%7),water:true,river:false};
      }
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
      const record={surface:kinds[g][0],label:kinds[g][1],g,variant:variantAt(c,r,Math.floor(hash(g,0,926)*7)),water:false,river:!!(streams&&streams[i])};
      if(memo.size>19000)memo.clear();
      memo.set(i,record);return record;
    }
    return {read};
  }
  function renderer(World,Hex,model,redraw){
    const {SQ,center}=Hex, imgs=new Map(), masks=new Map();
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
    function atlas(key){
      let image=imgs.get(key);
      if(!image){
        image=new Image();image.decoding='async';imgs.set(key,image);
        image.onload=redraw;image.src='./textures/'+key+'.webp';
      }
      return image.naturalWidth===SIZE*VARIANTS?image:null;
    }
    function surface(key,variant){
      const image=atlas(key);if(!image)return null;
      const id=key+variant;
      if(masks.has(id)){const a=masks.get(id);masks.delete(id);masks.set(id,a);return a}
      const art=document.createElement('canvas');art.width=art.height=SIZE;
      const g=art.getContext('2d');g.drawImage(image,variant*SIZE,0,SIZE,SIZE,0,0,SIZE,SIZE);
      g.globalCompositeOperation='destination-in';g.drawImage(mask(),0,0);
      if(masks.size>=25)masks.delete(masks.keys().next().value);
      masks.set(id,art);return art;
    }
    function visible(ox,oy,vw,vh,s) {
      return [Math.max(0,Math.floor(-ox/(s*SQ))-2),Math.min(World.W-1,Math.ceil((vw-ox)/(s*SQ))+2),
        Math.max(0,Math.floor(-oy/(s*1.5))-2),Math.min(World.H-1,Math.ceil((vh-oy)/(s*1.5))+2)];
    }
    function draw(ctx,ox,oy,vw,vh,scale){
      const [c0,c1,r0,r1]=visible(ox,oy,vw,vh,scale);
      const strength=clamp((scale-23)/29,0,1);
      if(strength<=0)return {surfaces:0,water:0};
      const groups=[[],[]];
      for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
        const info=model.read(c,r);if(info)groups[info.water?1:0].push([...center(c,r),info]);
      }
      let surfaces=0,water=0;
      for(let kind=0;kind<groups.length;kind++){
        const visible=groups[kind];if(!visible.length)continue;
        ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.beginPath();
        for(const [x,y] of visible){
          for(let j=0;j<6;j++)ctx[j?'lineTo':'moveTo'](x+corners[j][0]*1.001,y+corners[j][1]*1.001);
          ctx.closePath();
        }
        ctx.clip();ctx.globalAlpha=strength*(kind?.70:1);
        for(const [x,y,info] of visible){
          const art=surface(info.surface,info.variant);if(!art)continue;
          ctx.drawImage(art,x-COVER,y-COVER,2*COVER,2*COVER);
          if(kind)water++;else surfaces++;
        }
        ctx.restore();
      }
      return {surfaces,water};
    }
    function drawRivers(ctx,paths,ox,oy,vw,vh,scale){
      if(scale<28)return 0;
      const left=-ox/scale-2,right=(vw-ox)/scale+2,top=-oy/scale-2,bottom=(vh-oy)/scale+2;
      let segments=0;
      for(const {kind,cells} of paths)for(let i=1;i<cells.length;i++){
        const a=cells[i-1],b=cells[i],c=a%World.W,r=Math.floor(a/World.W);
        const [x,y]=center(c,r),[xx,yy]=center(b%World.W,Math.floor(b/World.W));
        if(Math.max(x,xx)<left||Math.min(x,xx)>right||Math.max(y,yy)<top||Math.min(y,yy)>bottom)continue;
        const tex=atlas('river');if(!tex)return 0;
        const wide=kind==='main'?.55:.36, dist=Math.hypot(xx-x,yy-y),v=variantAt(c,r,5);
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(yy-y,xx-x));
        ctx.globalAlpha=clamp((scale-28)/30,0,.75);
        ctx.drawImage(tex,v*SIZE,SIZE*.28,SIZE,SIZE*.44,.016,-wide/2,dist-.032,wide);
        ctx.restore();segments++;
      }
      return segments;
    }

    return {draw,drawRivers};
  }
  return {kinds,pigments,VARIANTS,SIZE,variantAt,create,renderer};
})();
if(typeof module!=='undefined')module.exports=Ground;
