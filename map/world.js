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
 function generate(){let out=new Uint16Array(W*H);for(let r=0;r<H;r++)for(let c=0;c<W;c++){const x=c+.5*(r&1),y=r;let wx=x+73*(fb(x,y,10)-.5),wy=y+79*(fb(x,y,20)-.5);let d=Math.max(...polys.map(p=>signed(wx,wy,p)))+18*(fb(x,y,31)-.5);let moist=fb(x+171,y,48),rug=fb(x,y,63),temp=1-Math.abs(y-510)/600;let ridge=Math.exp(-((x-475-100*Math.sin(y/145))**2)/(2*65**2))*.78+Math.exp(-((y-510+60*Math.sin(x/95))**2)/(2*53**2))*.55;let h,b;if(d<=0){h=clamp(15-Math.floor(-d/13+4*rug),0,15);b=d>-14?2:d>-90?1:0}else{let meters=clamp(d/65,0,1)*(140+2100*ridge*(.4+rug)+1050*Math.pow(rug,2));h=clamp(16+Math.round(meters/95),16,63);b=d<7?3:h>=40?8:h>=29?7:h>=23?6:temp<.48?11:moist<.34?9:moist>.66&&h<21?10:moist>.49?5:4}out[r*W+c]=(clamp(Math.floor(moist*4),0,3)<<10)|(h<<4)|b}return out}
 function encode(a){let s="";for(let i=0;i<a.length;){let v=a[i],n=1;while(n<64&&i+n<a.length&&a[i+n]===v)n++;s+=ABC[n-1]+ABC[v>>6]+ABC[v&63];i+=n}return s}
 function decode(s,n){if(s.length%3)throw Error("Bad RLE");let a=new Uint16Array(n),k=0;for(let i=0;i<s.length;i+=3){let count=ABC.indexOf(s[i])+1,hi=ABC.indexOf(s[i+1]),lo=ABC.indexOf(s[i+2]);if(count<1||hi<0||lo<0||k+count>n)throw Error("Bad RLE");a.fill((hi<<6)|lo,k,k+count);k+=count}if(k!==n)throw Error("Bad tile count");return a}
 function tile(a,c,r){if(c<0||r<0||c>=W||r>=H||!Number.isInteger(c)||!Number.isInteger(r))return null;let v=a[r*W+c],h=(v>>4)&63;return {col:c,row:r,biome:v&15,terrain:names[v&15],elevation:h<16?(h-16)*350:(h-16)*95,moisture:v>>10}}
 function neighbors(c,r){let o=r&1;return [[c-1,r],[c+1,r],[c+o-1,r-1],[c+o,r-1],[c+o-1,r+1],[c+o,r+1]].filter(([x,y])=>x>=0&&x<W&&y>=0&&y<H)}
 return {W,H,SEED,names,colors,generate,encode,decode,tile,neighbors,hash};
})();
if(typeof module!=='undefined')module.exports=World;
