import test from 'node:test';import assert from 'node:assert/strict';import {inflateSync} from 'node:zlib';
import {PAINT_MASK_RATIO,PAINT_MASK_CORE,PAINT_LOBES,paintContour,paintAlphaField,paintFrontGeometry,paintFrontFrames} from './components/paint-mask.mjs';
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
  const geo=paintFrontGeometry(g),frames=paintFrontFrames(g);assert.equal(geo.start,-geo.height);assert.ok(geo.height*PAINT_MASK_CORE>g.h);assert.equal(geo.end,0);assert.deepEqual(frames,[{maskPosition:`50% -${geo.height}px`},{maskPosition:'50% 0px'}]);assert.ok(geo.height>=g.h*PAINT_MASK_RATIO);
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
