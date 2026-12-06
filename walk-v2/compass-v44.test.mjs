import test from 'node:test';
import assert from 'node:assert/strict';
import {DESTINATIONS,destinationPoint,bearing,compassProjection,guideRoute,layoutMarks,mountCompass} from './simulation-compass.mjs';
import {ENTRANCE,center,dist,walkable,safeRoute,segmentClear,routeLength,alongRoute} from './walk-core.mjs';

test('all six targets retain safe, actual rounded walking distances at desktop and mobile optics',()=>{
  assert.deepEqual(DESTINATIONS.map(d=>d.id),['center','random','new','water','collection','search']);
  for(const aspect of [.42,.56,1.6,2.2])for(const start of [ENTRANCE,center(0),center(1),center(2)])for(const d of DESTINATIONS){
    const goal=destinationPoint(d.id,55,aspect);
    assert(walkable(goal),d.id);
    const g=guideRoute(start,goal),route=safeRoute(start,goal);
    assert(g,d.id);
    assert(Math.abs(g.distance-routeLength(start,route))<1e-9);
    assert(g.distance>=dist(start,goal)-1e-8);
    assert(segmentClear(start,g.next),d.id);
    let previous=start;
    for(const point of g.route){assert(segmentClear(previous,point));previous=point}
  }
});
test('route guidance follows safe look-ahead and never points through the partition',()=>{
  const goal=destinationPoint('search'),g=guideRoute(ENTRANCE,goal);
  assert(g.distance>dist(ENTRANCE,goal));
  const candidate=alongRoute(ENTRANCE,g.route,.60);
  if(segmentClear(ENTRANCE,candidate))assert.deepEqual(g.next,candidate);
  const arrived=guideRoute(goal,goal);
  assert.equal(arrived.distance,0);
  assert.equal(guideRoute({x:0,z:1.15},goal),null);
});
test('projection and camera-relative direction are continuous across the yaw seam',()=>{
  const p={x:0,z:0},q={x:0,z:-1};
  assert.equal(compassProjection(-180),3);
  assert.equal(compassProjection(180),97);
  assert.equal(compassProjection(0),50);
  assert.equal(bearing(p,0,q),0);
  assert(Math.abs(bearing(p,Math.PI*2-.001,q)-bearing(p,-.001,q))<1e-8);
  assert.equal(bearing(p,0,{x:1,z:0}),90);
});
test('pixel packing prevents hit-area overlaps, preserves the true pin and prioritizes selection',()=>{
  const ids=DESTINATIONS.map(d=>d.id),widths=[44,62,44,81,96,60];
  for(const width of [296,366,440,624,1000])for(const active of ids)for(let yaw=-180;yaw<=180;yaw+=5){
    const items=ids.map((id,i)=>({id,angle:((yaw+i*23+540)%360)-180,width:widths[i],selected:id===active,wasVisible:i%2===0}));
    const result=layoutMarks(items,width),visible=[...result.values()].filter(x=>x.visible).sort((a,b)=>a.left-b.left);
    assert(result.get(active).visible);
    for(let i=0;i<visible.length;i++){
      const p=visible[i];assert(p.left>=-1e-8&&p.right<=width+1e-8);
      if(i)assert(p.left>=visible[i-1].right+6-1e-8);
    }
    for(const item of items){
      const p=result.get(item.id);
      assert(Math.abs(p.x+p.pinOffset-compassProjection(item.angle)*width/100)<1e-8);
    }
  }
});
test('edge arrows distinguish left and right; unreachable routes never invent a pin',()=>{
  const items=[{id:'a',angle:-179,width:90,selected:true},{id:'b',angle:-175,width:50},{id:'c',angle:null,width:44},{id:'d',angle:170,width:50}];
  const left=layoutMarks(items,300);
  assert(left.get('a').visible);assert.equal(left.get('a').edge,'left');
  assert(!left.get('b').visible);assert(!left.get('c').visible);assert(!left.get('d').visible);
  const right=layoutMarks(items.map(x=>({...x,selected:x.id==='d'})),300);
  assert(right.get('d').visible);assert.equal(right.get('d').edge,'right');
});

test('mounted HUD cycles through all six destinations, honors Genesis and navigates exactly once',()=>{
  // Deliberately small DOM contract double: this exercises the actual mount,
  // selection and request wiring without depending on a browser test runner.
  class Element {
    constructor(){this.children=[];this.dataset={};this.hidden=false;this.style={setProperty(){}};this.events={};this.textContent=''}
    addEventListener(name,fn){this.events[name]=fn}
    setAttribute(name,value){this[name]=value}
    append(child){this.children.push(child)}
    click(){this.events.click?.()}
    querySelector(name){if(name==='span')return this.span??={textContent:''};return this.nodes[name]}
    getBoundingClientRect(){return{width:Math.max(44,(this.span?.textContent.length||0)*7+14)}}
    focus(){doc.activeElement=this}
  }
  let genesis=true,requests=0;const navigations=[];
  const doc={documentElement:{classList:{contains:name=>name==='gallery-intro-running'&&genesis}},createElement:()=>new Element()};
  const root=new Element();root.ownerDocument=doc;
  root.nodes=Object.fromEntries(['compass-marks','compass-target','compass-heading','compass-prev','compass-next'].map(id=>['#'+id,new Element()]));
  const marks=root.nodes['#compass-marks'];marks.clientWidth=296;
  const compass=mountCompass(root,{request:()=>requests++,navigate:id=>navigations.push(id)});
  let time=0;const update=()=>compass.update(ENTRANCE,0,55,.48,time++);
  update();assert(root.inert);genesis=false;update();assert(!root.inert);
  const seen=new Set();
  for(let i=0;i<6;i++){
    update();const id=root.dataset.target;seen.add(id);
    const selected=marks.children.find(b=>b.dataset.destination===id);
    assert(!selected.hidden);assert.equal(selected['aria-pressed'],'true');
    assert(Number.isFinite(Number(root.dataset.distance)));
    root.nodes['#compass-next'].click();
  }
  assert.equal(seen.size,6);assert.equal(compass.active,'random');assert.equal(requests,6);
  update();root.nodes['#compass-target'].click();assert.deepEqual(navigations,['random']);
  root.nodes['#compass-prev'].click();update();assert.equal(compass.active,'center');
  marks.children.find(b=>b.dataset.destination==='center').click();
  assert.deepEqual(navigations,['random','center']);
});
