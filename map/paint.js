/* Cartographic relief. Geometry and sampling are based on the packed hex data. */
'use strict';
const Cartography = (() => {
  const sea = [[48,78,97],[73,115,134],[117,157,158]];
  const pigment = [
    [48,78,97],[73,115,134],[117,157,158],
    [173,155,110],[144,151,92],[80,105,67],[149,137,99],
    [139,127,110],[220,225,211],[178,150,100],[91,121,87],[134,148,126]
  ];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const lerp=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
  const rgb=(r,g,b)=>(clamp(Math.round(r),0,255)<<16)|(clamp(Math.round(g),0,255)<<8)|clamp(Math.round(b),0,255);
  function create(World,Hex,tiles) {
    const {W,H,hash}=World,{SQ,pick,inside}=Hex;
    const rawZ=new Float32Array(tiles.length), heights=new Float32Array(tiles.length);
    const sx=new Float32Array(tiles.length),sy=new Float32Array(tiles.length);
    const biome=new Uint8Array(tiles.length), ocean=new Uint8Array(tiles.length);
    for(let j=0;j<tiles.length;j++){
      const v=tiles[j],b=v&15,z=(v>>4)&63,c=j%W,r=Math.floor(j/W);biome[j]=b;
      rawZ[j]=Math.max(0,(z-16)*95);
      if(b<3){const grain=(hash(c,r,77)-.5)*6+(noise(c,r,8,15)-.5)*15+(noise(c,r,27,40)-.5)*17;
        ocean[j]=b*21+clamp(Math.round(((z-8)*.78+grain*.42+40)/4),0,20)}
    }
    for(let j=0;j<tiles.length;j++)if(biome[j]>=3){
      const c=j%W,r=Math.floor(j/W),a=World.neighbors(c,r);let z=rawZ[j]*4;
      for(const [x,y] of a)z+=rawZ[y*W+x];
      heights[j]=z/(4+a.length);
    }
    function zAt(c,r,i){return inside(c,r)?heights[r*W+c]:heights[i]}
    for(let j=0;j<tiles.length;j++)if(biome[j]>=3){
      const c=j%W,r=Math.floor(j/W),p=r&1;
      sx[j]=(zAt(c-1,r,j)-zAt(c+1,r,j))/3.464;
      sy[j]=(zAt(c+p-1,r-1,j)+zAt(c+p,r-1,j)-zAt(c+p-1,r+1,j)-zAt(c+p,r+1,j))/6;
    }
    function noise(x,y,step,salt){
      const c=Math.floor(x/step),r=Math.floor(y/step),u=smooth(x/step-c),v=smooth(y/step-r);
      return lerp(lerp(hash(c,r,salt),hash(c+1,r,salt),u),lerp(hash(c,r+1,salt),hash(c+1,r+1,salt),u),v);
    }
    const seaP=sea.flatMap(a=>Array.from({length:21},(_,j)=>rgb(a[0]+j*4-40,a[1]+j*4-40,a[2]+j*4-40)));
    function sample(x,y,detail=false){
      const [c,r]=pick(x,y);
      if(!inside(c,r))return seaP[8];
      const t=r*W+c,b=biome[t];
      if(b<3)return seaP[ocean[t]];
      // Interpolate paint on the staggered cell centres. Do not blend water
      // into land; the coastline is the real hex boundary at every scale.
      const yf=(y-1)/1.5, r0=Math.floor(yf), v=smooth(yf-r0);
      const xa=x/SQ-.5-.5*(r0&1),xb=x/SQ-.5-.5*((r0+1)&1);
      const ca=Math.floor(xa),cb=Math.floor(xb),u=smooth(xa-ca),k=smooth(xb-cb);
      const i00=landIndex(ca,r0,t),i10=landIndex(ca+1,r0,t),i01=landIndex(cb,r0+1,t),i11=landIndex(cb+1,r0+1,t);
      const l=(1-v)*(1-u),m=(1-v)*u,n=v*(1-k),o=v*k;
      const p0=pigment[biome[i00]],p1=pigment[biome[i10]],p2=pigment[biome[i01]],p3=pigment[biome[i11]];
      const z=heights[i00]*l+heights[i10]*m+heights[i01]*n+heights[i11]*o;
      const dx=sx[i00]*l+sx[i10]*m+sx[i01]*n+sx[i11]*o;
      const dy=sy[i00]*l+sy[i10]*m+sy[i01]*n+sy[i11]*o;
      const crag=clamp((z-490)/1350,0,1);
      const soft=noise(x,y,14.3,801)-.5;
      const mottled=noise(x,y,5.7,803)-.5;
      const flecks=noise(x,y,1.55,807)-.5;
      const wood=(biome[i00]===5?l:0)+(biome[i10]===5?m:0)+(biome[i01]===5?n:0)+(biome[i11]===5?o:0);
      let strata=0,rockShadow=0;
      if(z>520){
        // Fine erosion channels follow oblique folds rather than hex edges.
        const xx=x*.91+y*.41, yy=y*.91-x*.41;
        const carve=noise(xx,yy*.48,3.5,811), notch=noise(xx+1.55,yy*.48+.45,3.5,811);
        strata=(Math.abs(carve-.52)-.19)*crag*31;
        rockShadow=(notch-carve)*crag*49+(mottled*flecks)*crag*36;
      }
      const relief=clamp((dx*.82+dy*.75)*.63,-47,44);
      const conv=rawZ[t]-heights[t];
      const outcrop=clamp(conv*.047,-9,10)*crag;
      let crowns=0;
      if(wood>.08){
        const canopy=noise(x,y,detail?.32:.72,819);
        const lit=noise(x+.22,y+.19,detail?.32:.72,819);
        crowns=wood*((canopy-.5)*11+(lit-canopy)*15);
      }
      const grain=(hash(Math.floor(x*8),Math.floor(y*8),833)-.5)*(detail?6:3);
      const tone=relief+soft*18+mottled*15+flecks*(7+8*crag)+rockShadow+strata+outcrop+crowns+grain;
      const sun=clamp(relief/9,-3,5);
      const rbase=p0[0]*l+p1[0]*m+p2[0]*n+p3[0]*o;
      const gbase=p0[1]*l+p1[1]*m+p2[1]*n+p3[1]*o;
      const bbase=p0[2]*l+p1[2]*m+p2[2]*n+p3[2]*o;
      return rgb(rbase+tone+sun*1.7,gbase+tone*.93+sun*.45,bbase+tone*.83-sun*.6);
    }
    function landIndex(c,r,fallback){const i=r*W+c;return inside(c,r)&&biome[i]>=3?i:fallback}
    return {sample,seaP};
  }
  return {create};
})();
if(typeof module!=='undefined')module.exports=Cartography;
