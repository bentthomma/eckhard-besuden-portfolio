// Atrium furniture and water use the same dimensions as the navigation model.
// The scene contains no externally generated artworks or water video assets.
import {ATRIUM,lineOfSight} from './walk-core.mjs';

const verticalWater=`
 uniform float t; varying vec2 v;
 float hash(float x){return fract(sin(x*127.1)*43758.5453);}
 void main(){
  float a=sin(v.x*180.0+sin(v.y*29.0+t*.7)*.8);
  float b=sin(v.x*490.0+sin(v.y*71.0+t*1.6)*.9);
  float streak=pow(.5+.5*a,7.)*.55+pow(.5+.5*b,10.)*.25;
  float stream=.58+.42*sin(v.y*54.0+t*5.0+v.x*31.0);
  float fine=hash(floor(v.x*220.0))*.10;
  float base=pow(1.-v.y,5.);
  vec3 c=mix(vec3(.10,.13,.135),vec3(.26,.33,.34),.28+streak*.6);
  c+=vec3(.23,.29,.30)*streak*stream+vec3(.15,.18,.18)*base;
  c+=fine*.12;gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`;
const poolWater=`
 uniform float t; varying vec2 v;
 void main(){
  vec2 q=v;
  float wave=sin(q.y*58.+t*1.5+sin(q.x*11.+t*.7)*2.)*.5+.5;
  float ripple=sin(q.x*32.-t*2.3+sin(q.y*12.)*1.4)*.5+.5;
  float seam=pow(wave*ripple,8.);
  float falls=pow(q.x,8.);
  vec3 c=mix(vec3(.038,.065,.070),vec3(.12,.19,.20),wave*.18+falls*.55);
  c+=vec3(.27,.31,.31)*seam*.23+vec3(.08,.11,.11)*falls;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`;
const vertex=`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export function addAtriumFeatures({T,group,room,add,renderer}){
 const extra=[],water=[];
 const mineral=new T.MeshStandardMaterial({color:0xe9e3d6,roughness:.82,emissive:0x9c8f78,emissiveIntensity:.09});
 const darkStone=new T.MeshStandardMaterial({color:0x565b56,roughness:.69});
 const trim=new T.MeshStandardMaterial({color:0x6c7470,roughness:.5,metalness:.08});
 const wood=new T.MeshStandardMaterial({color:0xb68b58,roughness:.62});
 const woodEdge=new T.MeshStandardMaterial({color:0x806042,roughness:.72});
 const potMat=new T.MeshStandardMaterial({color:0x8b8c82,roughness:.88});
 const bark=new T.MeshStandardMaterial({color:0x61503a,roughness:.95});
 const leafMat=new T.MeshStandardMaterial({color:0xffffff,roughness:.81,side:T.DoubleSide});
 const track=o=>{extra.push(o);group.add(o);return o};
 // A small shared contact-occlusion texture grounds the furniture and wall.
 // It is generated once, with no realtime shadow map.
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
 const sc=shadowCanvas.getContext('2d'),g=sc.createRadialGradient(64,64,9,64,64,64);g.addColorStop(0,'rgba(32,26,18,.42)');g.addColorStop(.48,'rgba(32,26,18,.20)');g.addColorStop(1,'rgba(32,26,18,0)');sc.fillStyle=g;sc.fillRect(0,0,128,128);
 const shadowTex=new T.CanvasTexture(shadowCanvas),shadowMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,toneMapped:false});
 function contact(x,z,w,d){const m=track(new T.Mesh(new T.PlaneGeometry(w,d),shadowMat));m.rotation.x=-Math.PI/2;m.position.set(x,.007,z);m.renderOrder=2;return m}
 // Shared deterministic fine oak grain. Natural colour variation, not stripes.
 const oak=document.createElement('canvas');oak.width=256;oak.height=64;const ox=oak.getContext('2d');ox.fillStyle='#c69a68';ox.fillRect(0,0,256,64);
 let seed=925;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<180;i++){const y=rand()*64;ox.strokeStyle='rgba(83,49,22,'+(0.025+rand()*.07)+')';ox.lineWidth=.3+rand()*.7;ox.beginPath();ox.moveTo(0,y);ox.bezierCurveTo(85,y+rand()*2,165,y-rand()*2,256,y);ox.stroke()}
 const oakTex=new T.CanvasTexture(oak);oakTex.colorSpace=T.SRGBColorSpace;oakTex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());wood.map=oakTex;wood.color.set(0xffffff);

 function waterPlane(w,h,fragment,x,y,z,rx,ry){
  const material=new T.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,toneMapped:false});
  const mesh=track(new T.Mesh(new T.PlaneGeometry(w,h),material));
  mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);mesh.userData.kind='water-effect';water.push(mesh);return mesh;
 }
 if(room===0){
  const a=ATRIUM.wall,p=ATRIUM.pool;
  contact(a.x,a.z,a.w+.55,a.d+.65);add(a.w,a.h,a.d,a.x,a.h/2,a.z,mineral,'wall');
  // Recessed dark base under the free-standing wall.
  add(a.w-.10,.055,a.d-.055,a.x,.0275,a.z,trim,'wall');
  const spot=new T.PointLight(0xfff3dd,3.1,8,2);
  spot.position.set(0,4.4,3.5);group.add(spot);
  // Shallow, enclosed pool. A dark slab stands behind the falling water.
  const bx=p.x+p.w/2-.045,face=bx-.105,span=p.d-.36,waterHeight=4.38;
  add(.18,waterHeight+.32,p.d,bx-.08,(waterHeight+.32)/2,p.z,darkStone,'wall');
  contact(p.x,p.z,p.w+.4,p.d+.4);add(p.w,.16,p.d,p.x,.08,p.z,darkStone,'wall');
  for(const side of [-1,1]){
   add(.085,.21,p.d,p.x+side*(p.w/2-.043),.105,p.z,trim,'wall');
   add(p.w-.17,.21,.085,p.x,.105,p.z+side*(p.d/2-.043),trim,'wall');
  }
  add(.21,.09,p.d-.20,face-.02,waterHeight+.12,p.z,trim,'wall');
  waterPlane(span,waterHeight-.22,verticalWater,face-.106,(waterHeight+.22)/2,p.z,0,-Math.PI/2);
  waterPlane(p.w-.19,p.d-.19,poolWater,p.x,.177,p.z,-Math.PI/2,0);
  // A subtle local source illuminates the stone and avoids a bright blue effect.
  const wash=new T.PointLight(0xd8ebe6,1.6,6,2);wash.position.set(3.4,2.9,p.z);group.add(wash);
  // Deterministic foliage: each tree is an instanced canopy, not hundreds of draw calls.
  for(const [index,p] of ATRIUM.plants.entries()){
   contact(p.x,p.z,p.r*3.1,p.r*3.1);const pot=track(new T.Mesh(new T.CylinderGeometry(p.r,p.r*.82,.52,32),potMat));pot.position.set(p.x,.26,p.z);
   const soil=track(new T.Mesh(new T.CylinderGeometry(p.r*.88,p.r*.88,.035,24),darkStone));soil.position.set(p.x,.515,p.z);
   const trunk=track(new T.Mesh(new T.CylinderGeometry(.031,.062,1.7,9),bark));trunk.position.set(p.x,1.35,p.z);
   const leaves=new T.InstancedMesh(new T.SphereGeometry(1,7,5),leafMat,200);
   let seed=151+index*83;const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
   const dummy=new T.Object3D();
   for(let i=0;i<200;i++){
    const theta=rand()*Math.PI*2,rad=Math.sqrt(rand())*.52,y=1.55+rand()*1.05;
    dummy.position.set(p.x+Math.cos(theta)*rad,y,p.z+Math.sin(theta)*rad*.83);
    dummy.rotation.set(rand()*2,theta,rand()*2);
    const l=.08+rand()*.075;dummy.scale.set(l,.025+rand()*.015,l*.52);
    dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);
    leaves.setColorAt(i,new T.Color().setHSL(.24+rand()*.07,.24+rand()*.19,.35+rand()*.19));
   }
   leaves.instanceMatrix.needsUpdate=true;leaves.computeBoundingSphere();track(leaves);
  }
 }
 for(const b of ATRIUM.benches.filter(b=>b.room===room)){
  contact(b.x,b.z,b.w+.5,b.d+.55);
  for(const x of [b.x-b.w*.34,b.x+b.w*.34])add(.13,.38,b.d-.12,x,.19,b.z,woodEdge,'wall');
  const seat=add(b.w,.115,b.d,b.x,.4375,b.z,wood,'seat');seat.userData.seat=b;
  // Softly recessed seat rails and long-grain grooves, no visual clutter.
  for(const side of [-1,1])add(b.w-.06,.012,.012,b.x,.493,b.z+side*b.d*.29,woodEdge);
 }
 group.updateMatrixWorld(true);
 const boxes=water.map(m=>new T.Box3().setFromObject(m).expandByScalar(.05));
 let last=-Infinity;
 return {visible:(frustum,position)=>boxes.some(b=>frustum.intersectsBox(b)&&(!position||[0,.5,1].some(t=>lineOfSight(position,{x:(b.min.x+b.max.x)/2,z:b.min.z+(b.max.z-b.min.z)*t})))),advance(now){if(now-last<1000/24)return false;last=now;for(const mesh of water)mesh.material.uniforms.t.value=now/1000;return water.length>0},dispose(){for(const o of extra){o.geometry?.dispose();if(o.userData.kind==='water-effect')o.material?.dispose();}shadowTex.dispose();oakTex.dispose();for(const m of [mineral,darkStone,trim,wood,woodEdge,potMat,bark,leafMat,shadowMat])m.dispose();}};
}
