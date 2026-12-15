const fs=require('node:fs'),path=require('node:path');
const World=require('../map/world'), Ground=require('../map/surface'), Hex=require('../map/hex');
const createRealm=require('../map/realm');
const data=file=>fs.readFileSync(path.join(__dirname,'../map/data',file+'.js'),'utf8');
const tiles=new Uint16Array(1e6), streams=new Uint8Array(1e6);
for(let i=0;i<10;i++) tiles.set(World.decode(JSON.parse(data('part-'+i).split('=')[1].trim().replace(/;$/,'')),1e5),i*1e5);
const rivers=JSON.parse(data('rivers').split('=')[1].trim().replace(/;$/,''));
for(const river of rivers) for(const k of river.cells) streams[k]=1;
const registry=require('node:vm').runInNewContext(data('titles')+'\nWORLD_TITLES;');
const reserved=new Set();
for(const title of registry.titles)for(const [row,start,end=start] of title.rows||[])
  for(let c=start;c<=end;c++)reserved.add(row*1000+c);
module.exports=createRealm(World,Hex,Ground.create(World,tiles,streams),reserved);
