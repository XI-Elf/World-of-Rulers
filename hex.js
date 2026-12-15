'use strict';
const Hex = (() => {
  const SQ = Math.sqrt(3);
  const center = (col, row) => [SQ * (col + .5 + .5 * (row & 1)), row * 1.5 + 1];
  const axial = (col, row) => [col - Math.floor(row / 2), row];
  function pick(x, y) {
    const r = (y - 1) / 1.5, q = x / SQ - .5 - r / 2, s = -q-r;
    let a = Math.round(q), b = Math.round(r), c = Math.round(s);
    const dq=Math.abs(a-q), dr=Math.abs(b-r), ds=Math.abs(c-s);
    if(dq>dr && dq>ds) a=-b-c;
    else if(dr>ds) b=-a-c;
    return [a+Math.floor(b/2)||0,b||0];
  }
  function distance(a,b) {
    const [ax,ay]=axial(...a), [bx,by]=axial(...b), dx=ax-bx,dy=ay-by;
    return Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dx+dy));
  }
  const inside=(c,r)=>Number.isInteger(c)&&Number.isInteger(r)&&c>=0&&r>=0&&c<1000&&r<1000;
  const code=(c,r)=>String(c).padStart(3,'0')+':'+String(r).padStart(3,'0');
  function parse(value) {
    const m=String(value).trim().match(/^(\d{1,3})\s*[:;,\s]\s*(\d{1,3})$/);
    return m&&inside(+m[1],+m[2])?[+m[1],+m[2]]:null;
  }
  return {SQ,center,pick,distance,inside,code,parse};
})();
if(typeof module!=='undefined') module.exports=Hex;
