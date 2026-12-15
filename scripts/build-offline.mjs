// Produce a portable offline release, separate from the source checkout.
import { readFileSync, writeFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../map/'+file,import.meta.url),'utf8');
const image = file => 'data:image/'+file.split('.').at(-1)+';base64,'+
  readFileSync(new URL('../map/'+file,import.meta.url)).toString('base64');
const textures = Object.fromEntries(JSON.parse(read('textures/manifest.json')).map(({id})=>[id,image('textures/'+id+'.webp')]));
const bundle=read('index.html').replace(/\?v=[\w.-]+(?=")/g,'')
  .replaceAll('href="./index.html"', 'href="#"')
  .replace(/<link rel="stylesheet" href="\.\/([^"]+)">/g,(_,file)=>'<style>'+read(file).replaceAll('./folios.webp',()=>image('folios.webp')).replaceAll('./holdings.webp',()=>image('holdings.webp'))+'</style>')
  .replace(/<script src="\.\/([^"]+)"><\/script>/g,(_,file)=>{
    let src=read(file);
    if(file==='game.js')src=src.replace("'./holdings.webp'",()=>JSON.stringify(image('holdings.webp'))).replace("'./citadel.webp'",()=>JSON.stringify(image('citadel.webp')));
    if(file==='atlas.js') src=src.replace("'./painted.png'",()=>JSON.stringify(image('painted.png')));
    if(file==='surface.js') src='const offlineTextures='+JSON.stringify(textures)+';\n'+src.replace("'./textures/'+key+'.webp'",'offlineTextures[key]');
    if(file==='i18n.js')src=src.replace("brand.href='./index.html?lang='+language","brand.href=location.href");
    return '<script>'+src.replaceAll('</script>','<\\/script>')+'</script>';
  });
if(bundle.includes('./holdings.webp')||bundle.includes('./citadel.webp')||bundle.includes('./folios.webp')||bundle.includes('./textures/')||bundle.includes('./painted.png')||bundle.includes('<script src='))throw Error('Offline build still depends on files');
writeFileSync(process.argv[2]||'World-of-Rulers.html',bundle);
