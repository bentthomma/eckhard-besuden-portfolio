import * as T from '/vendor/three.module.min.js';
import {ROOM_HEIGHTS,bounds,WIDTH,LENGTH} from './walk-core.mjs';
import {facePoint,faceUV,faceDimensions,atlasUV,lightPanels,LIGHT_RANGE} from './museum-light.mjs';
const url=p=>'/'+p.split('/').map(encodeURIComponent).join('/');
export async function loadMuseumMaterials(renderer){const response=await fetch('/architecture.json');if(!response.ok)throw Error('Architecture manifest unavailable');const data=await response.json(),loader=new T.TextureLoader();
 const load=async(path,color=false,tile=false)=>{const t=await loader.loadAsync(url(path));t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;if(tile)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());renderer.initTexture(t);return t};
 const light=await load(data.lightPath);light.channel=1;light.generateMipmaps=false;light.minFilter=T.LinearFilter;light.needsUpdate=true;
 const packs=Object.fromEntries(await Promise.all(Object.entries(data.materials).map(async([kind,p])=>[kind,{map:await load(p.albedo,true,true),normalMap:await load(p.normal,false,true),roughnessMap:await load(p.roughness,false,true)}])));
 const environments=[],materials=new Map(),geometries=[];
 // A room-local environment probe represents the diffuse ceiling light and
 // neutral walls; not a mirror capture or an invented artwork reflection.
 for(let i=0;i<3;i++){const w=128,h=64,pixels=new Float32Array(w*h*4),room=bounds(i),mid=(room.front+room.back)/2,ceiling=ROOM_HEIGHTS[i],panels=lightPanels(i);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const theta=Math.PI*(y+.5)/h,phi=2*Math.PI*(x+.5)/w-Math.PI,dy=Math.cos(theta),dx=Math.sin(theta)*Math.cos(phi),dz=Math.sin(theta)*Math.sin(phi),k=(y*w+x)*4;let level=dy<-.2?.28:.47;
 if(dy>.08){const t=(ceiling-1.1)/dy,px=dx*t,pz=mid+dz*t;for(const [cx,cz,pw,ph] of panels)if(Math.abs(px-cx)<pw*.5&&Math.abs(pz-cz)<ph*.5){level=3.0;break}}pixels[k]=level;pixels[k+1]=level*.975;pixels[k+2]=level*.925;pixels[k+3]=1}
 const raw=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType);raw.mapping=T.EquirectangularReflectionMapping;raw.colorSpace=T.LinearSRGBColorSpace;raw.needsUpdate=true;const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromEquirectangular(raw);raw.dispose();pmrem.dispose();environments.push(target)}
 function material(room,face){const key=room+':'+face;if(materials.has(key))return materials.get(key);const floor=face==='floor',pack=floor?packs.stone:packs.plaster,m=new T.MeshStandardMaterial({color:0xffffff,...pack,normalScale:new T.Vector2(floor?.52:.28,floor?.52:.28),roughness:1,metalness:0,lightMap:light,lightMapIntensity:data.range,envMap:environments[room].texture,envMapIntensity:floor?.19:.035,toneMapped:true,side:T.FrontSide});materials.set(key,m);return m}
 // The visible surface uses actual full-world UVs; partition slabs sample their
 // corresponding section of the SAME baked wall rather than repeating it.
 function surface(parent,room,face,{x,y,z,w,h,rotationX=0,rotationY=0,rotationZ=0}){const g=new T.PlaneGeometry(w,h),m=new T.Mesh(g,material(room,face));m.position.set(x,y,z);m.rotation.set(rotationX,rotationY,rotationZ);m.updateMatrix();const uv=g.attributes.uv,positions=g.attributes.position,lightUV=new Float32Array(uv.count*2),v=new T.Vector3();const tile=face==='floor'?2.4:1.2;
 for(let i=0;i<uv.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(m.matrix);const [u,q]=faceUV(room,face,v),[lu,lv]=atlasUV(data.layout,room,face,u,q);lightUV[i*2]=lu;lightUV[i*2+1]=lv;const dim=faceDimensions(room,face);uv.setXY(i,u*dim.w/tile,q*dim.h/tile)}
 uv.needsUpdate=true;g.setAttribute('uv1',new T.BufferAttribute(lightUV,2));geometries.push(g);parent.add(m);return m}
 function dispose(){light.dispose();for(const p of Object.values(packs))for(const t of Object.values(p))t.dispose();for(const m of materials.values())m.dispose();for(const g of geometries)g.dispose();for(const e of environments)e.dispose()}
 return{surface,dispose,manifest:data};
}
