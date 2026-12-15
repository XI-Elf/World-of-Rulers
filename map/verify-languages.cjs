'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('./i18n.js'),'utf8');
const html=fs.readFileSync(require.resolve('./index.html'),'utf8');
const atlas=fs.readFileSync(require.resolve('./atlas.js'),'utf8');
const attrKinds=['content','title','aria-label','placeholder'];
const staticAttrs=Object.fromEntries(attrKinds.map(a=>[a,[...html.matchAll(new RegExp('data-i18n-'+a+' '+a+'="([^"]+)"','g'))].map(m=>m[1])]));
const staticTexts=[...html.matchAll(/ data-i18n>([^<]+)</g)].map(m=>m[1]);
const runtimeTexts=[...atlas.matchAll(/\bt\('([^']+)'\)/g)].map(m=>m[1]);
function run(query,saved){
  let wrote,assigned;
  const element=(text,attr)=>({textContent:text,value:'',hidden:true,getAttribute(){return attr},setAttribute(k,v){assert(attrKinds.includes(k));this.changed=v}});
  const texts=staticTexts.map(t=>element(t));
  const byAttr=Object.fromEntries(attrKinds.map(a=>[a,staticAttrs[a].map(v=>element('',v))]));
  const select=element(''); const brand={href:'./index.html'};
  const document={documentElement:{lang:'uk'},querySelectorAll:s=>s==='[data-i18n]'?texts:byAttr[s.slice(11,-1)],getElementById:id=>id==='atlas-language'?select:null,querySelector:s=>s==='.brand'?brand:null};
  const location={href:'https://example.org/map/?'+query,assign:u=>{assigned=u}};
  const localStorage={getItem:()=>saved,setItem:(k,v)=>{assert.equal(k,'world-of-rulers.atlas.language');wrote=v}};
  const i=vm.runInNewContext(source+'\nAtlasI18n',{document,location,localStorage,URL});
  assert.equal(document.documentElement.lang,i.language);
  assert.equal(select.value,i.language);
  assert.equal(select.hidden,false);
  texts.forEach((e,k)=>assert.equal(e.textContent,i.t(staticTexts[k])));
  for(const a of attrKinds)byAttr[a].forEach((e,k)=>assert.equal(e.changed,i.t(staticAttrs[a][k])));
  i.switchLanguage(i.language);
  assert.equal(assigned,undefined);
  const target=['uk','en','ru'].find(v=>v!==i.language);
  i.switchLanguage(target);
  assert.equal(wrote,target);
  assert.equal(assigned.searchParams.get('lang'),target);
  assert.equal(assigned.searchParams.get('hex'),'406:475');
  assert.equal(assigned.searchParams.get('zoom'),'96');
  assert.equal(assigned.searchParams.get('title'),'example');
  return i;
}
const q='hex=406%3A475&zoom=96&title=example';
assert.equal(run(q).language,'uk');
assert.equal(run(q,'ru').language,'ru');
assert.equal(run(q+'&lang=invalid','en').language,'en');
for(const [lang,search,owner,river] of [
  ['uk','До гекса','нічия земля','Річкове русло'],
  ['en','Go to hex','Unclaimed land','River channel'],
  ['ru','К гексу','Ничейная земля','Речное русло'],
]){
  const i=run(q+'&lang='+lang,lang==='en'?'ru':'en');
  assert.equal(i.language,lang);
  assert.equal(i.t('До гекса'),search);
  assert.equal(i.t('нічия земля'),owner);
  assert.equal(i.materialLabel('river'),river);
  for(const s of ['loam','clay','sand','silt','peat','gravel','rock','snow','chalk','abyss','sea','shelf','river'])
    assert.notEqual(i.materialLabel(s),s);
  if(lang==='en')for(const v of [...staticTexts,...Object.values(staticAttrs).flat(),...runtimeTexts])assert(!/[\u0400-\u04ff]/.test(i.t(v)),'Missing EN translation: '+v);
}
console.log('Atlas localization: default, all 3 locales, labels, materials, links, persistence and fallback OK.');
