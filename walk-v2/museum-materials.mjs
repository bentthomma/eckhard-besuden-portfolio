import * as T from '/vendor/three.module.min.js';
import {ROOM_HEIGHTS,bounds,WIDTH,LENGTH} from './walk-core.mjs';
import {facePoint,faceUV,faceDimensions,atlasUV,lightPanels,LIGHT_RANGE,LIGHT_Y} from './museum-light.mjs';
const url=p=>'/'+p.split('/').map(encodeURIComponent).join('/');
export async function loadMuseumMaterials(renderer){const response=await fetch('/architecture.json');if(!response.ok)throw Error('Architecture manifest unavailable');const data=await response.json(),loader=new T.TextureLoader();
 const load=async(path,color=false,tile=false)=>{const t=await loader.loadAsync(url(path));t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;if(tile)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());renderer.initTexture(t);return t};
 const light=await load(data.lightPath);light.channel=1;light.generateMipmaps=false;light.minFilter=T.LinearFilter;light.needsUpdate=true;
 const packs=Object.fromEntries(await Promise.all(Object.entries(data.materials).map(async([kind,p])=>[kind,{map:await load(p.albedo,true,true),normalMap:await load(p.normal,false,true),roughnessMap:await load(p.roughness,false,true)}])));
 const materials=new Map(),geometries=[];
 function material(room,face){
  const key=room+':'+face;if(materials.has(key))return materials.get(key);
  const floor=face==='floor',pack=floor?packs.stone:packs.plaster;
  const tints=floor?[0xf1efeb,0xebedef,0xeeeae4]:[0xfffefa,0xf9fbff,0xfffcf6];
  const m=new T.MeshBasicMaterial({color:tints[room],map:pack.map,toneMapped:true,side:T.FrontSide});
  const panels=lightPanels(room),ceiling=ROOM_HEIGHTS[room]-LIGHT_Y;
  const uniforms={irradiance:{value:light},normal:{value:pack.normalMap},rough:{value:pack.roughnessMap},range:{value:data.range},ceiling:{value:ceiling},panelA:{value:new T.Vector4(...panels[0])},panelB:{value:new T.Vector4(...(panels[1]||[0,0,0,0]))}};
  m.onBeforeCompile=shader=>{
   shader.uniforms.museumIrradiance=uniforms.irradiance;shader.uniforms.museumNormal=uniforms.normal;shader.uniforms.museumRough=uniforms.rough;shader.uniforms.museumRange=uniforms.range;shader.uniforms.museumCeiling=uniforms.ceiling;shader.uniforms.museumPanelA=uniforms.panelA;shader.uniforms.museumPanelB=uniforms.panelB;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 museumUV;\nvarying vec2 vMuseumUV;\nvarying vec3 vMuseumWorld;').replace('#include <begin_vertex>','#include <begin_vertex>\nvMuseumUV=museumUV;\nvMuseumWorld=(modelMatrix*vec4(position,1.0)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D museumIrradiance;
uniform sampler2D museumNormal;
uniform sampler2D museumRough;
uniform float museumRange;
uniform float museumCeiling;
uniform vec4 museumPanelA;
uniform vec4 museumPanelB;
varying vec2 vMuseumUV;
varying vec3 vMuseumWorld;
float panelReflect(vec2 p,vec4 panel,float feather){
 if(panel.z<0.01)return 0.0;
 vec2 d=abs(p-panel.xy)-panel.zw*.5;
 return 1.0-smoothstep(-feather,feather,max(d.x,d.y));
}`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 energy=texture2D(museumIrradiance,vMuseumUV).rgb*museumRange;
vec3 grain=texture2D(museumNormal,vMapUv).rgb*2.0-1.0;
float rough=texture2D(museumRough,vMapUv).g;
float micro=1.0+grain.y*${floor?'.055':'.045'}+grain.x*.025;
diffuseColor.rgb*=energy*${floor?'1.32':'1.46'}*micro;
${floor?`vec3 viewDir=normalize(cameraPosition-vMuseumWorld);
vec3 surfaceNormal=normalize(vec3(grain.x*.095,1.0,grain.y*.095));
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
 diffuseColor.rgb+=vec3(1.0)*reflected*fresnel*(1.0-rough*.68);
}`:'diffuseColor.rgb*=1.0+(rough-.85)*.055;'}`);
  };
  m.customProgramCacheKey=()=>floor?'museum-v44-floor':'museum-v44-plaster';
  materials.set(key,m);return m
 }
 // The visible surface uses actual full-world UVs; partition slabs sample their
 // corresponding section of the SAME baked wall rather than repeating it.
 function surface(parent,room,face,{x,y,z,w,h,rotationX=0,rotationY=0,rotationZ=0}){const g=new T.PlaneGeometry(w,h),m=new T.Mesh(g,material(room,face));m.position.set(x,y,z);m.rotation.set(rotationX,rotationY,rotationZ);m.updateMatrix();const uv=g.attributes.uv,positions=g.attributes.position,lightUV=new Float32Array(uv.count*2),v=new T.Vector3();const tile=face==='floor'?2.5:1.2;
 for(let i=0;i<uv.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(m.matrix);const [u,q]=faceUV(room,face,v),[lu,lv]=atlasUV(data.layout,room,face,u,q);lightUV[i*2]=lu;lightUV[i*2+1]=lv;const dim=faceDimensions(room,face);if(face==='floor')uv.setXY(i,(v.x+WIDTH/2)/tile,(bounds(0).front-v.z)/tile);else uv.setXY(i,u*dim.w/tile,q*dim.h/tile)}
 uv.needsUpdate=true;g.setAttribute('museumUV',new T.BufferAttribute(lightUV,2));geometries.push(g);parent.add(m);return m}
 function dispose(){light.dispose();for(const p of Object.values(packs))for(const t of Object.values(p))t.dispose();for(const m of materials.values())m.dispose();for(const g of geometries)g.dispose();}
 return{surface,dispose,manifest:data};
}
