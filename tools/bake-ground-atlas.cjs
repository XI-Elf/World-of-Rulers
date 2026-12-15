'use strict';
/* Build the atlas overview from the same surface sampler as the in-game renderer. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),zlib=require('node:zlib');
const root=path.join(__dirname,'..'),map=path.join(root,'map');
const World=require('../map/world'),Hex=require('../map/hex'),Ground=require('../map/surface'),Cartography=require('../map/paint');
function encode(raw,palette,w,h){
 const crcBase=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c});
 const pack=(name,data)=>{const d=Buffer.from(data),type=Buffer.from(name),q=Buffer.alloc(12+d.length);q.writeUInt32BE(d.length);type.copy(q,4);d.copy(q,8);let crc=0xffffffff;for(const x of type)crc=crcBase[(crc^x)&255]^(crc>>>8);for(const x of d)crc=crcBase[(crc^x)&255]^(crc>>>8);q.writeUInt32BE((~crc)>>>0,8+d.length);return q};
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=3;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pack('IHDR',ih),pack('PLTE',palette),pack('IDAT',zlib.deflateSync(raw,{level:9})),pack('IEND',[])]);
}
function bakeAtlas(W,H,C,chunks,rivers,encode) {
 const tiles=new Uint16Array(1e6);chunks.forEach((s,i)=>tiles.set(W.decode(s,1e5),i*1e5));
 const paint=C.create(W,H,tiles), sx=H.SQ*1000.5,sy=1500.5,w=1600,h=Math.round(w*sy/sx),pw=w+1;
 const color=new Uint32Array(w*h), bins=new Uint16Array(w*h).fill(65535),counts=new Uint32Array(32768),sumR=new Uint32Array(32768),sumG=new Uint32Array(32768),sumB=new Uint32Array(32768);
 const oceanMap=new Map(paint.seaP.map((c,i)=>[c,i]));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x, j=paint.sample((x+.5)*sx/w,(y+.5)*sy/h);color[i]=j;
  if(oceanMap.has(j))continue;
  const r=j>>16,g=j>>8&255,b=j&255,k=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
  bins[i]=k;counts[k]++;sumR[k]+=r;sumG[k]+=g;sumB[k]+=b;
 }
 function box(entries){
  const lo=[32,32,32],hi=[0,0,0];let n=0;
  for(const i of entries){const c=[i>>10,i>>5&31,i&31];n+=counts[i];for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],c[a]);hi[a]=Math.max(hi[a],c[a])}}
  const spread=hi.map((v,i)=>v-lo[i]);let axis=spread.indexOf(Math.max(...spread));
  return {entries,axis,n,value:spread[axis]*Math.sqrt(n)};
 }
 const indices=[];counts.forEach((n,i)=>{if(n)indices.push(i)});
 const boxes=[box(indices)];
 while(boxes.length<190){
  let j=0;for(let k=1;k<boxes.length;k++)if(boxes[k].value>boxes[j].value)j=k;
  const b=boxes[j];if(b.entries.length<2||b.value===0)break;
  const shift=[10,5,0][b.axis];b.entries.sort((a,c)=>(a>>shift&31)-(c>>shift&31));
  let k=0,n=0;while(k<b.entries.length-1&&n<b.n*.50)n+=counts[b.entries[k++]];
  const left=box(b.entries.slice(0,k)),right=box(b.entries.slice(k));
  boxes.splice(j,1,left,right);
 }
 const pal=paint.seaP.flatMap(c=>[c>>16,c>>8&255,c&255]), lut=new Uint8Array(32768);
 for(let i=0;i<boxes.length;i++){
  const b=boxes[i];let rr=0,gg=0,bb=0;
  for(const n of b.entries){rr+=sumR[n];gg+=sumG[n];bb+=sumB[n];lut[n]=63+i}
  pal.push(Math.round(rr/b.n),Math.round(gg/b.n),Math.round(bb/b.n));
 }
 while(pal.length<759)pal.push(0,0,0);
 pal.push(53,109,141,74,134,160,127,165,160);
 const raw=new Uint8Array(pw*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,k=bins[i];raw[y*pw+x+1]=k===65535?oceanMap.get(color[i]):lut[k];
 }
 const base=encode(raw,pal,w,h);
 function pos(i){const [x,y]=H.center(i%1000,Math.floor(i/1000));return [x/sx*w-.5,y/sy*h-.5]}
 function line(a,b,size){
  const [ax,ay]=a,[bx,by]=b,vx=bx-ax,vy=by-ay,len=vx*vx+vy*vy;
  for(let y=Math.max(0,Math.floor(Math.min(ay,by)-2));y<=Math.min(h-1,Math.ceil(Math.max(ay,by)+2));y++)
  for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-2));x<=Math.min(w-1,Math.ceil(Math.max(ax,bx)+2));x++){
   const t=Math.max(0,Math.min(1,((x-ax)*vx+(y-ay)*vy)/len)),d=Math.hypot(x-ax-vx*t,y-ay-vy*t);
   const shade=d<size*.51?253:d<size*.84?254:d<size*1.05?255:0,i=y*pw+x+1;
   if(shade&&(raw[i]<253||shade<raw[i]))raw[i]=shade
  }
 }
 for(const r of rivers){
  for(let i=1;i<r.cells.length;i++)line(pos(r.cells[i-1]),pos(r.cells[i]),r.kind==="main"?1.18:.82);
  if(r.kind==="main"){
   const p=r.cells.at(-1),q=W.neighbors(p%1000,Math.floor(p/1000)).find(([c,r])=>(tiles[r*1000+c]&15)<3);
   if(q){const a=pos(p),b=pos(q[1]*1000+q[0]);line(a,[(a[0]+b[0])/2,(a[1]+b[1])/2],1.1)}
  }
 }
 const preview=encode(raw,pal,w,h);
 return {base,preview,w,h};
}

const context={WORLD_CHUNKS:[]};for(let i=0;i<10;i++)vm.runInNewContext(fs.readFileSync(path.join(map,'data','part-'+i+'.js'),'utf8'),context);
const rivers=vm.runInNewContext(fs.readFileSync(path.join(map,'data','rivers.js'),'utf8')+'\nWORLD_RIVERS;');
const channels=new Uint8Array(1e6);rivers.forEach(x=>x.cells.forEach(i=>{channels[i]=1}));
const model={create:(W,H,tiles)=>Cartography.create(W,H,tiles,Ground.create(W,tiles,channels),Ground.pigments)};
const result=bakeAtlas(World,Hex,model,context.WORLD_CHUNKS,rivers,encode);
fs.writeFileSync(path.join(map,'painted.png'),result.base);
fs.writeFileSync(path.join(root,'docs','world-map-overview.png'),result.preview);
console.log('Rebuilt '+result.w+'×'+result.h+' overview, with no vegetation textures.');
