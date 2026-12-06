import test from 'node:test';
import assert from 'node:assert/strict';
import {FACES,LIGHT_RANGE,roomOccluders,segmentBlocked,emitters,directIrradiance,portalIrradiance,solveRoom,sampleIrradiance,exhibitProbes,facePoint,lightPanels,atlasLayout,sampleDirect,DIRECT_STEP,featureFields,faceDimensions,faceUV,contactOcclusion,architectureShoulder,DISPLAY_KNEE,DISPLAY_LIMIT,packFeatureFields,FEATURE_FACES} from './museum-light.mjs';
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

test('fine direct receiver grid covers each face and retains exact nodal values',()=>{
 for(const s of solutions)for(const f of FACES){
  const g=s.directGrids[f],{w,h}=faceDimensions(s.room,f);
  assert(w/(g.nx-1)<=DIRECT_STEP+1e-9&&h/(g.ny-1)<=DIRECT_STEP+1e-9);
  assert(g.values.every(x=>Number.isFinite(x)&&x>=0));
  for(const [i,j] of [[0,0],[g.nx-1,g.ny-1],[Math.floor(g.nx/2),Math.floor(g.ny/2)]]){
   assert(Math.abs(sampleDirect(s,f,i/(g.nx-1),j/(g.ny-1))-g.values[j*g.nx+i])<1e-5);
  }
 }
});
test('fine direct grid resolves floor shadows underneath both benches',()=>{
 for(const b of ATRIUM.benches){const s=solutions[b.room],under=faceUV(b.room,'floor',{x:b.x,y:0,z:b.z}),beside=faceUV(b.room,'floor',{x:b.x+1.65,y:0,z:b.z});
  assert(sampleDirect(s,'floor',...under)<sampleDirect(s,'floor',...beside)*.45);
  assert(sampleIrradiance(s,'floor',...under)>0);
 }
});
test('two-scale contact attenuation is strongest near floor and corners',()=>{
 for(let room=0;room<3;room++){assert(contactOcclusion(room,'left',.5,.02)<contactOcclusion(room,'left',.5,.5));assert(contactOcclusion(room,'floor',.02,.02)<contactOcclusion(room,'floor',.5,.5));}
});
test('neutral feature fields preserve rectangular orientation and complete finite patch values',()=>{
 const fields=featureFields(solutions[0]);
 for(const name of ['central-wall','waterfall-back'])for(const face of ['front','back','left','right','top']){
  const f=fields[name+':'+face];assert(f);assert.equal(f.values.length,f.us.length*f.vs.length);
  assert(f.values.every(e=>Number.isFinite(e)&&e>=0));
  assert(f.us.every((v,i)=>i===0||v>f.us[i-1]));assert(f.vs.every((v,i)=>i===0||v>f.vs[i-1]));
 }
 assert.equal(fields['central-wall:front'].u,'x');assert.equal(fields['central-wall:front'].v,'y');
 assert.equal(fields['central-wall:top'].v,'z');assert.equal(Object.keys(featureFields(solutions[1])).length,0);
});

test('floor contact remains open at both sides of each real doorway',()=>{
 for(let r=0;r<2;r++){const d=DOORS[r];
  for(const [room,v] of [[r,1],[r+1,0]]){
   const [u]=faceUV(room,'floor',{x:d.x,y:0,z:d.z});
   const [solid]=faceUV(room,'floor',{x:d.x>0?-2.9:2.9,y:0,z:d.z});
   assert(contactOcclusion(room,'floor',u,v)>contactOcclusion(room,'floor',solid,v)+.19);
   assert(contactOcclusion(room,'floor',u,v)>.95);
  }
 }
});
test('architecture shoulder preserves midtones and bounds highlights monotonically',()=>{
 assert.equal(architectureShoulder(0),0);assert.equal(architectureShoulder(.25),.25);
 assert.equal(architectureShoulder(DISPLAY_KNEE),DISPLAY_KNEE);
 let prev=0;for(let i=0;i<=1000;i++){
  const e=architectureShoulder(i/100);
  assert(e>=prev&&e<DISPLAY_LIMIT);prev=e;
 }
 assert(architectureShoulder(1.2)<.9);
});
test('optional feature atlas is small, padded and linearly decodable at every field sample',()=>{
 const fields=featureFields(solutions[0]),a=packFeatureFields(fields);
 assert(a&&a.width*a.height*4<8192);
 assert.equal(packFeatureFields({}),null);
 const decode=(x,y)=>{const k=(y*a.width+x)*4;return (a.pixels[k]*256+a.pixels[k+1])*a.range/65535};
 for(const [key,f] of Object.entries(fields)){
  const r=a.regions[key],x=Math.round(r.uv[0]*a.width-.5),y=Math.round(r.uv[1]*a.height-.5),nx=f.us.length,ny=f.vs.length;
  assert.equal(r.size[0],nx);assert.equal(r.size[1],ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)assert(Math.abs(decode(x+i,y+j)-f.values[j*nx+i])<=a.range/65535);
  for(let i=0;i<nx;i++){assert.equal(decode(x+i,y-1),decode(x+i,y));assert.equal(decode(x+i,y+ny),decode(x+i,y+ny-1))}
  for(let j=0;j<ny;j++){assert.equal(decode(x-1,y+j),decode(x,y+j));assert.equal(decode(x+nx,y+j),decode(x+nx-1,y+j))}
 }
 for(const id of ['central-wall','waterfall-back'])assert(FEATURE_FACES.every(f=>a.regions[id+':'+f]));
});
