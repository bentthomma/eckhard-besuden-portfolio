// Integrator-owned bridge from the neutral radiosity feature fields to the
// actual freestanding feature meshes. Never touches artwork or frame materials.
// One small static texture per feature. No new lighting pass or shadow map.
import {roomOccluders,LIGHT_RANGE} from './museum-light.mjs';
const FACES=['front','back','left','right','top'], GRID=32, TILE=GRID+2;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const axisKey=(axis,side)=>side+axis.toUpperCase();
function interval(xs,x){if(xs.length===1||x<=xs[0])return[0,0,0];const last=xs.length-1;if(x>=xs[last])return[last,last,0];let lo=0,hi=last;while(hi-lo>1){const m=(lo+hi)>>1;if(xs[m]<=x)lo=m;else hi=m}return[lo,hi,(x-xs[lo])/(xs[hi]-xs[lo])]}
function validField(f){return f&&['x','y','z'].includes(f.u)&&['x','y','z'].includes(f.v)&&Array.isArray(f.us)&&Array.isArray(f.vs)&&Array.isArray(f.values)&&f.us.length>0&&f.vs.length>0&&f.values.length===f.us.length*f.vs.length&&f.us.every((x,i)=>Number.isFinite(x)&&(!i||x>f.us[i-1]))&&f.vs.every((x,i)=>Number.isFinite(x)&&(!i||x>f.vs[i-1]))&&f.values.every(x=>Number.isFinite(x)&&x>=0)}
export function sampleFeatureField(f,u,v){
 const [a,b,t]=interval(f.us,u),[c,d,s]=interval(f.vs,v),n=f.us.length;
 const x=f.values[c*n+a]*(1-t)+f.values[c*n+b]*t,y=f.values[d*n+a]*(1-t)+f.values[d*n+b]*t;
 return x*(1-s)+y*s;
}
export function encodeFeatureAtlas(fields,box,range=LIGHT_RANGE){
 if(!Number.isFinite(range)||range<=0)return null;
 const faces=FACES.map(face=>fields[box.id+':'+face]);
 if(faces.some(f=>!validField(f)))return null;
 const width=TILE*FACES.length,height=TILE,data=new Uint8Array(width*height*4);
 for(let face=0;face<FACES.length;face++){
  const f=faces[face],ulo=box[axisKey(f.u,'min')],uhi=box[axisKey(f.u,'max')],vlo=box[axisKey(f.v,'min')],vhi=box[axisKey(f.v,'max')];
  if(![ulo,uhi,vlo,vhi].every(Number.isFinite)||uhi<=ulo||vhi<=vlo)return null;
  for(let y=0;y<TILE;y++)for(let x=0;x<TILE;x++){
   const u=ulo+(uhi-ulo)*clamp((x-1)/(GRID-1),0,1),v=vlo+(vhi-vlo)*clamp((y-1)/(GRID-1),0,1);
   const e=Math.round(clamp(sampleFeatureField(f,u,v)/range,0,1)*255),k=4*(y*width+face*TILE+x);data[k]=data[k+1]=data[k+2]=e;data[k+3]=255;
  }
 }
 return{data,width,height,tile:TILE,grid:GRID};
}
// Recognize only the two actual architectural slabs by their shared extents.
// A small Y tolerance includes the recessed central-wall plinth detail, but
// never matches the plinth, the basin, benches, frames, or a painting.
export function matchFeature(room,w,h,d,x,y,z,kind){
 if(room!==0||kind!=='wall')return null;
 return roomOccluders(room).find(b=>['central-wall','waterfall-back'].includes(b.id)&&
  Math.abs(x-(b.minX+b.maxX)/2)<.015&&Math.abs(z-(b.minZ+b.maxZ)/2)<.015&&
  Math.abs(w-(b.maxX-b.minX))<.015&&Math.abs(d-(b.maxZ-b.minZ))<.015&&
  Math.abs(y+h/2-b.maxY)<.015&&Math.abs(y-h/2-b.minY)<.075)||null;
}
export function patchFeatureShader(shader,uniforms){
 const v=shader.vertexShader,f=shader.fragmentShader;
 if(!v.includes('#include <common>')||!v.includes('#include <begin_vertex>')||!f.includes('#include <common>')||!f.includes('#include <opaque_fragment>'))return false;
 Object.assign(shader.uniforms,uniforms);
 shader.vertexShader=v.replace('#include <common>', '#include <common>\nvarying vec3 vV44FeatureWorld;\nvarying vec3 vV44FeatureNormal;')
 .replace('#include <begin_vertex>','#include <begin_vertex>\nvV44FeatureWorld=(modelMatrix*vec4(transformed,1.0)).xyz;\nvV44FeatureNormal=normal;');
 shader.fragmentShader=f.replace('#include <common>',`#include <common>
 uniform sampler2D v44FeatureAtlas;
 uniform vec3 v44FeatureMin,v44FeatureMax;
 uniform float v44FeatureRange;
 varying vec3 vV44FeatureWorld;
 varying vec3 vV44FeatureNormal;
 float v44FeatureIrradiance(){
  vec3 p=clamp((vV44FeatureWorld-v44FeatureMin)/(v44FeatureMax-v44FeatureMin),0.0,1.0);
  vec3 n=normalize(vV44FeatureNormal),a=abs(n);
  float face=0.0;vec2 uv=p.xy;
  if(a.y>=a.x&&a.y>=a.z){if(n.y<0.0)return .12;face=4.0;uv=p.xz;}
  else if(a.x>=a.z){face=n.x<0.0?2.0:3.0;uv=p.zy;}
  else{face=n.z<0.0?1.0:0.0;uv=p.xy;}
  vec2 at=vec2((face*${TILE}.0+1.5+uv.x*${GRID-1}.0)/${TILE*5}.0,(1.5+uv.y*${GRID-1}.0)/${TILE}.0);
  return texture2D(v44FeatureAtlas,at).r*v44FeatureRange;
 }`).replace('#include <opaque_fragment>',`// Use the neutral prepared diffuse field instead of adding it on top
 // of the runtime diffuse lighting. Keep a restrained existing specular term.
 outgoingLight=diffuseColor.rgb*v44FeatureIrradiance()*1.28
   +(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.18;
 #include <opaque_fragment>`);
 return true;
}
export function createFeatureLighting({T,manifest,room,featureMaterial}){
 const fields=manifest?.ranges?.find(r=>r.room===room)?.featureFields||{},range=manifest?.range||LIGHT_RANGE;
 const entries=[],compiled=new Set();let disposed=false;
 function attach(mesh,box){
  if(disposed||!mesh?.material?.isMeshStandardMaterial||!box||entries.some(e=>e.id===box.id))return false;
  const source=mesh.material;
  // Prefer the lighting owner's verified shared 16-bit atlas. Its texture is
  // owned by the museum loader, not by this room. The original bridge remains
  // a compatibility fallback for older manifests, never a second light pass.
  const native=featureMaterial?.(box.id,source);
  if(native&&native!==source){
   const compile=native.onBeforeCompile;
   native.onBeforeCompile=function(shader,renderer){compile.call(this,shader,renderer);compiled.add(box.id)};
   mesh.material=native;mesh.userData.featureLight=box.id;
   entries.push({id:box.id,mesh,source,material:native,texture:null,native:true});return true;
  }
  const atlas=encodeFeatureAtlas(fields,box,range);if(!atlas)return false;
  const texture=new T.DataTexture(atlas.data,atlas.width,atlas.height,T.RGBAFormat,T.UnsignedByteType);
  texture.colorSpace=T.NoColorSpace;texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  const material=source.clone();
  const uniforms={v44FeatureAtlas:{value:texture},v44FeatureMin:{value:new T.Vector3(box.minX,box.minY,box.minZ)},v44FeatureMax:{value:new T.Vector3(box.maxX,box.maxY,box.maxZ)},v44FeatureRange:{value:range}};
  material.onBeforeCompile=function(shader,renderer){source.onBeforeCompile.call(this,shader,renderer);if(patchFeatureShader(shader,uniforms))compiled.add(box.id)};
  material.customProgramCacheKey=()=>source.customProgramCacheKey()+'|v44-neutral-feature-v1';
  mesh.material=material;mesh.userData.featureLight=box.id;
  entries.push({id:box.id,mesh,source,material,texture});return true;
 }
 function dispose(){if(disposed)return;disposed=true;for(const e of entries){if(e.mesh.material===e.material)e.mesh.material=e.source;e.material.dispose();e.texture?.dispose()}entries.length=0;compiled.clear()}
 return{attach,dispose,get count(){return entries.length},get compiled(){return compiled.size},get nativeCount(){return entries.filter(e=>e.native).length}};
}
