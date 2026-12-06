import test from 'node:test';import assert from 'node:assert/strict';
import {splatPlan,splatContour,splatGrowth,paperOpacity,surfaceSize} from './components/paint-splats.mjs';
import {perimeterGeometry,perimeterPath,perimeterSvg} from './components/edge-shape.mjs';
test('independent, staggered ink spots descend across all screen formats without an opaque cloud',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900],[2560,1080]]){
  const drops=splatPlan(w,h),main=drops.filter(d=>!d.satellite),sat=drops.filter(d=>d.satellite);
  assert.ok(main.length>=12&&main.length<=28);assert.ok(sat.length>=9);
  assert.ok(main.filter(d=>d.birth<.16).every(d=>d.y<.1));assert.ok(main.filter(d=>d.y>.8).every(d=>d.birth>.6));
  assert.ok(main.some(d=>d.birth<.12));assert.ok(main.some(d=>d.birth>.7));assert.deepEqual(drops,splatPlan(w,h));
  for(const d of drops){assert.equal(splatGrowth(d,0),0);let last=0;for(let i=0;i<=100;i++){const s=splatGrowth(d,i/100);assert.ok(s>=last-1e-9);last=s;}assert.ok(last>0);}
  const size=surfaceSize(w,h,3);assert.ok(size.width*size.height<=1252000);
 }
 assert.equal(paperOpacity(0),1);assert.equal(paperOpacity(1),0);
});
test('ink rims are distinct star-shaped contours, not blurred rectangles',()=>{
 const a=splatContour(1),b=splatContour(2),r=a.map(([x,y])=>Math.hypot(x,y));
 assert.equal(a.length,144);assert.notDeepEqual(a,b);assert.ok(Math.min(...r)>.45);assert.ok(Math.max(...r)-Math.min(...r)>.25);
});
test('curvature uses the same physical pixel scale on all four sides, including wide screens',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900],[2560,1080]]){
  const g=perimeterGeometry(w,h);assert.deepEqual(perimeterGeometry(w,h).inset,perimeterGeometry(h,w).inset);assert.ok(g.bow<g.inset&&g.feather<g.bow&&g.inset+g.bow<Math.min(w,h)*.07);assert.match(perimeterSvg(w,h),/fill-rule="evenodd"/);assert.equal((perimeterPath(w,h).match(/ C/g)||[]).length,8);
 }
});
