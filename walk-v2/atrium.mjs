// Local material/geometry detail only. All dimensions originate in walk-core.
// Water is an analytic optical approximation, not a planar reflection or fluid simulation.
import {ATRIUM,lineOfSight} from './walk-core.mjs';

const TAU=2*Math.PI;
function rng(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
export const ATRIUM_DETAIL=Object.freeze({waterHz:24,leafCount:480,branchCount:20,stoneSize:256,oakWidth:512,oakHeight:128});

// Narrow indoor multi-stem tree: a clear stem, irregular clusters, tapered tips.
// Keep even the leaf tips inside the existing square navigation footprint.
export function foliageLayout(index,r){
 const random=rng(151+index*83),clusters=[],leaves=[],branches=[];
 const n=ATRIUM_DETAIL.branchCount,phase=random()*TAU;
 for(let i=0;i<n;i++){
  const t=i/(n-1),angle=phase+i*2.399963+(.5-random())*.42;
  const radius=r*(.37+.47*Math.pow(Math.sin(Math.PI*t),.75))*(.8+.2*random());
  const y=1.49+t*1.01+(.5-random())*.11;
  const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
  clusters.push({x,y,z,angle});
  branches.push({from:[0,y-.24,0],to:[x,y,z],radius:.014-.008*t});
 }
 for(let i=0;i<ATRIUM_DETAIL.leafCount;i++){
  const c=clusters[i%n],angle=random()*TAU,spread=Math.sqrt(random())*r*.48;
  let x=c.x+Math.cos(angle)*spread,z=c.z+Math.sin(angle)*spread;
  const length=.087+random()*.041,width=.043+random()*.029;
  const limit=r-Math.hypot(length,width)/2-.008,rad=Math.hypot(x,z);
  if(rad>limit){x*=limit/rad;z*=limit/rad}
  leaves.push({x,y:c.y+(random()-.5)*.28,z,length,width,
   yaw:c.angle+(random()-.5)*3.5,pitch:(random()-.5)*1.65,roll:(random()-.5)*1.5,
   hue:.21+random()*.067,saturation:.28+random()*.24,lightness:.31+random()*.20});
 }
 return {leaves,branches};
}

// UV and world position share a single cheap vertex program. The reflected
// skylight is a broad analytic lobe; no scene copy, RTT, video or shadow map.
const vertex=/* glsl */`
 varying vec2 v; varying vec3 world;
 void main(){v=uv;world=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const waterCommon=/* glsl */`
 uniform float t; varying vec2 v; varying vec3 world;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float filmNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 float fresnel(vec3 n,vec3 eye){return .02+.98*pow(1.-clamp(dot(n,eye),0.,1.),5.);}
`;
export const verticalWater=waterCommon+/* glsl */`
 void main(){
  // v.y increases upwards. Positive time in the advected coordinate moves
  // the texture downwards. The warp is correlated along each narrow stream.
  float y=v.y+t*.24;
  float pockets=filmNoise(vec2(v.x*13.,y*5.));
  float warp=(pockets-.5)*.018+sin(y*23.+v.x*41.)*.002;
  float u=v.x+warp;
  float ribbons=filmNoise(vec2(u*91.,y*6.));
  float fine=filmNoise(vec2(u*237.,y*19.));
  // Filter the finest streams at a distance, so the film does not shimmer.
  fine=mix(fine,.5,smoothstep(.35,1.25,fwidth(u*237.)));
  float run=filmNoise(vec2(u*38.,y*27.));
  float film=.46*ribbons+.29*fine+.25*run;
  float crest=smoothstep(.58,.86,film)*(.32+.68*pockets);
  vec3 n=normalize(vec3(-1.,(run-.5)*.14,(fine-ribbons)*.23));
  vec3 eye=normalize(cameraPosition-world);
  float f=fresnel(n,eye);
  vec3 reflected=reflect(-eye,n);
  float softLight=smoothstep(.0,.85,reflected.y)*(.58+.42*pockets);
  float spec=pow(max(dot(n,normalize(eye+normalize(vec3(-.8,.9,.2)))),0.),38.);
  float impact=exp(-v.y*35.)*(.35+.65*filmNoise(vec2(u*65.,t*2.)));
  // A dark wet stone substrate shows through the thin irregular film.
  float substrate=filmNoise(vec2(v.x*17.,v.y*21.));
  vec3 stone=vec3(.038,.046,.044)*(.72+.60*substrate);
  vec3 c=mix(stone,vec3(.32,.36,.35),.07+f*.55+softLight*.12);
  c+=vec3(.42,.47,.45)*(crest*.52+spec*.16+impact*.29);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;
export const poolWater=waterCommon+/* glsl */`
 uniform float fallU; uniform float poolSpan;
 void main(){
  // Ripples originate near the right (waterfall) edge and decay across
  // the basin. Low amplitude normals, not moving stripes painted on water.
  float d=abs(v.x-fallU)*poolSpan;
  float p=d*31.-t*5.1+sin(v.y*17.+t*.62)*.55;
  float a=v.y*41.+v.x*6.-t*1.9;
  float b=v.x*26.-v.y*15.+t*1.3;
  float envelope=exp(-d*1.9);
  vec3 n=normalize(vec3(.065*cos(p)*envelope+.018*cos(b),1.,.032*cos(a)-.012*cos(b)));
  vec3 eye=normalize(cameraPosition-world);
  float f=fresnel(n,eye);
  float spec=pow(max(dot(n,normalize(eye+normalize(vec3(-.28,1.,.22)))),0.),75.);
  float cloud=filmNoise(vec2(v.x*5.,v.y*7.));
  vec3 bed=mix(vec3(.041,.052,.051),vec3(.063,.078,.075),cloud);
  vec3 reflectedRay=reflect(-eye,n);
  // Soft broad ceiling reflection. This is an optical cue, not a rendered mirror.
  float ceiling=smoothstep(.36,.89,reflectedRay.y);
  float aperture=smoothstep(.17,.65,1.-abs(reflectedRay.z))*ceiling;
  vec3 reflected=mix(vec3(.14,.17,.16),vec3(.53,.55,.51),aperture);
  vec3 c=mix(bed,reflected,f)+vec3(.34,.37,.36)*spec*.32;
  float foam=exp(-d*24.)*filmNoise(vec2(v.y*85.,t*2.));
  float ripples=pow(.5+.5*cos(p),10.)*envelope;
  c+=vec3(.16,.20,.19)*(foam*.85+ripples*.11);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`;

export function addAtriumFeatures({T,group,room,add,renderer}){
 const extra=[],water=[],ownedGeometry=[],materials=[],textures=[];
 const track=o=>{extra.push(o);group.add(o);return o};
 const material=(type,opts)=>{const m=new T[type](opts);materials.push(m);return m};
 const geo=g=>{ownedGeometry.push(g);return g};
 const mesh=(g,m)=>track(new T.Mesh(geo(g),m));
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const texture=(c,color=true,repeat=false)=>{
  const tex=new T.CanvasTexture(c);textures.push(tex);
  if(color)tex.colorSpace=T.SRGBColorSpace;
  if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;
 };
 // Rewrite only private geometry UVs. Never alter the caller's shared unit box.
 function surfaceBox(w,h,d,x,y,z,m,kind,tile){
  const box=add(w,h,d,x,y,z,m,kind);
  if(tile){
   const g=geo(box.geometry.clone()),uv=g.getAttribute('uv'),normal=g.getAttribute('normal');
   for(let i=0;i<uv.count;i++){
    const nx=Math.abs(normal.getX(i)),ny=Math.abs(normal.getY(i));
    uv.setXY(i,uv.getX(i)*(nx>.5?d:w)/tile,uv.getY(i)*(ny>.5?d:h)/tile);
   }
   uv.needsUpdate=true;box.geometry=g;
  }
  return box;
 }
 // A smooth rounded-rect occlusion footprint. Alpha is baked once, not a
 // light or a shadow pass; darkening is local to floor contact.
 function contactMaterial(){
  const c=canvas(128,128),ctx=c.getContext('2d'),im=ctx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const u=Math.abs((x+.5)/64-1),v=Math.abs((y+.5)/64-1);
   const d=Math.hypot(Math.max(0,u-.42),Math.max(0,v-.42));
   const s=Math.min(1,d/.58),alpha=.34*(1-s*s*(3-2*s));
   const k=(y*128+x)*4;im.data[k]=35;im.data[k+1]=31;im.data[k+2]=26;im.data[k+3]=Math.round(alpha*255);
  }
  ctx.putImageData(im,0,0);
  return material('MeshBasicMaterial',{map:texture(c),transparent:true,depthWrite:false,toneMapped:false});
 }
 // A small real bevel (not a normal-map trick) retains the exact box bounds.
 // Use a six-by-six face grid with two subdivisions per rounded transition.
 // The private geometry is in physical metres, so normals remain undistorted.
 function bevelBox(o,w,h,d,r){
  const g=geo(new T.BoxGeometry(1,1,1,5,5,5)),p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv');
  const halves=[w/2,h/2,d/2],k=.292893218;
  const grids=halves.map(v=>[-v,-v+r*k,-v+r,v-r,v-r*k,v]);
  for(let i=0;i<p.count;i++){
   const raw=[p.getX(i),p.getY(i),p.getZ(i)],q=raw.map((v,j)=>grids[j][Math.round((v+.5)*5)]);
   const inner=q.map((v,j)=>Math.max(-halves[j]+r,Math.min(halves[j]-r,v)));
   const dx=q[0]-inner[0],dy=q[1]-inner[1],dz=q[2]-inner[2],len=Math.hypot(dx,dy,dz);
   if(len===0)throw Error('Invalid bevel surface');
   p.setXYZ(i,inner[0]+dx*r/len,inner[1]+dy*r/len,inner[2]+dz*r/len);
   // Keep the original BoxGeometry face orientation but remap UVs by metres.
   const axis=[n.getX(i),n.getY(i),n.getZ(i)],face=axis.findIndex(v=>Math.abs(v)>.5),sgn=axis[face];
   if(face===0)uv.setXY(i,.5-sgn*p.getZ(i)/d,.5+p.getY(i)/h);
   if(face===1)uv.setXY(i,.5+p.getX(i)/w,.5-sgn*p.getZ(i)/d);
   if(face===2)uv.setXY(i,.5+sgn*p.getX(i)/w,.5+p.getY(i)/h);
   n.setXYZ(i,dx/len,dy/len,dz/len);
  }
  p.needsUpdate=true;n.needsUpdate=true;uv.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
  o.geometry=g;o.scale.set(1,1,1);return o;
 }
 const benches=ATRIUM.benches.filter(b=>b.room===room);
 const shadowMat=room===0||benches.length?contactMaterial():null;
 function contact(x,z,w,d,level=.007){
  const m=mesh(new T.PlaneGeometry(w,d),shadowMat);
  m.rotation.x=-Math.PI/2;m.position.set(x,level,z);m.renderOrder=2;return m;
 }
 // One tile of honed limestone: low contrast mineral clouds, fine pores and
 // non-directional roughness; procedural, deterministic, seamless wrapping.
 function limestone(){
  const size=ATRIUM_DETAIL.stoneSize,c=canvas(size,size),bump=canvas(size,size);
  const ctx=c.getContext('2d'),bx=bump.getContext('2d'),im=ctx.createImageData(size,size),bm=bx.createImageData(size,size);
  const random=rng(91531);
  const grid=n=>({n,data:Array.from({length:n*n},random)});
  const grids=[grid(8),grid(32),grid(64)];
  function sample(g,u,v){
   const n=g.n,x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);
   let a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);
   const get=(i,j)=>g.data[(j%n)*n+i%n];
   return (get(ix,iy)*(1-a)+get(ix+1,iy)*a)*(1-b)+(get(ix,iy+1)*(1-a)+get(ix+1,iy+1)*a)*b;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x/size,v=y/size,cloud=sample(grids[0],u,v),grain=sample(grids[1],u,v),fine=sample(grids[2],u,v);
   const pore=random()<.055?random()*12:0;
   const delta=(cloud-.5)*10+(grain-.5)*7+(fine-.5)*4-pore*.82;
   const k=(y*size+x)*4;im.data[k]=225+delta;im.data[k+1]=218+delta;im.data[k+2]=205+delta;im.data[k+3]=255;
   const h=128+(grain-.5)*20+(fine-.5)*25-pore*2;
   bm.data[k]=bm.data[k+1]=bm.data[k+2]=h;bm.data[k+3]=255;
  }
  ctx.putImageData(im,0,0);bx.putImageData(bm,0,0);
  return material('MeshStandardMaterial',{map:texture(c,true,true),bumpMap:texture(bump,false,true),bumpScale:.003,roughness:.79,
   emissive:0x9c8f78,emissiveIntensity:.09});
 }
 // Longitudinal oak with continuous slow grain variation, fine pore detail,
 // and quiet satin roughness. No sharp repeated stripes or orange varnish.
 function oak(){
  const w=ATRIUM_DETAIL.oakWidth,h=ATRIUM_DETAIL.oakHeight,c=canvas(w,h),ctx=c.getContext('2d'),im=ctx.createImageData(w,h),random=rng(925);
  const rows=Array.from({length:h},random);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/h,warp=Math.sin(u*TAU+.5)*1.8+Math.sin(u*TAU*2+v*8)*.65;
   const yy=y+warp+h,iy=Math.floor(yy),f=yy-iy;
   const g=rows[iy%h]*(1-f)+rows[(iy+1)%h]*f;
   const long=Math.sin(v*TAU*7+Math.sin(u*TAU+v*3)*.9);
   const grain=(g-.5)*10+long*2.4+(random()-.5)*3;
   const k=(y*w+x)*4;im.data[k]=190+grain;im.data[k+1]=157+grain*.9;im.data[k+2]=119+grain*.8;im.data[k+3]=255;
  }
  ctx.putImageData(im,0,0);return material('MeshStandardMaterial',{map:texture(c),roughness:.54});
 }
 function waterPlane(w,h,fragment,x,y,z,rx,ry,uniforms={}){
  const m=material('ShaderMaterial',{uniforms:{t:{value:0},...uniforms},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,toneMapped:true});
  const o=mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.set(rx,ry,0);o.userData.kind='water-effect';water.push(o);return o;
 }
 if(room===0){
  const a=ATRIUM.wall,p=ATRIUM.pool;
  const mineral=limestone(),darkStone=material('MeshStandardMaterial',{color:0x535852,roughness:.78});
  const trim=material('MeshStandardMaterial',{color:0x777b71,roughness:.53,metalness:.10});
  const plinth=material('MeshStandardMaterial',{color:0x77736a,roughness:.83});
  contact(a.x,a.z,a.w+.50,a.d+.44);
  // Same outer wall dimensions and artwork face. A recessed 55 mm shadow
  // joint makes the central slab read as deliberately installed stone.
  surfaceBox(a.w,a.h-.055,a.d,a.x,(a.h+.055)/2,a.z,mineral,'wall',.85);
  add(a.w-.10,.055,a.d-.055,a.x,.0275,a.z,plinth,'wall');
  const spot=new T.PointLight(0xfff3dd,3.1,8,2);spot.position.set(0,4.4,3.5);group.add(spot);

  const bx=p.x+p.w/2-.045,face=bx-.17,span=p.d-.36,waterHeight=4.38,surface=.177;
  add(.18,waterHeight+.32,p.d,bx-.08,(waterHeight+.32)/2,p.z,darkStone,'wall');
  contact(p.x,p.z,p.w+.38,p.d+.38);
  add(p.w,.12,p.d,p.x,.06,p.z,darkStone,'wall');
  // Mitre-like continuous mineral coping and a narrow, darker inner joint.
  // Every visible solid edge stays within the original basin footprint.
  for(const side of [-1,1]){
   const x=p.x+side*(p.w/2-.043),z=p.z+side*(p.d/2-.043);
   add(.086,.21,p.d,x,.105,p.z,trim,'wall');
   add(p.w-.172,.21,.086,p.x,.105,z,trim,'wall');
   add(.012,.025,p.d-.172,p.x+side*(p.w/2-.092),.1875,p.z,darkStone,'wall');
   add(p.w-.196,.025,.012,p.x,.1875,p.z+side*(p.d/2-.092),darkStone,'wall');
  }
  add(.21,.09,p.d-.20,face-.02,waterHeight+.12,p.z,trim,'wall');
  const fallX=face-.008,waterWidth=p.w-.196;
  waterPlane(span,waterHeight-surface,verticalWater,fallX,(waterHeight+surface)/2,p.z,0,-Math.PI/2);
  waterPlane(waterWidth,p.d-.196,poolWater,p.x,surface,p.z,-Math.PI/2,0,{fallU:{value:.5+(fallX-p.x)/waterWidth},poolSpan:{value:waterWidth}});
  const wash=new T.PointLight(0xd8ebe6,1.6,6,2);wash.position.set(3.4,2.9,p.z);group.add(wash);

  const potMat=material('MeshStandardMaterial',{color:0xb1ada0,roughness:.87});
  const soilMat=material('MeshStandardMaterial',{color:0x514a3f,roughness:1});
  const bark=material('MeshStandardMaterial',{color:0x796a56,roughness:.95});
  const leafMat=material('MeshStandardMaterial',{color:0xffffff,roughness:.68,side:T.DoubleSide});
  // A gently folded, pointed leaf with central ridge, 6 triangles. Unlike
  // tiny ellipsoids it presents a thin lamina at oblique viewing angles.
  const leafGeo=geo(new T.BufferGeometry());
  leafGeo.setAttribute('position',new T.Float32BufferAttribute([
   0,0,-.5, -.5,0,-.12, -.39,0,.22, 0,0,.5, .39,0,.22,.5,0,-.12,0,.12,0
  ],3));leafGeo.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);leafGeo.computeVertexNormals();
  const twigGeo=geo(new T.CylinderGeometry(.62,1,1,6)),dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
  for(const [index,p] of ATRIUM.plants.entries()){
   contact(p.x,p.z,p.r*2.8,p.r*2.8);
   const pot=mesh(new T.LatheGeometry([
    new T.Vector2(p.r*.76,0),new T.Vector2(p.r*.80,.035),
    new T.Vector2(p.r*.96,.46),new T.Vector2(p.r,.49),
    new T.Vector2(p.r,.52),new T.Vector2(p.r*.88,.52),
    new T.Vector2(p.r*.86,.475),new T.Vector2(p.r*.77,.44)
   ],32),potMat);pot.position.set(p.x,0,p.z);
   const soil=mesh(new T.CylinderGeometry(p.r*.86,p.r*.86,.035,24),soilMat);soil.position.set(p.x,.4725,p.z);
   const trunk=mesh(new T.CylinderGeometry(.015,.041,1.94,10),bark);trunk.position.set(p.x,1.46,p.z);
   const layout=foliageLayout(index,p.r);
   const twigs=track(new T.InstancedMesh(twigGeo,bark,layout.branches.length));
   layout.branches.forEach((b,i)=>{
    const from=new T.Vector3(...b.from),to=new T.Vector3(...b.to),dir=to.clone().sub(from);
    dummy.position.copy(from).addScaledVector(dir,.5).add(new T.Vector3(p.x,0,p.z));
    dummy.quaternion.setFromUnitVectors(up,dir.clone().normalize());dummy.scale.set(b.radius,dir.length(),b.radius);
    dummy.updateMatrix();twigs.setMatrixAt(i,dummy.matrix);
   });
   twigs.instanceMatrix.needsUpdate=true;twigs.computeBoundingSphere();
   const leaves=track(new T.InstancedMesh(leafGeo,leafMat,layout.leaves.length));
   const color=new T.Color();
   layout.leaves.forEach((l,i)=>{
    dummy.position.set(p.x+l.x,l.y,p.z+l.z);dummy.rotation.set(l.pitch,l.yaw,l.roll);
    dummy.scale.set(l.width, l.width, l.length);dummy.updateMatrix();
    leaves.setMatrixAt(i,dummy.matrix);leaves.setColorAt(i,color.setHSL(l.hue,l.saturation,l.lightness));
   });
   leaves.instanceMatrix.needsUpdate=true;leaves.instanceColor.needsUpdate=true;leaves.computeBoundingSphere();
  }
 }
 if(benches.length){
  const wood=oak(),edge=material('MeshStandardMaterial',{color:0x9b8467,roughness:.68});
  const joint=material('MeshStandardMaterial',{color:0x524637,roughness:.82});
  for(const b of benches){
   contact(b.x,b.z,b.w+.38,b.d+.40);
   for(const x of [b.x-b.w*.34,b.x+b.w*.34]){
    contact(x,b.z,.32,b.d+.12,.008);
    bevelBox(add(.13,.38,b.d-.12,x,.19,b.z,edge,'wall'),.13,.38,b.d-.12,.008);
    add(.105,.018,b.d-.15,x,.009,b.z,joint);
   }
   add(b.w-.22,.032,b.d-.10,b.x,.364,b.z,edge);
   const seat=bevelBox(add(b.w,.115,b.d,b.x,.4375,b.z,wood,'seat'),b.w,.115,b.d,.012);seat.userData.seat=b;
   // Hairline joints in a flush long-grain seat; no separate hit target.
   for(const side of [-1,1])add(b.w-.045,.0008,.002,b.x,.4951,b.z+side*b.d*.28,joint);
  }
 }
 group.updateMatrixWorld(true);
 const boxes=water.map(m=>new T.Box3().setFromObject(m).expandByScalar(.05));
 let last=-Infinity,disposed=false;
 return {visible:(frustum,position)=>!disposed&&boxes.some(b=>frustum.intersectsBox(b)&&(!position||[0,.5,1].some(t=>lineOfSight(position,{x:(b.min.x+b.max.x)/2,z:b.min.z+(b.max.z-b.min.z)*t})))),
  advance(now){if(disposed||!water.length||!Number.isFinite(now)||now-last<1000/ATRIUM_DETAIL.waterHz)return false;last=now;for(const m of water)m.material.uniforms.t.value=now/1000;return true},
  dispose(){if(disposed)return;disposed=true;for(const o of extra)if(o.isInstancedMesh)o.dispose();for(const g of ownedGeometry)g.dispose();for(const t of textures)t.dispose();for(const m of materials)m.dispose();}
 };
}
