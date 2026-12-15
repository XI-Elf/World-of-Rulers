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

 // Different silhouettes and environments for islands in the existing sea.
 // [column,row,x-radius,y-radius,rotation,peak m,form,seed]
 const islandSpecs=[
  [194,111,31,19,-.24,720,'green',312],[236,126,12,8,.4,135,'low',313],
  [393,95,21,12,-.35,370,'green',321],[420,115,10,7,.1,148,'low',322],
  [553,140,48,26,-.35,1780,'crag',331],[609,143,14,10,.55,425,'green',332],
  [708,192,29,16,.82,920,'green',341],[741,220,10,7,.1,220,'low',342],
  [841,225,29,17,.4,1140,'crag',351],[869,257,14,9,.64,710,'crag',352],
  [909,384,42,26,.86,1540,'crag',361],[934,445,18,11,1.1,680,'green',362],
  [919,622,21,12,-.62,310,'dry',371],[881,659,11,8,-.05,155,'low',372],
  [871,749,48,35,-.32,1460,'crag',381],[823,789,14,9,.8,365,'green',382],
  [615,803,21,11,-.15,520,'dry',391],[566,787,13,8,.3,246,'dry',392],
  [505,784,37,22,.25,880,'green',393],[364,785,22,14,1.25,480,'dry',394],
  [220,729,22,11,.47,560,'green',401],[145,651,38,19,.38,1130,'green',402],
  [117,695,13,8,-.3,165,'low',403]
 ];
 function appendIslands(mainland){
  const out=mainland.slice();
  for(const [cx,cy,rx,ry,angle,peak,form,salt] of islandSpecs){
   const ca=Math.cos(angle),sa=Math.sin(angle),size=Math.ceil(Math.max(rx,ry)*1.40+21);
   for(let r=cy-size;r<=cy+size;r++)for(let c=cx-size;c<=cx+size;c++){
    if(c<0||r<0||c>=W||r>=H)continue;
    const i=r*W+c;if((mainland[i]&15)>=3)continue;
    const x=c+.5*(r&1)-cx,y=r-cy,u=(x*ca+y*sa)/rx,v=(-x*sa+y*ca)/ry,th=Math.atan2(v,u);
    const rad=Math.hypot(u,v);
    const edge=1+.15*Math.sin(3*th+salt)+.08*Math.sin(7*th+salt*.41)+.18*(noise(c/9,r/9,salt)-.5);
    const d=(edge-rad)*Math.min(rx,ry), old=out[i], t=old&15;
    const damp=noise(c/16,r/16,salt+1), grass=noise(c/7,r/7,salt+3);
    if(d<=0){
     if(t<3&&d>-18){
      const b=d>-(form==='low'?10:6)?2:1, h=b===2?15:13;
      if(t<b)out[i]=(old&3072)|(h<<4)|b;
     }
     continue;
    }
    const z=peak*Math.pow(clamp(d/(Math.min(rx,ry)*.85),0,1),1.24)*(.70+.34*noise(c/13,r/13,salt+8));
    const b=d<1.5?3:z>1120?7:z>710?6:form==='dry'&&damp<.62?9:
      form==='low'&&damp>.65?10:form!=='dry'&&damp*.72+grass*.28>.49?5:4;
    const h=clamp(16+Math.round(z/95),16,63);
    out[i]=(Math.floor(clamp(damp,0,.99)*4)<<10)|(h<<4)|b;
   }
  }
  return out;
 }
 function drainage(mainland){
  // Priority flood on the actual six-neighbour grid. Every visited cell
  // points to an already settled downstream neighbour; no cycles or jumps.
  const parent=new Int32Array(mainland.length).fill(-2), grade=new Float32Array(mainland.length);
  const heap=[];
  function push(i){
   let k=heap.length;heap.push(i);
   while(k>0){const p=(k-1)>>1;if(grade[heap[p]]<=grade[i])break;heap[k]=heap[p];k=p}heap[k]=i
  }
  function pop(){
   const i=heap[0],j=heap.pop();if(!heap.length)return i;
   let k=0;
   while(k*2+1<heap.length){let p=k*2+1;if(p+1<heap.length&&grade[heap[p+1]]<grade[heap[p]])p++;if(grade[j]<=grade[heap[p]])break;heap[k]=heap[p];k=p}
   heap[k]=j;return i;
  }
  const elevation=i=>((mainland[i]>>4)&63)-16;
  for(let i=0;i<mainland.length;i++)if((mainland[i]&15)>=3){
   const c=i%W,r=Math.floor(i/W);
   if(neighbors(c,r).some(([x,y])=>(mainland[y*W+x]&15)<3)){
    parent[i]=-1;grade[i]=elevation(i)+hash(c,r,490)*.22;push(i);
   }
  }
  while(heap.length){
   const i=pop(), c=i%W,r=Math.floor(i/W);
   for(const [x,y] of neighbors(c,r)){
    const j=y*W+x;if((mainland[j]&15)<3||parent[j]!==-2)continue;
    parent[j]=i;grade[j]=Math.max(grade[i]+.009,elevation(j)+hash(x,y,491)*.22);push(j);
   }
  }
  const toSea=i=>{const path=[];while(i>=0){path.push(i);i=parent[i]}return i===-1?path:[]};
  const distance=(a,b)=>{
   const ar=Math.floor(a/W),br=Math.floor(b/W),dr=ar-br;
   const dq=a%W-Math.floor(ar/2)-(b%W-Math.floor(br/2));
   return Math.max(Math.abs(dr),Math.abs(dq),Math.abs(dq+dr));
  };
  const candidates=[];
  for(let r=1;r<H-1;r+=4)for(let c=1;c<W-1;c+=4){
   const i=r*W+c,e=elevation(i);if(e<7||e>22||parent[i]<0)continue;
   const path=toSea(i);
   if(path.length>=38)candidates.push({i,path,mouth:path.at(-1),score:path.length*.64+e*1.25+hash(c,r,492)*8});
  }
  candidates.sort((a,b)=>b.score-a.score||a.i-b.i);
  const trunks=[], traces=[], flow=new Map(), root=new Map();
  for(const candidate of candidates){
   const {i,path,mouth}=candidate;
   if(trunks.some(t=>distance(t.i,i)<54||distance(t.mouth,mouth)<38))continue;
   trunks.push(candidate);traces.push({kind:'main',cells:path});
   path.forEach((p,k)=>{flow.set(p,path[k+1]??null);root.set(p,trunks.length-1)});
   if(trunks.length===9)break;
  }
  const tributaries=new Map();
  for(const {i,path} of candidates){
   if(flow.has(i)||trunks.some(t=>distance(t.i,i)<31))continue;
   const k=path.findIndex(p=>flow.has(p));if(k<23||k>98)continue;
   const junction=path[k], t=root.get(junction);
   if(tributaries.has(t))continue;
   const prefix=path.slice(0,k+1);
   if(distance(prefix[0],junction)<16||prefix.some(p=>Array.from(tributaries.values()).some(v=>distance(p,v[0])<17)))continue;
   prefix.slice(0,-1).forEach((p,z)=>{flow.set(p,prefix[z+1]);root.set(p,t)});
   tributaries.set(t,prefix);traces.push({kind:'tributary',cells:prefix});if(tributaries.size===5)break;
  }
  // Carve into the surrounding elevation rather than raising cells.
  // Grade descends toward the outlet, including at shared confluences.
  const bed=new Map();
  const pending=new Map();
  for(const [i,j] of flow){if(j!==null)pending.set(j,(pending.get(j)||0)+1)}
  const queue=[...flow.keys()].filter(i=>!pending.has(i));
  for(const i of queue)bed.set(i,Math.max(0,elevation(i)*95));
  for(let k=0;k<queue.length;k++){
   const i=queue[k],j=flow.get(i);
   if(j===null)continue;
   const h=Math.min(bed.get(j)??Math.max(0,elevation(j)*95),bed.get(i));
   bed.set(j,h);
   const n=pending.get(j)-1;pending.set(j,n);if(n===0)queue.push(j);
  }
  if(queue.length!==flow.size)throw Error('Cyclic river');
  return traces.map(({kind,cells})=>({kind,cells,bed:cells.map(i=>bed.get(i))}));
 }
 function generateMainland(){return rebuildTerrain(generateCoast())}
 function generateAll(){
   const mainland=generateMainland();
   return {tiles:appendIslands(mainland),rivers:drainage(mainland)};
 }
 function generate(){return generateAll().tiles}

 function encode(a){let s="";for(let i=0;i<a.length;){let v=a[i],n=1;while(n<64&&i+n<a.length&&a[i+n]===v)n++;s+=ABC[n-1]+ABC[v>>6]+ABC[v&63];i+=n}return s}
 function decode(s,n){if(s.length%3)throw Error("Bad RLE");let a=new Uint16Array(n),k=0;for(let i=0;i<s.length;i+=3){let count=ABC.indexOf(s[i])+1,hi=ABC.indexOf(s[i+1]),lo=ABC.indexOf(s[i+2]);if(count<1||hi<0||lo<0||k+count>n)throw Error("Bad RLE");a.fill((hi<<6)|lo,k,k+count);k+=count}if(k!==n)throw Error("Bad tile count");return a}
 function tile(a,c,r){if(c<0||r<0||c>=W||r>=H||!Number.isInteger(c)||!Number.isInteger(r))return null;let v=a[r*W+c],h=(v>>4)&63;return {col:c,row:r,biome:v&15,terrain:names[v&15],elevation:h<16?(h-16)*350:(h-16)*95,moisture:v>>10}}
 function neighbors(c,r){let o=r&1;return [[c-1,r],[c+1,r],[c+o-1,r-1],[c+o,r-1],[c+o-1,r+1],[c+o,r+1]].filter(([x,y])=>x>=0&&x<W&&y>=0&&y<H)}
 return {W,H,SEED,names,colors,generate,generateAll,generateMainland,rebuildTerrain,appendIslands,drainage,encode,decode,tile,neighbors,hash};
})();
if(typeof module!=='undefined')module.exports=World;
