import test from 'node:test';
import assert from 'node:assert/strict';
import {FACES,LIGHT_RANGE,roomOccluders,segmentBlocked,emitters,directIrradiance,portalIrradiance,solveRoom,sampleIrradiance,exhibitProbes,facePoint,lightPanels,atlasLayout} from './museum-light.mjs';
import {DOORS,ROOM_HEIGHTS,ATRIUM} from './walk-core.mjs';

const solutions=[0,1,2].map(r=>solveRoom(r));
test('opaque atrium wall blocks exchange in both directions but not above it',()=>{
 const a={x:0,y:1.6,z:3},b={x:0,y:1.6,z:-1},boxes=roomOccluders(0);
 assert(segmentBlocked(a,b,boxes));assert(segmentBlocked(b,a,boxes));
 assert(!segmentBlocked({...a,y:4.4},{...b,y:4.4},boxes));
 assert(!segmentBlocked({...a,x:2.6},{...b,x:2.6},boxes));
 const p={x:0,y:1,z:-.3,n:[0,0,1]},q={x:0,y:5,z:3,area:1,power:1};
 assert(directIrradiance(p,[q])>0);assert.equal(directIrradiance(p,[q],boxes),0);
});
test('waterfall and seat geometry participate without infinite-height shadows',()=>{
 const boxes=roomOccluders(0),p=ATRIUM.pool;
 assert(segmentBlocked({x:4,y:2,z:p.z},{x:4.84,y:2,z:p.z},boxes));
 assert(!segmentBlocked({x:4,y:5,z:p.z},{x:4.84,y:5,z:p.z},boxes));
 const b=ATRIUM.benches[0];
 assert(segmentBlocked({x:b.x,y:0,z:b.z},{x:b.x,y:1,z:b.z},boxes));
 assert(!segmentBlocked({x:b.x,y:.7,z:b.z},{x:b.x,y:1,z:b.z},boxes));
});
test('quadrature conserves panel area and source height',()=>{
 for(let r=0;r<3;r++){const lights=emitters(r),panels=lightPanels(r);
  assert(Math.abs(lights.reduce((v,q)=>v+q.area,0)-panels.reduce((v,p)=>v+p[2]*p[3],0))<1e-8);
  assert(lights.every(q=>q.y>ROOM_HEIGHTS[r]&&q.area>0));
 }
});
test('door spill is directional, fades into room and respects thick jambs',()=>{
 const d=DOORS[0],near={x:d.x,y:0,z:d.z+d.depth+.55,n:[0,1,0]};
 assert(portalIrradiance(0,near)>portalIrradiance(0,{...near,z:7}));
 assert.equal(portalIrradiance(0,{...near,n:[0,-1,0]}),0);
 assert.equal(portalIrradiance(0,{...near,x:4.8,z:d.z+d.depth+.03}),0);
});
test('reciprocal diffuse transport is bounded and feature surfaces participate',()=>{
 for(const s of solutions){assert(s.transport.maxRow<=.940001);assert(s.transport.maxReciprocityError<1e-7);
  assert(s.total.every((e,i)=>Number.isFinite(e)&&e>=s.direct[i]-1e-6));
  assert(s.patches.every(p=>p.rho>=0&&p.rho<1));
 }
 assert(solutions[0].patches.some(p=>p.face==='feature:central-wall:front'));
 assert(solutions[0].patches.some(p=>p.face==='feature:waterfall-back:left'));
});
test('all atlas texels remain finite and below encoding limit; visible shell stays lit',()=>{
 const layout=atlasLayout(),pool=ATRIUM.pool;
 for(const s of solutions)for(const f of FACES){const t=layout.tiles[s.room+':'+f];
  for(let j=0;j<t.h;j++)for(let i=0;i<t.w;i++){
   const u=i/(t.w-1),v=j/(t.h-1),e=sampleIrradiance(s,f,u,v);
   assert(Number.isFinite(e)&&e>.05&&e<LIGHT_RANGE-.10);
   // The dark strip behind the waterfall slab is intentionally occluded.
   // Include one coarse receiver cell of penumbra/interpolation at its rim.
   if(s.room===0&&f==='right'){const p=facePoint(s.room,f,u,v);
    if(Math.abs(p.z-pool.z)<pool.d/2+.60&&p.y<4.70+.60)continue;
   }
   assert(e>.10);
  }
 }
});
test('New Creations and Random have positive neutral direct and indirect probe energy',()=>{
 const p=exhibitProbes(solutions[0]);assert.equal(p.newCreations.length,3);
 for(const a of [...p.newCreations,p.random]){assert(a.direct>0);assert(a.indirect>0);assert(a.energy>.25&&a.energy<LIGHT_RANGE)}
});
