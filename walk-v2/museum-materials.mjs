import * as T from '/vendor/three.module.min.js';
import {ROOM_HEIGHTS,bounds,WIDTH,LENGTH} from './walk-core.mjs';
import {facePoint,faceUV,faceDimensions,atlasUV,lightPanels,LIGHT_RANGE,LIGHT_Y,DISPLAY_KNEE,DISPLAY_LIMIT,FEATURE_FACES,packFeatureFields,floorSurfaceGrid,LIGHT_DETAIL_ENCODING} from './museum-light.mjs';
const url=p=>'/'+p.split('/').map(encodeURIComponent).join('/');
const shoulderGLSL=`
vec3 museumShoulder(vec3 c){
 float peak=max(c.r,max(c.g,c.b));
 float d=max(peak-${DISPLAY_KNEE},0.0);
 float mapped=min(peak,${DISPLAY_KNEE})+d/(1.0+d/${DISPLAY_LIMIT-DISPLAY_KNEE});
 return c*(mapped/max(peak,.00001));
}`;
// Explicit opt-in for static stone meshes. No automatic changes to art,
// dynamic water, foliage or other meshes. Source maps remain caller-owned.
function featureMaterialFor(T,atlas,texture,id,source){
 const regions=FEATURE_FACES.map(face=>atlas.regions[id+':'+face]);
 if(regions.some(r=>!r))return null;
 const bump=source.bumpMap&&Number.isFinite(source.bumpScale)&&source.bumpScale!==0?source.bumpMap:null;
 if(bump&&bump.matrixAutoUpdate)bump.updateMatrix();
 const panels=lightPanels(0),panel=new T.Vector3(panels[0][0],ROOM_HEIGHTS[0]-LIGHT_Y,panels[0][1]);
 const m=new T.MeshBasicMaterial({color:source.color??0xffffff,map:source.map??null,alphaMap:source.alphaMap??null,
  opacity:source.opacity??1,transparent:source.transparent??false,alphaTest:source.alphaTest??0,
  depthWrite:source.depthWrite??true,depthTest:source.depthTest??true,side:source.side??T.FrontSide,
  vertexColors:source.vertexColors??false,toneMapped:false});
 m.name='Museum baked feature: '+id;
 m.onBeforeCompile=shader=>{
  shader.uniforms.featureAtlas={value:texture};
  shader.uniforms.featureRange={value:atlas.range};
  shader.uniforms.featureWorld={value:regions.map(r=>new T.Vector4(...r.world))};
  shader.uniforms.featureUV={value:regions.map(r=>new T.Vector4(...r.uv))};
  if(bump){shader.uniforms.featureBump={value:bump};shader.uniforms.featureBumpTransform={value:bump.matrix};shader.uniforms.featureBumpScale={value:Math.max(-.006,Math.min(.006,source.bumpScale))};shader.uniforms.featureEmitter={value:panel};}
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFeatureWorld;\nvarying vec3 vFeatureNormal;'+(bump?'\nuniform mat3 featureBumpTransform;\nvarying vec2 vFeatureBumpUV;':''))
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvFeatureWorld=(modelMatrix*vec4(position,1.0)).xyz;\nvFeatureNormal=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);'+(bump?'\nvFeatureBumpUV=(featureBumpTransform*vec3(uv,1.0)).xy;':''));
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D featureAtlas;
uniform float featureRange;
uniform vec4 featureWorld[5];
uniform vec4 featureUV[5];
varying vec3 vFeatureWorld;
varying vec3 vFeatureNormal;
${bump?`uniform sampler2D featureBump;
uniform float featureBumpScale;
uniform vec3 featureEmitter;
varying vec2 vFeatureBumpUV;
// World-space height gradient, bounded relative to the geometric normal.
vec3 featureReliefNormal(vec3 n){
 float h=texture2D(featureBump,vFeatureBumpUV).r*featureBumpScale;
 vec3 dx=dFdx(vFeatureWorld),dy=dFdy(vFeatureWorld);
 vec3 r1=cross(dy,n),r2=cross(n,dx);
 float det=dot(dx,r1);
 vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
 return normalize(n-grad/max(abs(det),.00000001));
}`:''}
${shoulderGLSL}
float featureSample(vec2 p,vec4 world,vec4 tex){
 vec2 t=clamp((p-world.xy)/max(world.zw-world.xy,vec2(.00001)),0.0,1.0);
 vec2 q=texture2D(featureAtlas,mix(tex.xy,tex.zw,t)).rg;
 return dot(q,vec2(65280.0,255.0))*featureRange/65535.0;
}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 featureN=normalize(vFeatureNormal),featureP=vFeatureWorld;
vec3 featureWeight=featureN*featureN;
float ex=featureN.x<0.0?featureSample(featureP.zy,featureWorld[2],featureUV[2]):featureSample(featureP.zy,featureWorld[3],featureUV[3]);
float ez=featureN.z<0.0?featureSample(featureP.xy,featureWorld[1],featureUV[1]):featureSample(featureP.xy,featureWorld[0],featureUV[0]);
float ey=featureN.y>0.0?featureSample(featureP.xz,featureWorld[4],featureUV[4]):.12;
float e=dot(featureWeight,vec3(ex,ey,ez));
// Neutral baked diffuse; no duplicate global or colored point lights.
float relief=1.0;
${bump?`vec3 reliefN=featureReliefNormal(featureN);
vec3 l=normalize(featureEmitter-featureP);
relief+=clamp((dot(reliefN,l)-dot(featureN,l))*.60,-.105,.105);`:''}
diffuseColor.rgb=museumShoulder(diffuseColor.rgb*(.82*e+.075)*relief);`);
 };
 m.customProgramCacheKey=()=>bump?'museum-v44d-feature-relief':'museum-v44d-feature-flat';
 return m;
}
export async function loadMuseumMaterials(renderer){const response=await fetch('/architecture.json');if(!response.ok)throw Error('Architecture manifest unavailable');const data=await response.json(),loader=new T.TextureLoader();
 const compact=data.lightDetail?.encoding===LIGHT_DETAIL_ENCODING&&data.lightDetail?.path&&data.lightDetail?.layout?data.lightDetail:null;
 const layout=compact?.layout||data.layout;
 const load=async(path,color=false,tile=false,baked=false)=>{
  const t=await loader.loadAsync(url(path));t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;
  if(tile){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
  if(baked){t.channel=1;t.generateMipmaps=false;t.minFilter=T.LinearFilter;}
  renderer.initTexture(t);return t;
 };
 const light=await load(compact?.path||data.lightPath,false,false,true);
 const packs=Object.fromEntries(await Promise.all(Object.entries(data.materials).map(async([kind,p])=>{
  const packed=data.materialDetailEncoding==='normal-xy-roughness-b'&&!!p.detail;
  return[kind,{map:await load(p.albedo,true,true),normalMap:await load(packed?p.detail:p.normal,false,true),roughnessMap:packed?null:await load(p.roughness,false,true),packed}];
 })));
 const materials=new Map(),geometries=[],featureMaterials=new Set();let featureTexture=null,featureAtlas=null;
 function material(room,face){
  const key=room+':'+face;if(materials.has(key))return materials.get(key);
  const floor=face==='floor',pack=floor?packs.stone:packs.plaster;
  const tints=floor?[0xf1efeb,0xebedef,0xeeeae4]:[0xfffefa,0xf9fbff,0xfffcf6];
  // Grazing-angle MSAA depth interpolation can expose the structural slab
  // behind the 1.5 mm ceiling finish at cell edges. A slope-scaled depth bias
  // on the opaque ceiling only avoids this without moving the surface,
  // changing the aperture, UVs, lighting, collision or global AA.
  const m=new T.MeshBasicMaterial({color:tints[room],map:pack.map,toneMapped:false,side:T.FrontSide,
   polygonOffset:face==='ceiling',polygonOffsetFactor:face==='ceiling'?-2:0,polygonOffsetUnits:face==='ceiling'?-2:0});
  const panels=lightPanels(room),ceiling=ROOM_HEIGHTS[room]-LIGHT_Y;
  const origin=facePoint(room,face,0,0),alongU=facePoint(room,face,1,0),alongV=facePoint(room,face,0,1);
  const axis=p=>new T.Vector3(p.x-origin.x,p.y-origin.y,p.z-origin.z).normalize();
  const uniforms={irradiance:{value:light},normal:{value:pack.normalMap},rough:{value:pack.roughnessMap||pack.normalMap},range:{value:data.range},ceiling:{value:ceiling},panelA:{value:new T.Vector4(...panels[0])},panelB:{value:new T.Vector4(...(panels[1]||[0,0,0,0]))},geometricNormal:{value:new T.Vector3(...origin.n)},tangent:{value:axis(alongU)},bitangent:{value:axis(alongV)}};
  m.onBeforeCompile=shader=>{
   shader.uniforms.museumIrradiance=uniforms.irradiance;shader.uniforms.museumNormal=uniforms.normal;shader.uniforms.museumRough=uniforms.rough;shader.uniforms.museumRange=uniforms.range;shader.uniforms.museumCeiling=uniforms.ceiling;shader.uniforms.museumPanelA=uniforms.panelA;shader.uniforms.museumPanelB=uniforms.panelB;shader.uniforms.museumGeometricNormal=uniforms.geometricNormal;shader.uniforms.museumTangent=uniforms.tangent;shader.uniforms.museumBitangent=uniforms.bitangent;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 museumUV;\nvarying vec2 vMuseumUV;\nvarying vec3 vMuseumWorld;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMuseumUV=museumUV;\nvMuseumWorld=(modelMatrix*vec4(position,1.0)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D museumIrradiance;
uniform sampler2D museumNormal;
uniform sampler2D museumRough;
uniform float museumRange;
uniform float museumCeiling;
uniform vec4 museumPanelA;
uniform vec4 museumPanelB;
uniform vec3 museumGeometricNormal;
uniform vec3 museumTangent;
uniform vec3 museumBitangent;
varying vec2 vMuseumUV;
varying vec3 vMuseumWorld;
${shoulderGLSL}
float panelReflect(vec2 p,vec4 panel,float feather){
 if(panel.z<0.01)return 0.0;
 vec2 d=abs(p-panel.xy)-panel.zw*.5;
 return 1.0-smoothstep(-feather,feather,max(d.x,d.y));
}
vec2 reliefResponse(vec4 panel,vec3 n){
 if(panel.z<.01)return vec2(0.0);
 vec3 delta=vec3(panel.x,museumCeiling,panel.y)-vMuseumWorld;
 float d2=max(dot(delta,delta),.25);
 vec3 l=delta*inversesqrt(d2);
 float geom=max(dot(museumGeometricNormal,l),0.0);
 float weight=panel.z*panel.w/d2*geom;
 float change=clamp((dot(n,l)-geom)*.75,-.18,.18);
 return vec2(change*weight,weight);
}`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 encodedLight=texture2D(museumIrradiance,vMuseumUV).rgb;
vec3 energy=${compact?'vec3(dot(encodedLight.rg,vec2(4080.0,15.0))/4095.0)':'encodedLight'}*museumRange;
vec3 detail=texture2D(museumNormal,vMapUv).rgb;
vec3 grain=detail*2.0-1.0;
float rough=${pack.packed?'detail.b':'texture2D(museumRough,vMapUv).g'};
// The tangent frame follows the material UVs, including the -Z
// floor bitangent. Normal channels are not treated as arbitrary AO.
vec3 surfaceNormal=normalize(museumGeometricNormal+(${floor?'.52':'.36'})*(grain.x*museumTangent+grain.y*museumBitangent));
vec2 relief=reliefResponse(museumPanelA,surfaceNormal)+reliefResponse(museumPanelB,surfaceNormal);
float micro=1.0+relief.x/max(relief.y,.35);
diffuseColor.rgb*=energy*${floor?'1.25':face==='ceiling'?'1.10':'1.28'}*micro;
${floor?`vec3 viewDir=normalize(cameraPosition-vMuseumWorld);
vec3 reflection=reflect(-viewDir,surfaceNormal);
if(reflection.y>.04){
 float travel=(museumCeiling-vMuseumWorld.y)/reflection.y;
 vec2 at=vMuseumWorld.xz+reflection.xz*travel;
 float feather=.26+rough*.95;
 vec2 apertureAt=vMuseumWorld.xz+reflection.xz*((museumCeiling-${-LIGHT_Y}-vMuseumWorld.y)/reflection.y);
 float a=min(panelReflect(at,museumPanelA,feather),panelReflect(apertureAt,museumPanelA,feather));
 float b=min(panelReflect(at,museumPanelB,feather),panelReflect(apertureAt,museumPanelB,feather));
 float reflected=max(a,b);
 float fresnel=.025+.06*pow(1.0-max(dot(viewDir,surfaceNormal),0.0),5.0);
 // Suppress analytic highlights in deeply shadowed receivers.
 diffuseColor.rgb+=vec3(1.0)*reflected*fresnel*(1.0-rough*.68)*smoothstep(.14,.70,energy.r);
}`:'diffuseColor.rgb*=1.0+(rough-.85)*.055;'}
diffuseColor.rgb=museumShoulder(diffuseColor.rgb);`);
  };
  m.customProgramCacheKey=()=>['museum-v44e',floor?'floor':face==='ceiling'?'ceiling':'wall',compact?'rg12':'rgb8',pack.packed?'packed':'separate'].join('-');
  materials.set(key,m);return m
 }
 // Optional finish for the integrator's corrected ceilingRevealBoxes.
 // World-height gradient stands in for diffuse light from the adjacent
 // luminous panel. No extra light, texture, shadow map or render pass.
 function revealMaterial(room){
  const key=room+':reveal';if(materials.has(key))return materials.get(key);
  const m=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  m.onBeforeCompile=shader=>{
   shader.uniforms.revealBase={value:ROOM_HEIGHTS[room]};
   shader.uniforms.revealDepth={value:-LIGHT_Y};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vRevealY;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvRevealY=(modelMatrix*vec4(position,1.0)).y;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float revealBase;\nuniform float revealDepth;\nvarying float vRevealY;')
    .replace('#include <map_fragment>',`#include <map_fragment>
float revealT=smoothstep(0.0,1.0,clamp((vRevealY-revealBase)/revealDepth,0.0,1.0));
diffuseColor.rgb*=mix(vec3(.34,.337,.329),vec3(.70,.694,.676),revealT);`);
  };
  m.customProgramCacheKey=()=>'museum-v44-reveal';
  materials.set(key,m);return m;
 }
 // The visible surface uses actual full-world UVs; partition slabs sample their
 // corresponding section of the SAME baked wall rather than repeating it.
 function surface(parent,room,face,{x,y,z,w,h,rotationX=0,rotationY=0,rotationZ=0}){
 const cuts=face==='floor'&&Math.abs(rotationX+Math.PI/2)<1e-7&&rotationY===0&&rotationZ===0?floorSurfaceGrid(room,{x,z,w,h}):null;
 const g=new T.PlaneGeometry(w,h,cuts?cuts.x.length-1:1,cuts?cuts.z.length-1:1);
 if(cuts){const pos=g.attributes.position,nx=cuts.x.length;for(let i=0;i<pos.count;i++)pos.setXYZ(i,cuts.x[i%nx]-x,z-cuts.z[Math.floor(i/nx)],0);pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}
 const m=new T.Mesh(g,material(room,face));m.position.set(x,y,z);m.rotation.set(rotationX,rotationY,rotationZ);m.updateMatrix();const uv=g.attributes.uv,positions=g.attributes.position,lightUV=new Float32Array(uv.count*2),v=new T.Vector3();const tile=face==='floor'?2.5:1.2;
 for(let i=0;i<uv.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(m.matrix);const [u,q]=faceUV(room,face,v),[lu,lv]=atlasUV(layout,room,face,u,q);lightUV[i*2]=lu;lightUV[i*2+1]=lv;const dim=faceDimensions(room,face);if(face==='floor')uv.setXY(i,(v.x+WIDTH/2)/tile,(bounds(0).front-v.z)/tile);else uv.setXY(i,u*dim.w/tile,q*dim.h/tile)}
 uv.needsUpdate=true;g.setAttribute('museumUV',new T.BufferAttribute(lightUV,2));geometries.push(g);parent.add(m);return m}
 // Lazy allocation; returns null for an older manifest/missing feature.
 function featureMaterial(id,source){
  if(!source)return null;
  if(!featureAtlas){const fields=Object.assign({},...data.ranges.map(r=>r.featureFields||{}));featureAtlas=packFeatureFields(fields,data.range);}
  if(!featureAtlas||FEATURE_FACES.some(f=>!featureAtlas.regions[id+':'+f]))return null;
  if(!featureTexture){featureTexture=new T.DataTexture(featureAtlas.pixels,featureAtlas.width,featureAtlas.height,T.RGBAFormat,T.UnsignedByteType);featureTexture.colorSpace=T.NoColorSpace;featureTexture.minFilter=featureTexture.magFilter=T.LinearFilter;featureTexture.generateMipmaps=false;featureTexture.needsUpdate=true;renderer.initTexture(featureTexture);}
  const material=featureMaterialFor(T,featureAtlas,featureTexture,id,source);
  if(material){featureMaterials.add(material);const forget=()=>{featureMaterials.delete(material);material.removeEventListener('dispose',forget)};material.addEventListener('dispose',forget);}
  return material;
 }
 function dispose(){featureTexture?.dispose();for(const m of featureMaterials)m.dispose();featureMaterials.clear();light.dispose();for(const p of Object.values(packs))for(const t of [p.map,p.normalMap,p.roughnessMap])t?.dispose();for(const m of materials.values())m.dispose();for(const g of geometries)g.dispose();}
 return{surface,featureMaterial,revealMaterial,dispose,manifest:data};
}
