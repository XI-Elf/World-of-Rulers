const World = (function world() {
 const W=1000,H=1000,SEED=96142026,ABC="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
 const names=["Abyss","Open sea","Shelf sea","Coast","Grassland","Woodland","Hills","Mountains","Alpine","Drylands","Wetlands","Cold steppe"];
 const colors=["#324f65","#41697b","#639399","#c3b88a","#a8ad77","#687e56","#a69d75","#82796c","#ddd9c3","#c7a879","#778d76","#a2aaa1"];
 function hash(x,y,s=0){let h=Math.imul(x+SEED,374761393)^Math.imul(y+s*7919,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
 const lerp=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function noise(x,y,s){let i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);return lerp(lerp(hash(i,j,s),hash(i+1,j,s),u),lerp(hash(i,j+1,s),hash(i+1,j+1,s),u),v)}
 function fb(x,y,s){return .57*noise(x/115,y/115,s)+.26*noise(x/39,y/39,s+1)+.12*noise(x/13,y/13,s+2)+.05*noise(x/4,y/4,s+3)}
 const outlines=[
 [[-1,-.05],[-.84,-.32],[-.72,-.65],[-.38,-.67],[-.12,-.92],[.16,-.78],[.28,-.51],[.47,-.63],[.59,-.95],[.74,-.47],[.92,-.17],[1,.13],[.76,.55],[.47,.78],[.15,.60],[-.09,.47],[-.44,.67],[-.75,.53],[-.89,.24]],
 [[-1,.04],[-.77,-.36],[-.48,-.48],[-.27,-.66],[-.02,-.45],[.23,-.60],[.48,-.49],[.72,-.27],[1,-.19],[.82,.09],[.93,.31],[.58,.24],[.36,.55],[.09,.38],[-.14,.63],[-.40,.39],[-.64,.32],[-.88,.45]],
 [[-1,-.18],[-.77,-.49],[-.54,-.37],[-.24,-.52],[.04,-.41],[.23,-.67],[.41,-.52],[.61,-.56],[.76,-.35],[1,-.30],[.96,.03],[.77,.24],[.52,.34],[.40,.52],[.12,.48],[.01,.74],[-.17,.60],[-.37,.38],[-.57,.51],[-.67,.21],[-.91,.18]]
 ];
 function bend(poly,cx,cy,sx,sy,a,curv){return poly.map(([x,y])=>{let u=x*sx, v=(y+curv*(x*x-.5))*sy, ang=a+.48*x;return [cx+u*Math.cos(ang)-v*Math.sin(ang),cy+u*Math.sin(ang)+v*Math.cos(ang)]})}
 const polys=[bend(outlines[0],337,435,226,268,-.74,.66),bend(outlines[1],490,490,213,127,1.13,-.72),bend(outlines[2],654,506,245,201,.91,.72)];
 function signed(x,y,poly){let inside=false,d=1e12;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let [ax,ay]=poly[j],[bx,by]=poly[i],vx=bx-ax,vy=by-ay;let t=clamp(((x-ax)*vx+(y-ay)*vy)/(vx*vx+vy*vy),0,1);d=Math.min(d,(x-ax-t*vx)**2+(y-ay-t*vy)**2);if((ay>y)!=(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside}return (inside?1:-1)*Math.sqrt(d)}
 function generateCoast(){let out=new Uint16Array(W*H);for(let r=0;r<H;r++)for(let c=0;c<W;c++){const x=c+.5*(r&1),y=r;let wx=x+73*(fb(x,y,10)-.5),wy=y+79*(fb(x,y,20)-.5);let d=Math.max(...polys.map(p=>signed(wx,wy,p)))+18*(fb(x,y,31)-.5);const moist=fb(x+171,y,48), rug=fb(x,y,63);
 let h,b;
 if(d<=0){h=clamp(15-Math.floor(-d/13+4*rug),0,15);b=d>-14?2:d>-90?1:0}
 else {h=16;b=d<7?3:4}
 out[r*W+c]=(clamp(Math.floor(moist*4),0,3)<<10)|(h<<4)|b}return out}

 // Ridge axes, not biome polygons. Strong ranges, low ridges, and separated
 // uplands can all appear within the same climate. Positions are atlas cells.
 const ranges = [
  {points:[[217,245],[260,283],[313,264],[346,304]], width:22, height:2175},
  {points:[[162,349],[210,378],[245,432],[272,463]], width:25, height:2075},
  {points:[[274,516],[326,533],[355,580],[389,625]], width:26, height:2440},
  {points:[[451,351],[476,392],[532,421],[557,469],[527,515]], width:35, height:2670},
  {points:[[606,360],[659,402],[707,395],[759,431]], width:24, height:2250},
  {points:[[682,490],[719,533],[685,581],[736,628],[703,670]], width:29, height:2480}
 ];
 const ridges=ranges.map(({points,width,height})=>({
  width,height,minX:Math.min(...points.map(p=>p[0]))-width*4,maxX:Math.max(...points.map(p=>p[0]))+width*4,
  minY:Math.min(...points.map(p=>p[1]))-width*4,maxY:Math.max(...points.map(p=>p[1]))+width*4,
  segments:points.slice(1).map(([x,y],i)=>{const [ax,ay]=points[i],vx=x-ax,vy=y-ay;return [ax,ay,vx,vy,1/(vx*vx+vy*vy)]})
 }));
 function uplift(x,y){
  let highest=0,second=0;
  for(const range of ridges){
   if(x<range.minX||x>range.maxX||y<range.minY||y>range.maxY) continue;
   let d=Infinity;
   for(const [ax,ay,vx,vy,inv] of range.segments){
    const dx=x-ax,dy=y-ay,t=clamp((dx*vx+dy*vy)*inv,0,1);
    d=Math.min(d,(dx-t*vx)**2+(dy-t*vy)**2);
   }
   const u=range.height*Math.exp(-d/(2*range.width**2));
   if(u>highest){ second=highest;highest=u; } else if(u>second) second=u;
  }
  return highest+second*.14;
 }
 function inlandDistances(base){
  const depth=new Uint16Array(base.length).fill(65535), queue=new Uint32Array(base.length);
  let head=0,tail=0;
  for(let i=0;i<base.length;i++){if((base[i]&15)===3){depth[i]=0;queue[tail++]=i}}
  while(head<tail){
   const i=queue[head++], c=i%W,r=Math.floor(i/W), next=depth[i]+1;
   for(const [x,y] of neighbors(c,r)){
    const j=y*W+x;if(depth[j]!==65535||(base[j]&15)<3)continue;
    depth[j]=next;queue[tail++]=j;
   }
  }
  return depth;
 }
 function rebuildTerrain(base){
  const out=base.slice(), inland=inlandDistances(base), meters=new Float32Array(base.length);
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){
   const i=r*W+c,b=base[i]&15;if(b<3)continue;
   const x=c+.5*(r&1), y=r, d=inland[i], gain=1-Math.exp(-(d+2)/11);
   const u=uplift(x+54*(fb(x,y,141)-.5), y+66*(fb(x,y,161)-.5));
   const texture=.68*noise(x/31,y/31,168)+.32*noise(x/8,y/8,169);
   const relief=105+660*fb(x+43,y,180)+u*(.42+.66*texture)+170*noise(x/18,y/18,191);
   meters[i]=b===3?Math.min(170,relief*gain*.48):relief*gain;
  }
  for(let r=0;r<H;r++)for(let c=0;c<W;c++){
   const i=r*W+c,old=base[i]&15;
   if(old<3)continue;
   const x=c+.5*(r&1),y=r,z=meters[i],d=inland[i];
   const band=clamp(16+Math.round(z/95),16,63);
   const rain=fb(x-114,y+72,205);
   const west=meters[i-Math.min(c,14)]||0;
   const shadow=clamp((west-z)/1800,0,.24);
   const vegetation=.48*noise(x/61,y/61,222)+.32*noise(x/22,y/22,223)+.20*noise(x/9,y/9,224);
   const damp=clamp(.23+.53*rain+.22*vegetation+.15*Math.exp(-d/32)-shadow,0,.999);
   const patch=.49*noise(x/34,y/34,230)+.32*noise(x/13,y/13,231)+.19*noise(x/5,y/5,232);
   const canopy=.45*damp+.55*patch;
   const local=WorldSlope(c,r,z,meters);
   const treeline=1730+y*.77+220*(rain-.5);
   let b;
   if(old===3)b=3;
   else if(z>=treeline+520)b=8;
   else if(z>=1690 || (z>1320 && local>245))b=7;
   else if(z<440 && local<70 && damp>.65 && noise(x/19,y/19,236)>.57)b=10;
   else if(z<1500 && damp<.415 && patch<.55)b=9;
   else if(y<304 && z>510 && damp<.51 && patch<.5)b=11;
   else if(z<treeline && canopy>(z>930?.549:.546))b=5;
   else if(z>790 || (z>510 && local>100))b=6;
   else b=4;
   out[i]=(Math.floor(damp*4)<<10)|(band<<4)|b;
  }
  return out;
 }
 function WorldSlope(c,r,z,meters){
  let sum=0,n=0;
  for(const [x,y] of neighbors(c,r)){sum+=Math.abs(meters[y*W+x]-z);n++}
  return sum/n;
 }
 function generate(){return rebuildTerrain(generateCoast())}
 function encode(a){let s="";for(let i=0;i<a.length;){let v=a[i],n=1;while(n<64&&i+n<a.length&&a[i+n]===v)n++;s+=ABC[n-1]+ABC[v>>6]+ABC[v&63];i+=n}return s}
 function decode(s,n){if(s.length%3)throw Error("Bad RLE");let a=new Uint16Array(n),k=0;for(let i=0;i<s.length;i+=3){let count=ABC.indexOf(s[i])+1,hi=ABC.indexOf(s[i+1]),lo=ABC.indexOf(s[i+2]);if(count<1||hi<0||lo<0||k+count>n)throw Error("Bad RLE");a.fill((hi<<6)|lo,k,k+count);k+=count}if(k!==n)throw Error("Bad tile count");return a}
 function tile(a,c,r){if(c<0||r<0||c>=W||r>=H||!Number.isInteger(c)||!Number.isInteger(r))return null;let v=a[r*W+c],h=(v>>4)&63;return {col:c,row:r,biome:v&15,terrain:names[v&15],elevation:h<16?(h-16)*350:(h-16)*95,moisture:v>>10}}
 function neighbors(c,r){let o=r&1;return [[c-1,r],[c+1,r],[c+o-1,r-1],[c+o,r-1],[c+o-1,r+1],[c+o,r+1]].filter(([x,y])=>x>=0&&x<W&&y>=0&&y<H)}
 return {W,H,SEED,names,colors,generate,rebuildTerrain,encode,decode,tile,neighbors,hash};
})();
if(typeof module!=='undefined')module.exports=World;
