import test from 'node:test';import assert from 'node:assert/strict';
import {splatPlan,splatContour,splatGrowth,paperOpacity,surfaceSize,inkExtensions} from './components/paint-splats.mjs';
import {perimeterGeometry,perimeterPath,perimeterSvg} from './components/edge-shape.mjs';
test('independent ink spots appear across all screen formats without a directional sweep',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900],[2560,1080]]){
  const drops=splatPlan(w,h),main=drops.filter(d=>!d.satellite),sat=drops.filter(d=>d.satellite);
  assert.equal(main.length,14);assert.equal(sat.length,12);
  const early=main.filter(d=>d.birth<.20);
  assert.ok(early.length>=4);assert.ok(early.some(d=>d.y<.30));assert.ok(early.some(d=>d.y>.70));assert.ok(early.some(d=>d.y>=.30&&d.y<=.70));assert.ok(early.some(d=>d.x<.25)&&early.some(d=>d.x>.75));
  const mean=(a,f)=>a.reduce((s,d)=>s+f(d),0)/a.length;const bx=mean(main,d=>d.birth),by=mean(main,d=>d.y),cov=mean(main,d=>(d.birth-bx)*(d.y-by));
  const corr=cov/Math.sqrt(mean(main,d=>(d.birth-bx)**2)*mean(main,d=>(d.y-by)**2));assert.ok(Math.abs(corr)<.35,'births must not follow a vertical front');
  assert.ok(main.some(d=>d.birth<.12));assert.ok(main.some(d=>d.birth>.65&&d.y<.30),'late paint may originate at the top, not at a descending front');assert.deepEqual(drops,splatPlan(w,h));
  for(const d of drops){assert.equal(splatGrowth(d,0),0);let last=0;for(let i=0;i<=100;i++){const s=splatGrowth(d,i/100);assert.ok(s>=last-1e-9);last=s;}assert.ok(last>0);}
  const size=surfaceSize(w,h,3);assert.ok(size.width*size.height<=1252000);
 }
 assert.equal(paperOpacity(0),1);assert.equal(paperOpacity(.96),1);assert.equal(paperOpacity(1),0);
});
test('pigment rims have asymmetric irregular contours rather than identical star points',()=>{
 const a=splatContour(1),b=splatContour(2),r=a.map(([x,y])=>Math.hypot(x,y));
 assert.equal(a.length,144);assert.notDeepEqual(a,b);assert.ok(Math.min(...r)>.45);assert.ok(Math.max(...r)-Math.min(...r)>.25);
});
test('curvature uses the same physical pixel scale on all four sides, including wide screens',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900],[2560,1080]]){
  const g=perimeterGeometry(w,h);assert.deepEqual(perimeterGeometry(w,h).inset,perimeterGeometry(h,w).inset);assert.ok(g.bow<g.inset&&g.feather<g.bow&&g.inset+g.bow<Math.min(w,h)*.07);assert.match(perimeterSvg(w,h),/fill-rule="evenodd"/);assert.equal((perimeterPath(w,h).match(/ C/g)||[]).length,8);
 }
});

test('each main pigment body gains separately timed offset deposits instead of rigid silhouette scaling',()=>{for(const [w,h] of [[320,568],[1440,900],[2560,1080]]){const base=splatPlan(w,h),main=base.filter(d=>!d.satellite),extensions=inkExtensions(base);assert.equal(extensions.length,28);assert.deepEqual(extensions,inkExtensions(base));for(let i=0;i<main.length;i++){const p=main[i];for(const d of extensions.slice(i*2,i*2+2)){assert.ok(d.birth>p.birth&&d.birth+d.duration<=p.birth+p.duration+.001);assert.ok(d.x!==p.x||d.y!==p.y);assert.ok(d.rx<p.rx&&d.ry<p.ry);assert.ok(splatGrowth(d,0)===0);}}const durations=new Set(main.map(d=>Math.round((d.birth+d.duration)*100)));assert.ok(durations.size>=8);}});
