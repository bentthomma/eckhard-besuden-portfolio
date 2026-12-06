import {WIDTH,LENGTH,ROOM_HEIGHTS,bounds,DOORS,HALF_DOOR,ROOMS,clamp,ROOM_INTERIORS,ATRIUM,slots} from './walk-core.mjs';
export const FACES=['floor','ceiling','left','right','front','back'];
export const WALL_INSET=.14, LIGHT_Y=-.24, LIGHT_RANGE=3.2, TILE=384, WALL_TILE=224, PAD=4;
export const reflectance={floor:.48,ceiling:.80,left:.77,right:.77,front:.77,back:.77};
// 01 longitudinal light court; 02 twin wall-washing slots; 03 transverse light fields.
export function lightPanels(room){const {front,back}=bounds(room),mid=(front+back)/2;return room===0?[[-.65,mid+.40,4.05,10.8]]:room===1?[[-2.82,mid,1.78,7.6],[2.82,mid,1.78,7.6]]:[[0,mid-2.05,6.35,2.45],[0,mid+1.70,5.0,2.1]]}
// Dimensionless diffuse source strength, not calibrated lux or luminance.
const LIGHT_POWER=[4.75,4.30,4.35];
// Rear transverse field favors the Search Wall; normalize by panel area to
// conserve total emitted power in the room. Other rooms remain unchanged.
const PANEL_BIAS=[[1],[1,1],[1.18,.82]];
export function panelPowers(room){const panels=lightPanels(room),area=panels.map(p=>p[2]*p[3]),bias=PANEL_BIAS[room],norm=area.reduce((n,a)=>n+a,0)/area.reduce((n,a,i)=>n+a*bias[i],0);return bias.map(b=>LIGHT_POWER[room]*b*norm)}
// Exact rectangular ceiling tessellation around the recessed apertures.
export function ceilingCells(room){const r=ROOM_INTERIORS[room],panels=lightPanels(room),half=r.width/2,xs=[-half,half],zs=[r.back,r.front];for(const [x,z,w,d] of panels){xs.push(x-w/2,x+w/2);zs.push(z-d/2,z+d/2)}xs.sort((a,b)=>a-b);zs.sort((a,b)=>a-b);const out=[];for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){const w=xs[i]-xs[i-1],d=zs[j]-zs[j-1],x=(xs[i]+xs[i-1])/2,z=(zs[j]+zs[j-1])/2;if(w<1e-7||d<1e-7||panels.some(p=>Math.abs(x-p[0])<p[2]/2&&Math.abs(z-p[1])<p[3]/2))continue;out.push({x,z,w,d})}return out}
// Native, opt-in geometry specification for the integrator. Old reveal
// inner faces coincide with the .14 m structural ceiling slab sides.
// Move the finish 3 mm into the opening and butt-join the four pieces.
// The 2.5 mm bottom lip is also distinct from the baked ceiling plane
// (height - .0015). Dimensions of the source and collision shell stay intact.
export const REVEAL_THICKNESS=.018,REVEAL_INSET=.003,REVEAL_LIP=.0025;
export function ceilingRevealBoxes(room){
 const height=ROOM_HEIGHTS[room],h=-LIGHT_Y+REVEAL_LIP,y=height+(-LIGHT_Y-REVEAL_LIP)/2,t=REVEAL_THICKNESS,k=REVEAL_INSET;
 return lightPanels(room).flatMap(([x,z,w,d],panel)=>[
  ...[-1,1].map(side=>({panel,face:side<0?'left':'right',x:x+side*(w/2+t/2-k),y,z,w:t,h,d:d-2*k})),
  ...[-1,1].map(side=>({panel,face:side<0?'back':'front',x,y,z:z+side*(d/2+t/2-k),w:w+2*(t-k),h,d:t}))
 ]);
}
export function faceDimensions(room,face){const r=ROOM_INTERIORS[room];return face==='floor'||face==='ceiling'?{w:r.width,h:r.length}:{w:face==='left'||face==='right'?r.length:r.width,h:r.height}}
export function facePoint(room,face,u,v){const r=ROOM_INTERIORS[room],f=r.front,b=r.back,half=r.width/2,w=r.width,l=r.length,h=r.height;
 switch(face){case'floor':return{x:-half+w*u,y:0,z:f-l*v,n:[0,1,0]};case'ceiling':return{x:-half+w*u,y:h,z:b+l*v,n:[0,-1,0]};case'left':return{x:-half,y:h*v,z:f-l*u,n:[1,0,0]};case'right':return{x:half,y:h*v,z:b+l*u,n:[-1,0,0]};case'front':return{x:half-w*u,y:h*v,z:f,n:[0,0,-1]};case'back':return{x:-half+w*u,y:h*v,z:b,n:[0,0,1]};default:throw Error('Unknown surface')}}
export function faceUV(room,face,p){const r=ROOM_INTERIORS[room],f=r.front,b=r.back,half=r.width/2,w=r.width,l=r.length,h=r.height;
 switch(face){case'floor':return[(p.x+half)/w,(f-p.z)/l];case'ceiling':return[(p.x+half)/w,(p.z-b)/l];case'left':return[(f-p.z)/l,p.y/h];case'right':return[(p.z-b)/l,p.y/h];case'front':return[(half-p.x)/w,p.y/h];case'back':return[(p.x+half)/w,p.y/h];default:throw Error('Unknown surface')}}
export function isOpening(room,face,p){if(face==='ceiling')return lightPanels(room).some(([x,z,w,d])=>Math.abs(p.x-x)<w/2&&Math.abs(p.z-z)<d/2);const door=face==='front'?DOORS[room-1]:face==='back'?DOORS[room]:null;return !!door&&Math.abs(p.x-door.x)<HALF_DOOR&&p.y<door.height}
const dot=(n,x,y,z)=>n[0]*x+n[1]*y+n[2]*z;
// Geometry proxies match the frozen architecture. No collision or runtime
// meshes change. Thin seats cast shadows; foliage remains unmodelled.
const box=(id,x,z,w,d,y0,y1,rho=null)=>({id,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:y0,maxY:y1,rho});
export function roomOccluders(room){
 const out=ATRIUM.benches.filter(b=>b.room===room).map(b=>box('seat:'+b.id,b.x,b.z,b.w,b.d,.38,.495));
 if(room===0){const a=ATRIUM.wall,p=ATRIUM.pool;
  out.push(box('central-wall',a.x,a.z,a.w,a.d,0,a.h,.70));
  out.push(box('waterfall-back',p.x+p.w/2-.125,p.z,.18,p.d,0,4.70,.23));
 }
 return out;
}
// 3D slab intersection, not the navigation model's infinite-height
// rectangles. A tiny inset avoids self/tangent occlusion.
export function segmentBlocked(a,b,boxes){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,eps=.0001;
 for(const o of boxes){let lo=1e-5,hi=1-1e-5;
  if(Math.abs(dx)<1e-10){if(a.x<o.minX+eps||a.x>o.maxX-eps)continue}
  else{const t=(o.minX+eps-a.x)/dx,u=(o.maxX-eps-a.x)/dx;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)continue}
  if(Math.abs(dy)<1e-10){if(a.y<o.minY+eps||a.y>o.maxY-eps)continue}
  else{const t=(o.minY+eps-a.y)/dy,u=(o.maxY-eps-a.y)/dy;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)continue}
  if(Math.abs(dz)<1e-10){if(a.z<o.minZ+eps||a.z>o.maxZ-eps)continue}
  else{const t=(o.minZ+eps-a.z)/dz,u=(o.maxZ-eps-a.z)/dz;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)continue}
  return true;
 }
 return false;
}
export function emitters(room){
 const out=[],ceiling=ROOM_HEIGHTS[room],y=ceiling-LIGHT_Y,powers=panelPowers(room);
 for(const [index,panel] of lightPanels(room).entries()){const [cx,cz,w,d]=panel;
  // Equal-area midpoint quadrature, finer than the receiver grid.
  const nx=Math.ceil(w/.43),nz=Math.ceil(d/.43),area=w*d/(nx*nz);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)out.push({x:cx+w*((i+.5)/nx-.5),y,z:cz+d*((j+.5)/nz-.5),area,power:powers[index],panel,ceiling});
 }
 return out;
}
export function directIrradiance(p,lights,boxes=[]){
 let sum=0;for(const q of lights){const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,r2=x*x+y*y+z*z;
  if(r2<.0025||y<=0||q.panel&&p.y>=q.ceiling)continue;
  const a=dot(p.n,x,y,z);if(a<=0)continue;
  if(q.panel){const t=(q.ceiling-p.y)/y,[cx,cz,w,d]=q.panel;if(Math.abs(p.x+x*t-cx)>w/2||Math.abs(p.z+z*t-cz)>d/2)continue}
  if(segmentBlocked(p,q,boxes))continue;
  sum+=q.power*q.area*a*y/(Math.PI*r2*r2);
 }return sum;
}
// First-order doorway transfer: bounded diffuse virtual emitter on the
// far side of the opening. Not a coupled multiroom GI solve. Both planes
// of the partition must admit the ray.
function portalSources(room){
 const out=[];
 for(const [door,adj,sign] of [[DOORS[room-1],room-1,1],[DOORS[room],room+1,-1]]){
  if(!door)continue;
  const nx=5,ny=6,area=2*HALF_DOOR*door.height/(nx*ny);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)out.push({x:door.x+2*HALF_DOOR*((i+.5)/nx-.5),y:door.height*(j+.5)/ny,z:door.z+sign*door.depth,n:[0,0,-sign],area,power:.115*LIGHT_POWER[adj],door,near:door.z-sign*door.depth});
 }return out;
}
function portalEnergy(p,sources,boxes){
 let sum=0;for(const q of sources){const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,d2=x*x+y*y+z*z;
  if(d2<.04||Math.abs(z)<1e-7)continue;
  const a=dot(p.n,x,y,z),b=-dot(q.n,x,y,z);if(a<=0||b<=0)continue;
  const t=(q.near-p.z)/z;if(t<-.0001||t>1)continue;
  const ix=p.x+t*x,iy=p.y+t*y;if(Math.abs(ix-q.door.x)>HALF_DOOR||iy<0||iy>q.door.height||segmentBlocked(p,q,boxes))continue;
  sum+=q.power*q.area*a*b/(Math.PI*d2*d2);
 }return sum;
}
export function portalIrradiance(room,p,boxes=roomOccluders(room)){return portalEnergy(p,portalSources(room),boxes)}
function featurePatches(o,step){
 const x=(o.minX+o.maxX)/2,y=(o.minY+o.maxY)/2,z=(o.minZ+o.maxZ)/2,w=o.maxX-o.minX,h=o.maxY-o.minY,d=o.maxZ-o.minZ;
 const specs=[
  ['front',x,y,o.maxZ,w,h,[0,0,1],[1,0,0],[0,1,0]],
  ['back',x,y,o.minZ,w,h,[0,0,-1],[1,0,0],[0,1,0]],
  ['left',o.minX,y,z,d,h,[-1,0,0],[0,0,1],[0,1,0]],
  ['right',o.maxX,y,z,d,h,[1,0,0],[0,0,1],[0,1,0]],
  ['top',x,o.maxY,z,w,d,[0,1,0],[1,0,0],[0,0,1]]
 ],out=[];
 for(const [face,cx,cy,cz,a,b,n,u,v] of specs){const nx=Math.ceil(a/step),ny=Math.ceil(b/step);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const du=a*((i+.5)/nx-.5),dv=b*((j+.5)/ny-.5);
   out.push({x:cx+u[0]*du+v[0]*dv,y:cy+u[1]*du+v[1]*dv,z:cz+u[2]*du+v[2]*dv,n,face:'feature:'+o.id+':'+face,area:a*b/(nx*ny),rho:o.rho});
  }
 }return out;
}
// Visible diffuse exchange with symmetric pair scaling. The cap limits
// discrete form-factor row sums without breaking area reciprocity.
export function solveRoom(room,step=.60,bounces=4){
 const grids={},patches=[],lights=emitters(room),occluders=roomOccluders(room),portals=portalSources(room);
 const source=p=>directIrradiance(p,lights,occluders)+portalEnergy(p,portals,occluders);
 for(const face of FACES){const {w,h}=faceDimensions(room,face),nx=Math.ceil(w/step),ny=Math.ceil(h/step),grid={nx,ny,indices:new Int32Array(nx*ny).fill(-1),face};grids[face]=grid;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=facePoint(room,face,(i+.5)/nx,(j+.5)/ny);if(isOpening(room,face,p))continue;const k=patches.length;grid.indices[j*nx+i]=k;patches.push({...p,face,area:w*h/(nx*ny),rho:reflectance[face],direct:source(p)})}
 }
 for(const o of occluders)if(o.rho!==null)for(const p of featurePatches(o,step))patches.push({...p,direct:source(p)});
 const n=patches.length,weights=new Float32Array(n*n),sums=new Float64Array(n);
 for(let i=0;i<n;i++){const a=patches[i];for(let j=i+1;j<n;j++){const b=patches[j],x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d2=x*x+y*y+z*z;if(d2<.04)continue;
  const ca=dot(a.n,x,y,z),cb=-dot(b.n,x,y,z);if(ca<=0||cb<=0||segmentBlocked(a,b,occluders))continue;
  const k=ca*cb/(Math.PI*d2*d2),ab=b.area*k,ba=a.area*k;
  weights[i*n+j]=ab;weights[j*n+i]=ba;sums[i]+=ab;sums[j]+=ba;
 }}
 const scales=Float64Array.from(sums,x=>Math.min(1,.94/Math.max(x,1e-9)));let maxRow=0,maxReciprocityError=0;
 for(let i=0;i<n;i++){let sum=0;for(let j=i+1;j<n;j++){const f=Math.min(scales[i],scales[j]);weights[i*n+j]*=f;weights[j*n+i]*=f;
  maxReciprocityError=Math.max(maxReciprocityError,Math.abs(patches[i].area*weights[i*n+j]-patches[j].area*weights[j*n+i]));
 }for(let j=0;j<n;j++)sum+=weights[i*n+j];maxRow=Math.max(maxRow,sum)}
 const direct=Float32Array.from(patches,p=>p.direct),total=Float32Array.from(direct),prev=Float32Array.from(direct);
 for(let bounce=0;bounce<bounces;bounce++){const next=new Float32Array(n);for(let i=0;i<n;i++){let e=0;for(let j=0;j<n;j++)e+=weights[i*n+j]*patches[j].rho*prev[j];next[i]=e;total[i]+=e}prev.set(next)}
 const solution={room,grids,patches,direct,total,bounces,lights,occluders,portals,transport:{maxRow,maxReciprocityError}};
 // A separate receiver grid resolves area-light penumbrae and portal gradients
 // without increasing the quadratic radiosity matrix or runtime atlas size.
 solution.directGrids=buildDirectGrids(solution);
 return solution;
}
// Neutral probe for freestanding architecture integration; never modulate
// original artwork textures with the result.
export function probeIrradiance(s,p){
 const direct=directIrradiance(p,s.lights,s.occluders)+portalEnergy(p,s.portals,s.occluders);let sum=0,indirect=0;
 for(let i=0;i<s.patches.length;i++){const q=s.patches[i],x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,d2=x*x+y*y+z*z;
  if(d2<.04)continue;const a=dot(p.n,x,y,z),b=-dot(q.n,x,y,z);if(a<=0||b<=0||segmentBlocked(p,q,s.occluders))continue;
  const f=q.area*a*b/(Math.PI*d2*d2);sum+=f;indirect+=f*q.rho*s.total[i];
 }
 indirect*=Math.min(1,.94/Math.max(sum,1e-9));
 return{direct,indirect,energy:direct+indirect};
}
export function exhibitProbes(s){
 if(s.room!==0)return{};
 const sample=i=>{const a=slots(0)[i];return probeIrradiance(s,{x:a.x+a.nx*.025,y:a.y,z:a.z+a.nz*.025,n:[a.nx,0,a.nz]})};
 return{newCreations:[0,1,2].map(sample),random:sample(3)};
}
export const DIRECT_STEP=.24;
// Direct light is evaluated on a vertex-centered grid at the actual surface,
// independent of the coarser diffuse exchange patches. Grid vertices within
// ceiling/door openings are virtual receivers for edge interpolation only.
function buildDirectGrids(s){
 const grids={};
 for(const face of FACES){
  const {w,h}=faceDimensions(s.room,face),nx=Math.ceil(w/DIRECT_STEP)+1,ny=Math.ceil(h/DIRECT_STEP)+1,values=new Float32Array(nx*ny);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const p=facePoint(s.room,face,i/(nx-1),j/(ny-1));
   values[j*nx+i]=directIrradiance(p,s.lights,s.occluders)+portalEnergy(p,s.portals,s.occluders);
  }
  grids[face]={nx,ny,values};
 }
 return grids;
}
export function sampleDirect(s,face,u,v){
 const g=s.directGrids[face],x=clamp(u,0,1)*(g.nx-1),y=clamp(v,0,1)*(g.ny-1),i=Math.floor(x),j=Math.floor(y),ii=Math.min(i+1,g.nx-1),jj=Math.min(j+1,g.ny-1),a=x-i,b=y-j;
 return (g.values[j*g.nx+i]*(1-a)+g.values[j*g.nx+ii]*a)*(1-b)+(g.values[jj*g.nx+i]*(1-a)+g.values[jj*g.nx+ii]*a)*b;
}
function interpolateIndirect(s,face,u,v){
 const g=s.grids[face],x=clamp(u*g.nx-.5,0,g.nx-1),y=clamp(v*g.ny-.5,0,g.ny-1),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(x0+1,g.nx-1),y1=Math.min(y0+1,g.ny-1),a=x-x0,b=y-y0;
 let value=0,sum=0;
 for(let j=0;j<2;j++)for(let i=0;i<2;i++){
  const k=g.indices[(j?y1:y0)*g.nx+(i?x1:x0)],w=(i?a:1-a)*(j?b:1-b);
  if(k>=0){value+=(s.total[k]-s.direct[k])*w;sum+=w}
 }
 if(sum>.0001)return Math.max(0,value/sum);
 // Opening pixels are not rendered; use the nearest valid diffuse patch
 // rather than introducing a fictitious constant source there.
 let best=-1,d=Infinity;
 for(let j=0;j<g.ny;j++)for(let i=0;i<g.nx;i++){
  const k=g.indices[j*g.nx+i],q=(x-i)**2+(y-j)**2;
  if(k>=0&&q<d){d=q;best=k}
 }
 return best>=0?Math.max(0,s.total[best]-s.direct[best]):0;
}
const edgeShade=(distance,tight,broad)=>tight*Math.exp(-distance/.17)+broad*Math.exp(-distance/.68);
export function contactOcclusion(room,face,u,v){
 const {w,h}=faceDimensions(room,face),edgeU=Math.min(u,1-u)*w;
 const a=edgeShade(edgeU,.16,.075);
 const horizontal=face==='floor'||face==='ceiling';
 let b=horizontal?edgeShade(Math.min(v,1-v)*h,.18,.085):edgeShade(v*h,.20,.065)+edgeShade((1-v)*h,.13,.07);
 if(face==='floor'){
  // A real opening is not a floor/wall contact. Fade toward each jamb.
  const p=facePoint(room,face,u,v),mask=door=>{
   if(!door)return 1;
   const t=clamp((Math.abs(p.x-door.x)-HALF_DOOR+.18)/.36,0,1);
   return t*t*(3-2*t);
  };
  b=edgeShade(v*h,.18,.085)*mask(DOORS[room-1])+edgeShade((1-v)*h,.18,.085)*mask(DOORS[room]);
 }
 return Math.max(.60,(1-a)*(1-b));
}
function jambOcclusion(room,face,p){
 const door=face==='front'?DOORS[room-1]:face==='back'?DOORS[room]:null;
 if(!door)return 1;
 const dx=Math.max(0,Math.abs(p.x-door.x)-HALF_DOOR),dy=Math.max(0,p.y-door.height);
 return 1-.10*Math.exp(-Math.hypot(dx,dy)/.24);
}
// Dimensionless artistic exposure weights after the four-bounce transport
// solve. Indirect light is softened relative to direct light; corner AO
// attenuates mainly diffuse ambient. The .075 toe is not measured ambient.
export function sampleIrradiance(s,face,u,v){
 const p=facePoint(s.room,face,u,v),direct=sampleDirect(s,face,u,v),indirect=interpolateIndirect(s,face,u,v),occ=contactOcclusion(s.room,face,u,v)*jambOcclusion(s.room,face,p);
 return clamp(.92*direct*(.87+.13*occ)+.62*indirect*occ+.075,0,LIGHT_RANGE);
}
// Small neutral per-face feature fields for the architecture integrator.
// Front/back u = +X, left/right u = +Z; v = +Y; top u = +X, v = +Z.
// World-coordinate patch CENTERS, v-major order. Raw transport before
// shell exposure, not a texture to multiply into the original artworks.
export function featureFields(s){
 const groups={};
 for(let i=0;i<s.patches.length;i++){
  const p=s.patches[i];if(!p.face.startsWith('feature:'))continue;
  (groups[p.face]??=[]).push({p,e:s.total[i]});
 }
 return Object.fromEntries(Object.entries(groups).map(([key,rows])=>{
  const face=key.split(':').at(-1),u=face==='left'||face==='right'?'z':'x',v=face==='top'?'z':'y';
  const us=[...new Set(rows.map(r=>r.p[u]))].sort((a,b)=>a-b),vs=[...new Set(rows.map(r=>r.p[v]))].sort((a,b)=>a-b);
  const values=[];for(const vv of vs)for(const uu of us){const row=rows.find(r=>r.p[u]===uu&&r.p[v]===vv);values.push(Math.round(row.e*10000)/10000)}
  return[key.slice(8),{u,v,us,vs,values}];
 }));
}
// Architecture-only linear display response, before sRGB conversion.
// Hue-preserving rational shoulder; independent of artwork and global exposure.
export const DISPLAY_KNEE=.65,DISPLAY_LIMIT=.98;
export function architectureShoulder(peak){
 if(!Number.isFinite(peak)||peak<=0)return 0;
 if(peak<=DISPLAY_KNEE)return peak;
 const d=peak-DISPLAY_KNEE;
 return DISPLAY_KNEE+d/(1+d/(DISPLAY_LIMIT-DISPLAY_KNEE));
}
export const FEATURE_FACES=['front','back','left','right','top'];
// Optional tiny feature atlas. RG encodes 16-bit linear energy, so hardware
// bilinear interpolation is linear after decoding. Replicated border texels
// prevent cross-field bleeding. Original shell atlas remains unchanged.
export function packFeatureFields(fields,range=LIGHT_RANGE){
 const rows=Object.entries(fields||{});if(!rows.length)return null;
 if(!Number.isFinite(range)||range<=0)throw Error('Invalid feature light range');
 for(const [key,f] of rows){
  if(!f.us?.length||!f.vs?.length||f.values?.length!==f.us.length*f.vs.length||!f.values.every(e=>Number.isFinite(e)&&e>=0&&e<=range)||![f.us,f.vs].every(a=>a.every((v,i)=>Number.isFinite(v)&&(i===0||v>a[i-1]))))throw Error('Invalid feature field: '+key);
 }
 const width=Math.max(...rows.map(([,f])=>f.us.length+2)),height=rows.reduce((h,[,f])=>h+f.vs.length+2,0),pixels=new Uint8Array(width*height*4),regions={};
 let y=0;
 for(const [key,f] of rows){
  const nx=f.us.length,ny=f.vs.length;
  for(let j=-1;j<=ny;j++)for(let i=-1;i<=nx;i++){
   const value=f.values[clamp(j,0,ny-1)*nx+clamp(i,0,nx-1)],q=Math.round(value/range*65535),k=((y+j+1)*width+i+1)*4;
   pixels[k]=q>>8;pixels[k+1]=q&255;pixels[k+3]=255;
  }
  regions[key]={world:[f.us[0],f.vs[0],f.us[nx-1],f.vs[ny-1]],uv:[1.5/width,(y+1.5)/height,(nx+.5)/width,(y+ny+.5)/height],size:[nx,ny]};
  y+=ny+2;
 }
 return{width,height,pixels,regions,range};
}
// The runtime floor extends to the partition center while faceUV describes
// the interior. Vertices at the interior boundaries prevent stretching.
export function floorSurfaceGrid(room,{x,z,w,h}){
 const r=ROOM_INTERIORS[room],cuts=(a,b,lo,hi)=>[a,...[lo,hi].filter(q=>q>a+1e-7&&q<b-1e-7),b];
 return{x:cuts(x-w/2,x+w/2,-r.width/2,r.width/2),z:cuts(z-h/2,z+h/2,r.back,r.front)};
}
// Meet at the same neutral irradiance on both inner jamb planes; the
// extension to the partition center then has matching boundary values.
// Local transition of the solved fields, not extra light transport.
export function sampleBakedIrradiance(solutions,room,face,u,v){
 const s=solutions[room],e=sampleIrradiance(s,face,u,v);
 if(face!=='floor')return e;
 const p=facePoint(room,face,u,v),r=ROOM_INTERIORS[room];
 for(const [adj,door,d,otherV] of [[room-1,DOORS[room-1],v*r.length,1],[room+1,DOORS[room],(1-v)*r.length,0]]){
  if(!door||d>=.85)continue;
  const smooth=t=>t*t*(3-2*t),across=1-smooth(clamp((Math.abs(p.x-door.x)-HALF_DOOR)/.22,0,1));
  if(across<=0)continue;
  const toward=1-smooth(clamp(d/.85,0,1));
  const here=sampleIrradiance(s,'floor',u,otherV===1?0:1),there=sampleIrradiance(solutions[adj],'floor',u,otherV);
  return e+(.5*(here+there)-e)*across*toward;
 }
 return e;
}
export function atlasLayout({tile=TILE,wallTile=WALL_TILE,pad=PAD}={}){
 const blockW=2*(tile+2*pad),blockH=tile+2*pad+2*(wallTile+2*pad),tiles={};
 for(let room=0;room<ROOMS;room++){const bx=room*blockW;
  for(const [i,face] of FACES.entries()){const w=tile,h=i<2?tile:wallTile,row=i<2?0:i<4?1:2,x=bx+(i%2)*(tile+2*pad),y=row===0?0:tile+2*pad+(row-1)*(wallTile+2*pad);tiles[room+':'+face]={x:x+pad,y:y+pad,w,h,pad}}
 }return{width:blockW*ROOMS,height:blockH,tiles};
}
// The solved direct grid is .24m, the indirect grid .60m. A 256x160
// receiver tile still oversamples both. 12-bit linear packing preserves
// sub-byte gradients while RGBA8 hardware filtering remains linear.
export const LIGHT_DETAIL_ENCODING='rg12-linear';
export function compactLightLayout(){return atlasLayout({tile:256,wallTile:160,pad:4})}
export function encodeLight12(value,range=LIGHT_RANGE){const q=Math.round(clamp(value/range,0,1)*4095);return[q>>4,(q&15)*17,0]}
export function decodeLight12(r,g,range=LIGHT_RANGE){return (16*r+g/17)*range/4095}

export function atlasUV(layout,room,face,u,v){const t=layout.tiles[room+':'+face];return[(t.x+.5+clamp(u,0,1)*(t.w-1))/layout.width,1-(t.y+.5+(1-clamp(v,0,1))*(t.h-1))/layout.height]}
export function periodicNoise(x,y,n,seed){const wrap=i=>((i%n)+n)%n,hash=(i,j)=>{let q=Math.imul(wrap(i)+1,374761393)^Math.imul(wrap(j)+1,668265263)^Math.imul(seed,1274126177);q=Math.imul(q^(q>>>13),1274126177);return((q^(q>>>16))>>>0)/4294967295},a=x*n,b=y*n,i=Math.floor(a),j=Math.floor(b),tx=a-i,ty=b-j,s=t=>t*t*(3-2*t),mix=(v,w,t)=>v+(w-v)*t;return mix(mix(hash(i,j),hash(i+1,j),s(tx)),mix(hash(i,j+1),hash(i+1,j+1),s(tx)),s(ty))}
export function materialSample(kind,u,v){const n=(f,seed)=>periodicNoise(u,v,f,seed)-.5,macro=n(3,13)*.50+n(7,21)*.27+n(17,9)*.17,micro=n(63,7)*.18+n(139,31)*.13+n(269,41)*.09;
 if(kind==='plaster'){const t=macro*.025+micro*.075;return{rgb:[.946+t,.941+t,.931+t],height:macro*.0015+micro*.0035,roughness:.89+micro*.12}}
 const dx=Math.min(((u*2)%1+1)%1,1-((u*2)%1+1)%1),dy=Math.min(((v*2)%1+1)%1,1-((v*2)%1+1)%1),d=Math.min(dx,dy),seam=Math.exp(-Math.pow(d/.0035,2)),slab=periodicNoise((Math.floor(((u%1+1)%1)*2)+.5)/2,(Math.floor(((v%1+1)%1)*2)+.5)/2,2,29)-.5;
 const m=macro*.075+micro*.06+slab*.018-seam*.055;return{rgb:[.724+m,.720+m,.709+m],height:macro*.011+micro*.006-seam*.006,roughness:.64+macro*.12+seam*.20}
}
