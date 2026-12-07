import test from 'node:test';
import assert from 'node:assert/strict';
import {FACES,LIGHT_RANGE,roomOccluders,segmentBlocked,emitters,directIrradiance,portalIrradiance,solveRoom,sampleIrradiance,exhibitProbes,facePoint,lightPanels,atlasLayout,atlasUV,sampleDirect,DIRECT_STEP,featureFields,faceDimensions,faceUV,contactOcclusion,architectureShoulder,DISPLAY_KNEE,DISPLAY_LIMIT,packFeatureFields,FEATURE_FACES,floorSurfaceGrid,sampleBakedIrradiance,ceilingRevealBoxes,REVEAL_INSET,REVEAL_LIP,ceilingCells,LIGHT_Y,panelPowers,compactLightLayout,encodeLight12,decodeLight12,LIGHT_DETAIL_ENCODING} from './museum-light.mjs';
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

 // This is a separate real WebGL fixture, not a gallery screenshot or a
 // synthetic claim about photorealism. CI installs Chromium before tests.
test('WebGL feature material decodes oriented light fields and preserves source materials',{timeout:60000},async context=>{
 const {existsSync}=await import('node:fs');
 const {readFile}=await import('node:fs/promises');
 let chromium;try{({chromium}=await import('playwright'))}catch(e){if(process.env.CI)throw e;context.skip('Playwright not installed locally');return;}
 if(!existsSync(chromium.executablePath())&&!process.env.CI){context.skip('Chromium not installed locally');return;}
 const {default:sharp}=await import('sharp');
 const png=await sharp({create:{width:2,height:2,channels:3,background:{r:128,g:128,b:128}}}).png().toBuffer();
 const encoded=encodeLight12(128/255*LIGHT_RANGE),compactPng=await sharp(Buffer.from([...encoded,...encoded,...encoded,...encoded]),{raw:{width:2,height:2,channels:3}}).png().toBuffer();
 const field=(u,v,values)=>({u,v,us:[-.75,.75],vs:[-.75,.75],values});
 const fields={
  'fixture:front':field('x','y',[.25,.25,1.15,1.15]),
  'fixture:back':field('x','y',[.5,.5,.5,.5]),
  'fixture:left':field('z','y',[.65,.65,.65,.65]),
  'fixture:right':field('z','y',[.65,.65,.65,.65]),
  'fixture:top':field('x','z',[.9,.9,.9,.9])
 };
 const pack={albedo:'pixel.png',normal:'pixel.png',roughness:'pixel.png'};
 const manifest={version:2,range:LIGHT_RANGE,lightPath:'pixel.png',layout:atlasLayout(),materials:{stone:pack,plaster:pack},ranges:[{featureFields:fields}]};
 const modernPack={...pack,detail:'pixel.png'};
 const modernManifest={...manifest,lightDetail:{path:'compact.png',encoding:LIGHT_DETAIL_ENCODING,layout:compactLightLayout()},materialDetailEncoding:'normal-xy-roughness-b',materials:{stone:modernPack,plaster:modernPack}};
 let manifestRequests=0;
 const modules={
  '/museum-materials.mjs':new URL('./museum-materials.mjs',import.meta.url),
  '/museum-light.mjs':new URL('./museum-light.mjs',import.meta.url),
  '/walk-core.mjs':new URL('./walk-core.mjs',import.meta.url),
  '/vendor/three.module.min.js':new URL('../node_modules/three/build/three.module.min.js',import.meta.url),
  '/vendor/three.core.min.js':new URL('../node_modules/three/build/three.core.min.js',import.meta.url)
 };
 let browser;const errors=[];
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:128,height:128},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
  await page.route('http://museum.test/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;background:black}</style>'});
   if(path==='/architecture.json')return route.fulfill({json:manifestRequests++===0?manifest:modernManifest});
   if(path==='/compact.png')return route.fulfill({contentType:'image/png',body:compactPng});
   if(path==='/pixel.png')return route.fulfill({contentType:'image/png',body:png});
   if(modules[path])return route.fulfill({contentType:'text/javascript',body:await readFile(modules[path])});
   return route.fulfill({status:404,body:'Not found'});
  });
  await page.goto('http://museum.test/');
  const result=await page.evaluate(async()=>{
   const T=await import('/vendor/three.module.min.js'),{loadMuseumMaterials}=await import('/museum-materials.mjs');
   const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(128,128,false);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
   document.body.append(renderer.domElement);
   const museum=await loadMuseumMaterials(renderer),source=new T.MeshStandardMaterial({color:0xffffff,roughness:.8,emissive:0x0f0f0f});
   const textureBefore=renderer.info.memory.textures,missing=museum.featureMaterial('absent',source),textureAfterMissing=renderer.info.memory.textures;
   const material=museum.featureMaterial('fixture',source);
   if(!material)throw Error('Feature material missing');
   const textureAfter=renderer.info.memory.textures,scene=new T.Scene(),camera=new T.OrthographicCamera(-1.25,1.25,1.25,-1.25,.1,20),mesh=new T.Mesh(new T.BoxGeometry(2,2,.3),material);
   scene.add(mesh);
   const gl=renderer.getContext(),pixel=(x,y)=>{const a=new Uint8Array(4);gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a);return [...a]};
   const shot=(x,y,z)=>{camera.position.set(x,y,z);camera.lookAt(0,0,0);renderer.render(scene,camera);return{bottom:pixel(64,32),top:pixel(64,96),center:pixel(64,64),png:renderer.domElement.toDataURL('image/png').split(',')[1]}};
   const front=shot(0,0,5),back=shot(0,0,-5),side=shot(5,0,0);
   // Use a deliberately visible test-only height signal; the actual limestone
   // uses its own subtle source bump map and .003 world-scale relief.
   const height=new Uint8Array(64*64*4);
   for(let y=0;y<64;y++)for(let x=0;x<64;x++){const k=(y*64+x)*4,h=Math.round(127+118*Math.sin(y*Math.PI/8));height[k]=height[k+1]=height[k+2]=h;height[k+3]=255;}
   const bump=new T.DataTexture(height,64,64,T.RGBAFormat);bump.minFilter=bump.magFilter=T.LinearFilter;bump.needsUpdate=true;
   const stone=new T.MeshStandardMaterial({color:0xffffff,bumpMap:bump,bumpScale:.006});
   const relief=museum.featureMaterial('fixture',stone);
   if(!relief)throw Error('Relief feature material missing');
   mesh.material=relief;const reliefShot=shot(0,0,5);
   const sourceBumpIntact=stone.bumpMap===bump&&stone.bumpScale===.006;
   mesh.material=material;relief.dispose();stone.dispose();bump.dispose();
   const sourceUntouched=source.isMeshStandardMaterial&&source.color.getHex()===0xffffff&&source.roughness===.8&&source.emissive.getHex()===0x0f0f0f;
   const originalToneMapping=renderer.toneMapping===T.ACESFilmicToneMapping&&renderer.toneMappingExposure===1.06;
   material.dispose();mesh.geometry.dispose();source.dispose();
   const {ceilingCells,lightPanels,ceilingRevealBoxes,LIGHT_Y}=await import('/museum-light.mjs');
   const {ROOM_HEIGHTS}=await import('/walk-core.mjs');
   // Actual architectural aperture dimensions, same camera in both captures.
   // This is an isolated geometry/material fixture, not the integrated gallery.
   const room=1,H=ROOM_HEIGHTS[room],recess=-LIGHT_Y;
   const ceiling=new T.MeshBasicMaterial({color:0xb0ada6,toneMapped:false}),emitter=new T.MeshBasicMaterial({color:0xfffcf4,toneMapped:false}),oldReveal=new T.MeshBasicMaterial({color:0xb0ada6,toneMapped:false});
   const reveal=museum.revealMaterial(room);if(reveal!==museum.revealMaterial(room))throw Error('Reveal material should be reused');
   const makeScene=modern=>{const sc=new T.Scene();sc.background=new T.Color(0x999793);const add=(w,h,d,x,y,z,material)=>{const q=new T.Mesh(new T.BoxGeometry(w,h,d),material);q.position.set(x,y,z);sc.add(q)};
    for(const c of ceilingCells(room))add(c.w,.14,c.d,c.x,H+.07,c.z,ceiling);
    for(const [x,z,w,d] of lightPanels(room)){
     add(w,.022,d,x,H+recess+.011,z,emitter);
     if(!modern)for(const side of [-1,1]){add(.018,recess,d,x+side*(w/2+.009),H+recess/2,z,oldReveal);add(w+.036,recess,.018,x,H+recess/2,z+side*(d/2+.009),oldReveal)}
    }
    if(modern)for(const c of ceilingRevealBoxes(room))add(c.w,c.h,c.d,c.x,c.y,c.z,reveal);
    return sc;
   };
   renderer.setSize(480,300,false);const apertureCamera=new T.PerspectiveCamera(67,480/300,.07,30);apertureCamera.position.set(-.2,1.75,-7.4);apertureCamera.lookAt(-2.82,H,-9);
   const apertureShot=modern=>{const sc=makeScene(modern);renderer.render(sc,apertureCamera);const png=renderer.domElement.toDataURL('image/png').split(',')[1];sc.traverse(o=>o.geometry?.dispose());return png};
   const revealOld=apertureShot(false),revealNew=apertureShot(true);
   ceiling.dispose();emitter.dispose();oldReveal.dispose();
   // A real shell shader comparison exercises both old and new manifests,
   // and confirms a separate original-style unlit color sample is unchanged.
   const beforeModern=renderer.info.memory.textures,modern=await loadMuseumMaterials(renderer),newTextureCount=renderer.info.memory.textures-beforeModern;
   renderer.setSize(128,128,false);const sampleCamera=new T.OrthographicCamera(-1.5,1.5,1,-1,.1,20);sampleCamera.position.set(0,1.5,2);sampleCamera.lookAt(0,1.5,-3.598);
   const swatchGeometry=new T.PlaneGeometry(.55,.55),swatchMaterial=new T.MeshBasicMaterial({color:0x3477be,toneMapped:false});
   const shellShot=owner=>{const sc=new T.Scene();owner.surface(sc,0,'back',{x:0,y:1.5,z:-3.598,w:3,h:2});const swatch=new T.Mesh(swatchGeometry,swatchMaterial);swatch.position.set(0,1.5,-3.55);sc.add(swatch);renderer.render(sc,sampleCamera);return{wall:pixel(30,64),art:pixel(64,64),png:renderer.domElement.toDataURL('image/png').split(',')[1]}};
   const shellOld=shellShot(museum),shellNew=shellShot(modern);
   swatchGeometry.dispose();swatchMaterial.dispose();modern.dispose();museum.dispose();renderer.dispose();
   return{front,back,side,reliefShot,revealOld,revealNew,shellOld,shellNew,newTextureCount,sourceBumpIntact,sourceUntouched,originalToneMapping,missing:missing===null,textureBefore,textureAfterMissing,textureAfter};
  });
  assert.deepEqual(errors,[]);
  assert(result.missing&&result.sourceUntouched&&result.originalToneMapping&&result.sourceBumpIntact);
  const flat=await sharp(Buffer.from(result.front.png,'base64')).removeAlpha().raw().toBuffer(),relief=await sharp(Buffer.from(result.reliefShot.png,'base64')).removeAlpha().raw().toBuffer();
  let changed=0,maxDelta=0;for(let i=0;i<flat.length;i++){const d=Math.abs(flat[i]-relief[i]);if(d>0)changed++;maxDelta=Math.max(maxDelta,d)}
  assert(changed>80&&maxDelta<28,'height map must change pixels without harsh contrast: '+changed+'/'+maxDelta);
  console.log('VISUAL_V44_FEATURE_RELIEF:'+result.reliefShot.png);
  assert.notEqual(result.revealOld,result.revealNew,'corrected aperture must render differently');
  console.log('VISUAL_V44_REVEAL_OLD:'+result.revealOld);
  console.log('VISUAL_V44_REVEAL_NEW:'+result.revealNew);
  assert.equal(result.textureBefore,result.textureAfterMissing);
  assert.equal(result.textureAfter,result.textureBefore+1);
  assert.equal(result.newTextureCount,5,'one compact atlas and two packed material pairs');
  assert.deepEqual(result.shellOld.art,result.shellNew.art);
  assert(result.shellOld.wall.slice(0,3).every((v,i)=>Math.abs(v-result.shellNew.wall[i])<=2));
  assert(result.shellNew.wall[0]>0&&result.shellNew.wall[0]<255);
  console.log('V44 compact shell RGB: '+JSON.stringify({old:result.shellOld.wall,new:result.shellNew.wall,art:result.shellNew.art,textures:result.newTextureCount}));
  assert(result.front.top[0]>result.front.bottom[0]+30,'front gradient must be visible');
  assert(Math.abs(result.back.top[0]-result.back.bottom[0])<=2,'rear field must be uniform');
  assert(result.side.center[0]>result.back.center[0]+5,'side field must be selected by world normal');
  for(const p of [result.front.top,result.front.bottom,result.back.center,result.side.center])assert(Math.max(...p.slice(0,3))-Math.min(...p.slice(0,3))<=2&&p[0]>0&&p[0]<255);
  console.log('VISUAL_V44_FEATURE_FRONT:'+result.front.png);
  console.log('VISUAL_V44_FEATURE_BACK:'+result.back.png);
  console.log('V44 feature WebGL RGB: '+JSON.stringify({frontTop:result.front.top,frontBottom:result.front.bottom,back:result.back.center,side:result.side.center,extraTextures:result.textureAfter-result.textureBefore}));
 }finally{await browser?.close()}
});

test('continuous floor geometry has explicit light-UV breakpoints at room interior edges',()=>{
 for(let room=0;room<3;room++){
  const a=facePoint(room,'floor',0,0),b=facePoint(room,'floor',1,1),g=floorSurfaceGrid(room,{x:0,z:(a.z+b.z)/2,w:10,h:a.z-b.z+1});
  const has=(arr,value)=>arr.some(v=>Math.abs(v-value)<1e-7);
  assert(has(g.x,a.x)&&has(g.x,b.x)&&has(g.z,a.z)&&has(g.z,b.z));
  assert.equal(g.x.length,4);assert.equal(g.z.length,4);
  assert(g.x.every((v,i)=>i===0||v>g.x[i-1]));assert(g.z.every((v,i)=>i===0||v>g.z[i-1]));
 }
});
test('matched baked floor light is continuous throughout real doorway widths, without altering solid walls',()=>{
 for(let room=0;room<2;room++){
  const d=DOORS[room];
  for(const x of [d.x-1.3,d.x-.8,d.x,d.x+.8,d.x+1.3]){
   const [u]=faceUV(room,'floor',{x,y:0,z:d.z});
   const a=sampleBakedIrradiance(solutions,room,'floor',u,1),b=sampleBakedIrradiance(solutions,room+1,'floor',u,0);
   assert(Math.abs(a-b)<1e-7);
  }
  const [u]=faceUV(room,'floor',{x:d.x>0?-3.5:3.5,y:0,z:d.z});
  assert.equal(sampleBakedIrradiance(solutions,room,'floor',u,1),sampleIrradiance(solutions[room],'floor',u,1));
  assert.equal(sampleBakedIrradiance(solutions,room,'floor',.5,.5),sampleIrradiance(solutions[room],'floor',.5,.5));
 }
});

test('ceiling reveal finish is inset from structural faces, butted and clear of the light panel',()=>{
 for(let room=0;room<3;room++){
  const panels=lightPanels(room),boxes=ceilingRevealBoxes(room),H=ROOM_HEIGHTS[room];
  assert.equal(boxes.length,panels.length*4);
  const interval=(b,k)=>k==='x'?[b.x-b.w/2,b.x+b.w/2]:k==='y'?[b.y-b.h/2,b.y+b.h/2]:[b.z-b.d/2,b.z+b.d/2];
  for(const [idx,[x,z,w,d]] of panels.entries()){
   const a=boxes.filter(b=>b.panel===idx);
   for(const c of a){
    assert(Math.abs(c.y-c.h/2-(H-REVEAL_LIP))<1e-7);
    assert(Math.abs(c.y+c.h/2-(H-LIGHT_Y))<1e-7);
    const k=c.face==='left'||c.face==='right'?'x':'z',p=k==='x'?x:z,span=k==='x'?w:d,side=c.face==='left'||c.face==='back'?-1:1;
    const inner=interval(c,k)[side===-1?1:0];
    assert(Math.abs(inner-(p+side*(span/2-REVEAL_INSET)))<1e-7);
   }
   for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
    const overlap=['x','y','z'].map(k=>{const p=interval(a[i],k),q=interval(a[j],k);return Math.min(p[1],q[1])-Math.max(p[0],q[0])});
    assert(overlap.some(v=>v<=1e-7),'reveal pieces must meet without volume overlap');
   }
  }
 }
});
test('rear transverse fields favor the Search Wall while conserving integrated source power',()=>{
 const r=2,panels=lightPanels(r),powers=panelPowers(r),a=panels.map(p=>p[2]*p[3]);
 assert(powers[0]>powers[1]*1.3);
 assert(Math.abs(a[0]*powers[0]+a[1]*powers[1]-(a[0]+a[1])*4.35)<1e-7);
 for(const room of [0,1]){const p=panelPowers(room);assert(p.every(v=>Math.abs(v-p[0])<1e-7))}
});

test('compact light layout preserves the legacy tile contract and halves decoded atlas memory',()=>{
 const legacy=atlasLayout(),compact=compactLightLayout();
 assert.equal(legacy.width,2352);assert.equal(legacy.height,856);
 assert(compact.width*compact.height<legacy.width*legacy.height*.5);
 for(const s of solutions)for(const f of FACES){
  const t=compact.tiles[s.room+':'+f],d=faceDimensions(s.room,f);
  assert(d.w/(t.w-1)<DIRECT_STEP/3&&d.h/(t.h-1)<DIRECT_STEP/3);
  assert(t.x>=t.pad&&t.y>=t.pad&&t.x+t.w+t.pad<=compact.width&&t.y+t.h+t.pad<=compact.height);
  for(const [u,v] of [[0,0],[1,1],[.23,.67]]){const p=atlasUV(compact,s.room,f,u,v);assert(p.every(n=>n>0&&n<1))}
 }
});
test('12-bit shell light is neutral, bounded and linear across byte carries',()=>{
 let previous=-1,maxError=0;
 for(let i=0;i<=10000;i++){const e=LIGHT_RANGE*i/10000,[r,g,b]=encodeLight12(e),v=decodeLight12(r,g);
  assert(r>=0&&r<=255&&g>=0&&g<=255&&b===0&&v>=previous);
  previous=v;maxError=Math.max(maxError,Math.abs(v-e));
 }
 assert(maxError<=LIGHT_RANGE/4095/2+1e-10);
 const a=encodeLight12(15*LIGHT_RANGE/4095),b=encodeLight12(16*LIGHT_RANGE/4095);
 assert(Math.abs(decodeLight12((a[0]+b[0])/2,(a[1]+b[1])/2)-15.5*LIGHT_RANGE/4095)<1e-10);
});
test('compact 12-bit atlas maintains solved gradient accuracy on every room face',()=>{
 const old=atlasLayout(),modern=compactLightLayout();
 const interpolated=(layout,room,face,u,v,precise)=>{
  const {w,h}=layout.tiles[room+':'+face],x=u*(w-1),y=v*(h-1),ix=Math.floor(x),iy=Math.floor(y),a=x-ix,b=y-iy;
  const get=(x,y)=>{const e=sampleBakedIrradiance(solutions,room,face,Math.min(x,w-1)/(w-1),Math.min(y,h-1)/(h-1));return precise?decodeLight12(...encodeLight12(e).slice(0,2)):Math.round(e/LIGHT_RANGE*255)*LIGHT_RANGE/255};
  return (get(ix,iy)*(1-a)+get(ix+1,iy)*a)*(1-b)+(get(ix,iy+1)*(1-a)+get(ix+1,iy+1)*a)*b;
 };
 let oldError=0,newError=0,max=0,count=0;
 for(let room=0;room<3;room++)for(const face of FACES)for(let j=0;j<33;j++)for(let i=0;i<41;i++){
  const u=(i+.37)/41,v=(j+.63)/33,e=sampleBakedIrradiance(solutions,room,face,u,v);
  oldError+=Math.abs(interpolated(old,room,face,u,v,false)-e);
  const d=Math.abs(interpolated(modern,room,face,u,v,true)-e);newError+=d;max=Math.max(max,d);count++;
 }
 console.log('V44 compact atlas gradient error: '+JSON.stringify({samples:count,legacyMAE:oldError/count,compactMAE:newError/count,maxCompactError:max}));
 assert(newError<oldError&&newError/count<.005&&max<.10);
});


// LI-P06: reproduce the R4 mobile ceiling-cell lines at the recorded pose.
// Actual bake textures, exact shell and reveal dimensions. The magenta
// backing is a diagnostic only: it makes partial geometry coverage visible
// independently of the light atlas. No scene, artwork or runtime changes.
test('LI-P06 R4 mobile ceiling seam diagnostic: isolate MSAA, atlas and shared geometry',{timeout:120000},async context=>{
 const {existsSync}=await import('node:fs'),{readFile,writeFile,mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 let chromium;try{({chromium}=await import('playwright'))}catch(e){if(process.env.CI)throw e;context.skip('Playwright not installed locally');return;}
 if(!existsSync(chromium.executablePath())&&!process.env.CI){context.skip('Chromium not installed locally');return;}
 const {bakeMuseum}=await import('./bake-museum.mjs'),dir=await mkdtemp(join(tmpdir(),'v44-li-p06-'));
 const modules=Object.fromEntries(['museum-materials.mjs','museum-light.mjs','walk-core.mjs'].map(f=>['/'+f,new URL('./'+f,import.meta.url)]));
 modules['/vendor/three.module.min.js']=new URL('../node_modules/three/build/three.module.min.js',import.meta.url);
 modules['/vendor/three.core.min.js']=new URL('../node_modules/three/build/three.core.min.js',import.meta.url);
 let browser;const errors=[];
 try{
  const manifest=await bakeMuseum(dir);
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:412,height:824},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
  await page.route('http://museum-seam.test/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"></body>'});
   if(path==='/architecture.json')return route.fulfill({json:manifest});
   if(modules[path])return route.fulfill({contentType:'text/javascript',body:await readFile(modules[path])});
   if(/^\/architecture\/[a-z0-9-]+\.png$/.test(path))return route.fulfill({contentType:'image/png',body:await readFile(join(dir,path.slice(1)))});
   return route.fulfill({status:404,body:'Not found'});
  });
  await page.goto('http://museum-seam.test/');
  const result=await page.evaluate(async()=>{
   const T=await import('/vendor/three.module.min.js'),{loadMuseumMaterials}=await import('/museum-materials.mjs');
   const {ceilingCells,ceilingRevealBoxes,lightPanels,LIGHT_Y,faceUV,faceDimensions,atlasUV}=await import('/museum-light.mjs');
   const {ROOM_INTERIORS,ROOM_HEIGHTS}=await import('/walk-core.mjs');
   const room=0,H=ROOM_HEIGHTS[0],r=ROOM_INTERIORS[0],width=412,height=824,cells=ceilingCells(room),panel=lightPanels(room)[0];
   const camera=new T.PerspectiveCamera(76.6,width/height,.07,42);camera.position.set(-.12,1.62,7.18);camera.rotation.set(.0467,-.0208,0,'YXZ');camera.updateMatrixWorld(true);
   // Exact shared-coordinate topology for A/B only. Production still calls
   // individual surface() cells. Vertex positions/UVs use the same mapping.
   function merged(layout){
    const positions=[],normals=[],uv=[],lightUV=[],indices=[],points=new Map(),dim=faceDimensions(room,'ceiling');
    const vertex=(x,z)=>{const key=x.toFixed(8)+':'+z.toFixed(8);if(points.has(key))return points.get(key);
     const i=positions.length/3,p={x,y:H-.0015,z},[u,v]=faceUV(room,'ceiling',p);
     positions.push(x,p.y,z);normals.push(0,-1,0);uv.push(u*dim.w/1.2,v*dim.h/1.2);lightUV.push(...atlasUV(layout,room,'ceiling',u,v));points.set(key,i);return i;
    };
    for(const c of cells){const a=vertex(c.x-c.w/2,c.z-c.d/2),b=vertex(c.x+c.w/2,c.z-c.d/2),d=vertex(c.x-c.w/2,c.z+c.d/2),e=vertex(c.x+c.w/2,c.z+c.d/2);indices.push(a,b,e,a,e,d)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('museumUV',new T.Float32BufferAttribute(lightUV,2));g.setIndex(indices);g.computeBoundingSphere();return g;
   }
   const project=(x,z)=>{const p=new T.Vector3(x,H-.0015,z).project(camera);return[(p.x*.5+.5)*width,(-p.y*.5+.5)*height]};
   const seamPixels=new Set();
   for(const x of [panel[0]-panel[2]/2,panel[0]+panel[2]/2])for(let z=r.back+.12;z<panel[1]-panel[3]/2-.12;z+=.005){
    const [px,py]=project(x,z);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=Math.round(px)+i,b=Math.round(py)+j;if(a>=0&&a<width&&b>=0&&b<height)seamPixels.add(b*width+a);}
   }
   if(seamPixels.size<20)throw Error('R4 projected seam region missing');
   const shots={};
   for(const aa of [true,false]){
    const renderer=new T.WebGLRenderer({antialias:aa,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
    const museum=await loadMuseumMaterials(renderer),layout=museum.manifest.lightDetail.layout;
    const gl=renderer.getContext(),box=new T.BoxGeometry(1,1,1);
    const flat=new T.MeshBasicMaterial({color:0x999999,toneMapped:false}),marker=new T.MeshBasicMaterial({color:0xff00ff,toneMapped:false}),backing=new T.MeshBasicMaterial({color:0xe9e7e1,toneMapped:false}),emitter=new T.MeshBasicMaterial({color:0xfffcf4,toneMapped:false});
    const sc=new T.Scene();sc.background=new T.Color(0x999999);
    const add=(w,h,d,x,y,z,mat)=>{const mesh=new T.Mesh(box,mat);mesh.scale.set(w,h,d);mesh.position.set(x,y,z);sc.add(mesh);return mesh};
    const bases=cells.map(c=>add(c.w,.14,c.d,c.x,H+.07,c.z,backing));
    const surfaces=cells.map(c=>museum.surface(sc,room,'ceiling',{x:c.x,y:H-.0015,z:c.z,w:c.w,h:c.d,rotationX:Math.PI/2}));
    const native=surfaces[0].material;
    const bias={factor:native.polygonOffsetFactor,units:native.polygonOffsetUnits};
    if(!native.polygonOffset||bias.factor>=0||bias.units>=0)throw Error('Ceiling depth bias missing');
    const joined=new T.Mesh(merged(layout),native);joined.visible=false;sc.add(joined);
    for(const [x,z,w,d] of lightPanels(room))add(w,.022,d,x,H-LIGHT_Y+.011,z,emitter);
    for(const c of ceilingRevealBoxes(room))add(c.w,c.h,c.d,c.x,c.y,c.z,museum.revealMaterial(room));
    for(const [name,useFlat,useJoined,useBacking] of [['native-split',false,false,true],['flat-split',true,false,true],['flat-joined',true,true,true],['native-joined',false,true,true],['flat-no-backing',true,false,false],['flat-fixed',true,false,true],['native-fixed',false,false,true]]){
     const fixed=name.endsWith('-fixed');
     for(const mat of [flat,native]){mat.polygonOffset=fixed;mat.polygonOffsetFactor=bias.factor;mat.polygonOffsetUnits=bias.units;}
     for(const b of bases){b.material=useFlat?marker:backing;b.visible=useBacking}
     for(const m of surfaces){m.visible=!useJoined;m.material=useFlat?flat:native}
     joined.visible=useJoined;joined.material=useFlat?flat:native;
     renderer.render(sc,camera);
     const data=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
     let markerPixels=0,maxMarker=0;
     for(const p of seamPixels){const k=((height-1-Math.floor(p/width))*width+p%width)*4,signal=Math.min(data[k],data[k+2])-data[k+1];if(signal>5)markerPixels++;maxMarker=Math.max(maxMarker,signal)}
     shots[(aa?'aa':'noaa')+'-'+name]={markerPixels,maxMarker,renderCalls:renderer.info.render.calls,samples:gl.getParameter(gl.SAMPLES),png:renderer.domElement.toDataURL('image/png').split(',')[1]};
    }
    joined.geometry.dispose();museum.dispose();box.dispose();for(const m of [flat,marker,backing,emitter])m.dispose();renderer.dispose();renderer.forceContextLoss();
   }
   return{pose:{width,height,x:-.12,y:1.62,z:7.18,yaw:.0208,pitch:.0467,fov:76.6},roi:seamPixels.size,shots};
  });
  assert.deepEqual(errors,[]);
  assert.equal(result.pose.width,412);assert.equal(result.pose.height,824);
  assert(result.roi>20);
  assert(result.shots['aa-native-split'].samples>0,'AA control must have real multisampling');
  assert.equal(result.shots['noaa-native-split'].samples,0);
  // The marker distinguishes a depth-coverage defect from atlas/UV shading.
  // On the pinned software renderer the reference leak must reproduce, and
  // the corrected material must suppress it without disabling MSAA.
  const before=result.shots['aa-flat-split'],after=result.shots['aa-flat-fixed'];
  assert(before.markerPixels>0,'reference seam did not reproduce');
  assert.equal(result.shots['noaa-flat-split'].markerPixels,0);
  assert.equal(result.shots['aa-flat-no-backing'].markerPixels,0);
  assert.equal(after.markerPixels,0,'ceiling depth bias must remove the exposed backing');
  assert.equal(after.samples,before.samples);
  assert.equal(after.renderCalls,before.renderCalls);
  const summaries={};for(const [key,{png,...metrics}] of Object.entries(result.shots)){
   const bytes=Buffer.from(png,'base64');assert(bytes.length>1000);
   await writeFile('v44-li-p06-'+key+'.png',bytes);
   summaries[key]=metrics;
   if(['aa-native-split','aa-native-joined','aa-flat-split','aa-flat-joined','noaa-flat-split','aa-flat-fixed','aa-native-fixed'].includes(key))console.log('VISUAL_LI_P06_'+key.toUpperCase().replaceAll('-','_')+':'+png);
  }
  console.log('LI-P06 seam diagnostic: '+JSON.stringify({pose:result.pose,roi:result.roi,shots:summaries}));
 }finally{await browser?.close();await rm(dir,{recursive:true,force:true})}
});
