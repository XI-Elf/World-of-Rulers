/* Publish the Vercel build without relying on domain-root paths or rewrites. */
import { readFileSync, writeFileSync } from 'node:fs';
await import('./build-site.mjs');
const edit=(name,fn)=>{
  const file=new URL('../public/'+name,import.meta.url);
  writeFileSync(file,fn(readFileSync(file,'utf8')));
};
writeFileSync(new URL('../public/.nojekyll',import.meta.url),'');
edit('gdd/map.html',s=>s
  .replace('href="hex/${slug(h.q, h.r)}"','href="hex.html#${slug(h.q, h.r)}"')
  .replace("'hex/' + slug(h.q, h.r)","'hex.html#' + slug(h.q, h.r)"));
edit('gdd/hex.html',s=>s
  .replaceAll('/gdd/hex/${','hex.html#${').replaceAll("'/gdd/hex/' +","'hex.html#' +")
  .replaceAll('/gdd/hex/123-045','hex.html#123-045')
  .replaceAll('/gdd/map.html','map.html').replaceAll('/gdd/world.js','world.js').replaceAll('href="/gdd/"','href="./"')
  .replace('</body>',"<script>window.addEventListener('hashchange',()=>location.reload());</script></body>"));
for(const p of ['gdd/index.html','gdd/concept.html'])
  edit(p,s=>s.replace('<a href="map.html" style="color:#f3c27a">карта мира →</a>','<a href="../" style="color:#f3c27a">атлас світу →</a> · <a href="map.html" style="color:#f3c27a">карта поселень</a>'));
