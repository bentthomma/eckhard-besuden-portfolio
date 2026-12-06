import test from 'node:test';import assert from 'node:assert/strict';import {inflateSync} from 'node:zlib';
import {PAINT_MASK_RATIO,PAINT_MASK_CORE,PAINT_FLOW_EASE,PAINT_LOBES,paintContour,paintAlphaField,paintFrontGeometry,paintFrontFrames} from './components/paint-mask.mjs';
import {generatePaintMask} from './generate-paint-mask.mjs';
test('descending mask has multiple distinct lobes and textured intermediate alpha',()=>{
 const w=192,h=180,field=paintAlphaField(w,h),depth=Array.from({length:w},(_,x)=>{let last=0;for(let y=0;y<h;y++)if(field[y*w+x]>=128)last=y;return last;});
 assert.ok(PAINT_LOBES.length>=6);assert.ok(Math.max(...depth)-Math.min(...depth)>h*.12);
 assert.ok(new Set(field).size>150);assert.ok(field.some(a=>a>0&&a<255));
 assert.deepEqual(field,paintAlphaField(w,h));assert.ok(paintContour(.263)>paintContour(.36));
});
test('the entire wall starts transparent and every previously revealed pixel stays visible',()=>{
 const w=128,h=150,a=paintAlphaField(w,h);
 for(let x=0;x<w;x++){assert.equal(a[(h-1)*w+x],0);assert.equal(a[x],255);for(let y=1;y<h;y++)assert.ok(a[y*w+x]<=a[(y-1)*w+x]);}
 for(const g of [{w:320,h:568},{w:390,h:844},{w:844,h:390},{w:1440,h:900},{w:2560,h:1080}]){
  const geo=paintFrontGeometry(g),frames=paintFrontFrames(g);assert.equal(geo.start,-Math.ceil(geo.height*.95));assert.ok(geo.height*PAINT_MASK_CORE>g.h);assert.ok(g.h-geo.end<=geo.height*PAINT_MASK_CORE);assert.deepEqual(frames,[{maskPosition:`50% ${geo.start}px`},{maskPosition:`50% ${geo.end}px`}]);assert.ok(geo.height>=g.h*PAINT_MASK_RATIO);
 }
});
test('build generates a deterministic valid grayscale-alpha PNG without dependencies',()=>{
 const w=80,h=96,png=generatePaintMask(w,h),field=paintAlphaField(w,h);
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);assert.equal(png[25],4);
 const length=png.readUInt32BE(33);assert.equal(png.subarray(37,41).toString(),'IDAT');const raw=inflateSync(png.subarray(41,41+length));
 assert.equal(raw.length,(w*2+1)*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)assert.equal(raw[y*(w*2+1)+2+x*2],field[y*w+x]);
 assert.deepEqual(png,generatePaintMask(w,h));
});

// Measure cumulative alpha across the full viewport at the browser's eased
// timeline positions. This catches a nominally long reveal that actually ends early.
function bez(t,a,b){return 3*(1-t)**2*t*a+3*(1-t)*t*t*b+t**3;}
function eased(x){let lo=0,hi=1;for(let i=0;i<28;i++){const m=(lo+hi)/2;if(bez(m,.35,.97)<x)lo=m;else hi=m;}return bez((lo+hi)/2,.55,.49);}
test('calibrated coverage continues over nearly the entire 5.2 second reveal',()=>{
 assert.equal(PAINT_FLOW_EASE,'cubic-bezier(.35,.55,.97,.49)');const w=192,h=220,field=paintAlphaField(w,h),g={w:1440,h:900},geo=paintFrontGeometry(g);
 const mean=Array.from({length:h},(_,y)=>field.subarray(y*w,(y+1)*w).reduce((a,b)=>a+b,0)/(255*w));
 const coverage=t=>{const p=geo.start+(geo.end-geo.start)*eased(t);let sum=0;for(let y=0;y<1000;y++){const v=(y/999*g.h-p)/geo.height*(h-1);if(v<0||v>h-1)continue;const i=Math.floor(v);sum+=mean[i]+((mean[Math.min(h-1,i+1)]-mean[i])*(v-i));}return sum/1000;};
 const c=[0,.2,.4,.6,.8,.9,1].map(coverage);assert.ok(c[0]<.001);assert.ok(c[1]>.035&&c[1]<.14);assert.ok(c[2]>.22&&c[2]<.43);assert.ok(c[3]>.47&&c[3]<.72);assert.ok(c[4]>.74&&c[4]<.93);assert.ok(c[5]>.88&&c[5]<.99);assert.ok(c[6]>.999);assert.ok(c.every((v,i)=>i===0||v>=c[i-1]));
});
