import {WIDTH,LENGTH,ROOM_HEIGHTS,bounds,DOORS,HALF_DOOR,ROOMS,clamp,ROOM_INTERIORS} from './walk-core.mjs';
export const FACES=['floor','ceiling','left','right','front','back'];
export const WALL_INSET=.14, LIGHT_Y=-.18, LIGHT_RANGE=3.2, TILE=384, WALL_TILE=224, PAD=4;
export const reflectance={floor:.50,ceiling:.85,left:.80,right:.80,front:.80,back:.80};
// 01 longitudinal light court; 02 twin wall-washing slots; 03 a broad transverse field towards Random.
export function lightPanels(room){const {front,back}=bounds(room),mid=(front+back)/2;return room===0?[[.25,mid+.10,2.8,6.6]]:room===1?[[-2.85,mid,1.7,7.5],[2.85,mid,1.7,7.5]]:[[0,mid-2.05,6.2,2.45],[0,mid+1.70,4.8,2.1]]}
const LIGHT_POWER=[3.75,3.95,4.15];
// Exact rectangular ceiling tessellation around the recessed apertures.
export function ceilingCells(room){const r=ROOM_INTERIORS[room],panels=lightPanels(room),half=r.width/2,xs=[-half,half],zs=[r.back,r.front];for(const [x,z,w,d] of panels){xs.push(x-w/2,x+w/2);zs.push(z-d/2,z+d/2)}xs.sort((a,b)=>a-b);zs.sort((a,b)=>a-b);const out=[];for(let i=1;i<xs.length;i++)for(let j=1;j<zs.length;j++){const w=xs[i]-xs[i-1],d=zs[j]-zs[j-1],x=(xs[i]+xs[i-1])/2,z=(zs[j]+zs[j-1])/2;if(w<1e-7||d<1e-7||panels.some(p=>Math.abs(x-p[0])<p[2]/2&&Math.abs(z-p[1])<p[3]/2))continue;out.push({x,z,w,d})}return out}
export function faceDimensions(room,face){const r=ROOM_INTERIORS[room];return face==='floor'||face==='ceiling'?{w:r.width,h:r.length}:{w:face==='left'||face==='right'?r.length:r.width,h:r.height}}
export function facePoint(room,face,u,v){const r=ROOM_INTERIORS[room],f=r.front,b=r.back,half=r.width/2,w=r.width,l=r.length,h=r.height;
 switch(face){case'floor':return{x:-half+w*u,y:0,z:f-l*v,n:[0,1,0]};case'ceiling':return{x:-half+w*u,y:h,z:b+l*v,n:[0,-1,0]};case'left':return{x:-half,y:h*v,z:f-l*u,n:[1,0,0]};case'right':return{x:half,y:h*v,z:b+l*u,n:[-1,0,0]};case'front':return{x:half-w*u,y:h*v,z:f,n:[0,0,-1]};case'back':return{x:-half+w*u,y:h*v,z:b,n:[0,0,1]};default:throw Error('Unknown surface')}}
export function faceUV(room,face,p){const r=ROOM_INTERIORS[room],f=r.front,b=r.back,half=r.width/2,w=r.width,l=r.length,h=r.height;
 switch(face){case'floor':return[(p.x+half)/w,(f-p.z)/l];case'ceiling':return[(p.x+half)/w,(p.z-b)/l];case'left':return[(f-p.z)/l,p.y/h];case'right':return[(p.z-b)/l,p.y/h];case'front':return[(half-p.x)/w,p.y/h];case'back':return[(p.x+half)/w,p.y/h];default:throw Error('Unknown surface')}}
export function isOpening(room,face,p){if(face==='ceiling')return lightPanels(room).some(([x,z,w,d])=>Math.abs(p.x-x)<w/2&&Math.abs(p.z-z)<d/2);const door=face==='front'?DOORS[room-1]:face==='back'?DOORS[room]:null;return !!door&&Math.abs(p.x-door.x)<HALF_DOOR&&p.y<door.height}
const dot=(n,x,y,z)=>n[0]*x+n[1]*y+n[2]*z;
export function emitters(room){const out=[],ceiling=ROOM_HEIGHTS[room],y=ceiling-LIGHT_Y;for(const panel of lightPanels(room)){const [cx,cz,w,h]=panel,nx=7,nz=9,area=w*h/(nx*nz);for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)out.push({x:cx+w*((i+.5)/nx-.5),y,z:cz+h*((j+.5)/nz-.5),area,power:LIGHT_POWER[room],panel,ceiling})}return out}
export function directIrradiance(p,lights){let sum=0;for(const q of lights){const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z,r2=x*x+y*y+z*z;if(r2<.0025||y<=0)continue;if(q.panel&&p.y<q.ceiling){const t=(q.ceiling-p.y)/y,[cx,cz,w,d]=q.panel;if(Math.abs(p.x+x*t-cx)>w/2||Math.abs(p.z+z*t-cz)>d/2)continue}const a=dot(p.n,x,y,z);if(a<=0)continue;sum+=q.power*q.area*a*y/(Math.PI*r2*r2)}return sum}
// The existing rooms are convex shells. Openings are omitted from receiving
// patches. Cosine form factors exchange diffuse light inside each room.
// Four reflected-light iterations conserve the normalized diffuse energy.
export function solveRoom(room,step=.60,bounces=4){
 const grids={},patches=[],lights=emitters(room);
 for(const face of FACES){const {w,h}=faceDimensions(room,face),nx=Math.ceil(w/step),ny=Math.ceil(h/step),grid={nx,ny,indices:new Int32Array(nx*ny).fill(-1),face};grids[face]=grid;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const p=facePoint(room,face,(i+.5)/nx,(j+.5)/ny);if(isOpening(room,face,p))continue;const k=patches.length;grid.indices[j*nx+i]=k;patches.push({...p,face,area:w*h/(nx*ny),rho:reflectance[face],direct:directIrradiance(p,lights)})}}
 const n=patches.length,weights=new Float32Array(n*n);
 for(let i=0;i<n;i++){const a=patches[i];let sum=0;for(let j=0;j<n;j++){if(i===j)continue;const b=patches[j],x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d2=x*x+y*y+z*z;if(d2<.04)continue;const ca=dot(a.n,x,y,z),cb=-dot(b.n,x,y,z);if(ca<=0||cb<=0)continue;const f=b.area*ca*cb/(Math.PI*d2*d2);weights[i*n+j]=f;sum+=f}if(sum>.94)for(let j=0;j<n;j++)weights[i*n+j]*=.94/sum}
 const direct=Float32Array.from(patches,p=>p.direct),total=Float32Array.from(direct),prev=Float32Array.from(direct);
 for(let bounce=0;bounce<bounces;bounce++){const next=new Float32Array(n);for(let i=0;i<n;i++){let e=0;for(let j=0;j<n;j++)e+=weights[i*n+j]*patches[j].rho*prev[j];next[i]=e;total[i]+=e}prev.set(next)}
 return{room,grids,patches,direct,total,bounces,lights};
}
function interpolate(solution,face,u,v){const g=solution.grids[face],x=clamp(u*g.nx-.5,0,g.nx-1),y=clamp(v*g.ny-.5,0,g.ny-1),x0=Math.floor(x),y0=Math.floor(y);let value=0,sum=0;
 for(const [ix,wx] of [[x0,1-(x-x0)],[Math.min(g.nx-1,x0+1),x-x0]])for(const [iy,wy] of [[y0,1-(y-y0)],[Math.min(g.ny-1,y0+1),y-y0]]){const k=g.indices[iy*g.nx+ix],w=wx*wy;if(k>=0){value+=solution.total[k]*w;sum+=w}}
 if(sum>.0001)return value/sum;for(let r=1;r<5;r++)for(let j=Math.max(0,y0-r);j<=Math.min(g.ny-1,y0+r);j++)for(let i=Math.max(0,x0-r);i<=Math.min(g.nx-1,x0+r);i++){const k=g.indices[j*g.nx+i];if(k>=0)return solution.total[k]}return .45
}
export function contactOcclusion(room,face,u,v){const {w,h}=faceDimensions(room,face),edgeU=Math.min(u,1-u)*w,edgeV=Math.min(v,1-v)*h;
 // Contact attenuation is a deliberately subtle analytic approximation;
 // the diffuse bounce solution supplies the large-scale light.
 const a=.17*Math.exp(-edgeU/.22),b=(face==='floor'?.20:face==='ceiling'?.13:.15)*Math.exp(-edgeV/.19);return Math.max(.63,1-a-b)
}
export function sampleIrradiance(s,face,u,v){const p=facePoint(s.room,face,u,v),energy=interpolate(s,face,u,v);let e=(energy*.76+.095)*contactOcclusion(s.room,face,u,v);
 // A softer falloff beneath a doorway and a slightly warm diffuse fill.
 if(isOpening(s.room,face,p))e*=.8;const door=face==='front'?DOORS[s.room-1]:face==='back'?DOORS[s.room]:null;if(door){const dx=Math.max(0,Math.abs(p.x-door.x)-HALF_DOOR),dy=Math.max(0,p.y-door.height);const rim=Math.hypot(dx,dy);e*=1-.13*Math.exp(-rim/.27)}return clamp(e,0,LIGHT_RANGE)}
export function atlasLayout(){const blockW=2*(TILE+2*PAD),blockH=TILE+2*PAD+2*(WALL_TILE+2*PAD),tiles={};for(let room=0;room<ROOMS;room++){const bx=room*blockW;for(const [i,face] of FACES.entries()){const w=TILE,h=i<2?TILE:WALL_TILE,row=i<2?0:i<4?1:2,x=bx+(i%2)*(TILE+2*PAD),y=row===0?0:TILE+2*PAD+(row-1)*(WALL_TILE+2*PAD);tiles[room+':'+face]={x:x+PAD,y:y+PAD,w,h,pad:PAD}}}return{width:blockW*ROOMS,height:blockH,tiles}}
export function atlasUV(layout,room,face,u,v){const t=layout.tiles[room+':'+face];return[(t.x+.5+clamp(u,0,1)*(t.w-1))/layout.width,1-(t.y+.5+(1-clamp(v,0,1))*(t.h-1))/layout.height]}
export function periodicNoise(x,y,n,seed){const wrap=i=>((i%n)+n)%n,hash=(i,j)=>{let q=Math.imul(wrap(i)+1,374761393)^Math.imul(wrap(j)+1,668265263)^Math.imul(seed,1274126177);q=Math.imul(q^(q>>>13),1274126177);return((q^(q>>>16))>>>0)/4294967295},a=x*n,b=y*n,i=Math.floor(a),j=Math.floor(b),tx=a-i,ty=b-j,s=t=>t*t*(3-2*t),mix=(v,w,t)=>v+(w-v)*t;return mix(mix(hash(i,j),hash(i+1,j),s(tx)),mix(hash(i,j+1),hash(i+1,j+1),s(tx)),s(ty))}
export function materialSample(kind,u,v){const n=(f,seed)=>periodicNoise(u,v,f,seed)-.5,macro=n(3,13)*.50+n(7,21)*.27+n(17,9)*.17,micro=n(63,7)*.18+n(139,31)*.13+n(269,41)*.09;
 if(kind==='plaster'){const t=macro*.025+micro*.075;return{rgb:[.946+t,.941+t,.931+t],height:macro*.0015+micro*.0035,roughness:.89+micro*.12}}
 const dx=Math.min(((u*2)%1+1)%1,1-((u*2)%1+1)%1),dy=Math.min(((v*2)%1+1)%1,1-((v*2)%1+1)%1),d=Math.min(dx,dy),seam=Math.exp(-Math.pow(d/.0035,2)),slab=periodicNoise((Math.floor(((u%1+1)%1)*2)+.5)/2,(Math.floor(((v%1+1)%1)*2)+.5)/2,2,29)-.5;
 const m=macro*.075+micro*.06+slab*.018-seam*.055;return{rgb:[.724+m,.720+m,.709+m],height:macro*.011+micro*.006-seam*.006,roughness:.64+macro*.12+seam*.20}
}
