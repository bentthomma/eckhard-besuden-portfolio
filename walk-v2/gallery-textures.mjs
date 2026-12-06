import * as T from '/vendor/three.module.min.js';
import {clamp,dist,roomOf,lineOfSight} from './walk-core.mjs';
import {revealMaterial} from './gallery-intro.mjs';
import {BASE_EDGE,REQUEST_GRACE,prediction,budgetFor,gpuBytes,variantBytes,detailVariant,texturePriority,evictionOrder,fadeProgress} from './streaming.mjs';
const uri=path=>'/'+path.split('/').map(encodeURIComponent).join('/');
export async function loadBaseAtlas(works){
 if(!works.length||works.some(w=>!w.base||typeof w.base.atlas!=='string'||!/^textures\/base-[a-f0-9]{20}\.webp$/.test(w.base.atlas)||w.base.atlas!==works[0].base.atlas||![w.base.x,w.base.y,w.base.width,w.base.height,w.base.edge].every(Number.isInteger)||w.base.width>BASE_EDGE||w.base.height>BASE_EDGE||w.base.width<1||w.base.height<1||w.base.x<0||w.base.y<0))throw Error('Invalid base image manifest');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);let objectURL;
 try{const response=await fetch(uri(works[0].base.atlas),{signal:controller.signal,cache:'force-cache'});if(!response.ok)throw Error('Base atlas '+response.status);objectURL=URL.createObjectURL(await response.blob());const image=new Image();image.src=objectURL;await image.decode();
 if(works.some(w=>w.base.x+w.base.width>image.naturalWidth||w.base.y+w.base.height>image.naturalHeight))throw Error('Base atlas bounds');return image}
 finally{clearTimeout(timeout);if(objectURL)URL.revokeObjectURL(objectURL)}
}
export function visibleFrom(a,position,volume){
 const s=a.s;if((position.x-s.x)*s.nx+(position.z-s.z)*s.nz<.075)return false;
 if(!volume.intersectsBox(a.box))return false;
 const half=a.size.w*.48,tx=Math.cos(s.rot),tz=-Math.sin(s.rot);
 return [-half,0,half].some(v=>lineOfSight(position,{x:s.x+tx*v,z:s.z+tz*v}));
}
async function decodeImage(blob){
 if(typeof createImageBitmap==='function'){try{return{image:await createImageBitmap(blob,{imageOrientation:'flipY'}),bitmap:true}}catch{}}
 const object=URL.createObjectURL(blob);try{const image=new Image();image.src=object;await image.decode();return{image,bitmap:false}}finally{URL.revokeObjectURL(object)}
}
export function createArtworkStream({renderer,camera,stage,revealUniforms,reduced,atlas,request,invalidate,statsEnabled}){
 const arts=[],budget=budgetFor(innerWidth<700||(navigator.deviceMemory||8)<=4),limit=innerWidth<700?3:4;
 const predictionCamera=new T.PerspectiveCamera(),predictionMatrix=new T.Matrix4();
 let baseCount=0,baseBytes=0,activeLoads=0,requests=0,predictedRequests=0,upgrades=0,evictions=0,errors=0,peak=0,maxBlank=0,timer=0,disposed=false;
 const anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 function makeMaterial(work){const b=work.base,c=document.createElement('canvas');c.width=b.width;c.height=b.height;
 const context=c.getContext('2d',{alpha:false});if(!context)throw Error('Base crop unavailable');context.drawImage(atlas,b.x,b.y,b.width,b.height,0,0,b.width,b.height);
 return layerFromCanvas(c)}
 function layerFromCanvas(c){const bytes=gpuBytes(c.width,c.height);const base=new T.CanvasTexture(c);base.colorSpace=T.SRGBColorSpace;base.anisotropy=anisotropy;renderer.initTexture(base);baseBytes+=bytes;baseCount++;peak=Math.max(peak,usedBytes());
 // A single artwork plane; two texture samplers blend in linear space.
 // The permanent base is also the standard material map, so UVs and color-space
 // flags stay stable even when a detail layer is replaced.
 const uniforms={from:{value:base},to:{value:base},blend:{value:0}},material=revealMaterial(new T.MeshBasicMaterial({color:0xffffff,map:base,toneMapped:false,side:T.FrontSide}),revealUniforms),reveal=material.onBeforeCompile;
 material.onBeforeCompile=shader=>{
   reveal(shader);shader.uniforms.besudenFrom=uniforms.from;shader.uniforms.besudenTo=uniforms.to;shader.uniforms.besudenBlend=uniforms.blend;
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D besudenFrom;\nuniform sampler2D besudenTo;\nuniform float besudenBlend;').replace('#include <map_fragment>','#ifdef USE_MAP\n diffuseColor *= mix(texture2D(besudenFrom,vMapUv), texture2D(besudenTo,vMapUv), besudenBlend);\n#endif');
 };
 material.customProgramCacheKey=()=> 'besuden-art-crossfade-v35';
 return{base,baseAllocation:bytes,uniforms,material,detail:null,transition:null,job:null,priority:0,desiredVariant:null,lastUsed:0,lastWanted:0,failUntil:0,failures:0,alive:true,visibleNow:false,predicted:false};
 }
 async function prepareWall(work,signal){
  const response=await fetch(uri(work.path),{signal,cache:'force-cache'});if(!response.ok)throw Error('Random artwork '+response.status);
  const blob=await response.blob();if(signal.aborted||disposed)throw new DOMException('Cancelled','AbortError');
  const object=URL.createObjectURL(blob);try{const image=new Image();image.src=object;await image.decode();if(signal.aborted||disposed)throw new DOMException('Cancelled','AbortError');
   const w=image.naturalWidth,h=image.naturalHeight,scale=Math.min(1,768/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
   const bytes=gpuBytes(c.width,c.height);if(!ensureBudget(bytes,null))throw Error('Random wall image budget');
   const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('Random wall canvas unavailable');ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,c.width,c.height);
   const layer=layerFromCanvas(c);return{work:{...work,width:w,height:h,base:{edge:Math.max(c.width,c.height),width:c.width,height:c.height},variants:[]},layer};
  }finally{URL.revokeObjectURL(object)}
 }
 function register(a){if(!arts.includes(a))arts.push(a)}
 function seal(){atlas=null;if(baseBytes>budget)throw Error('Permanent art exceeds texture budget')}
 function freeDetail(d){if(!d)return;d.texture.dispose();d.bitmap?.close?.()}
 function releaseDetail(a){const old=a.detail,next=a.transition?.next;a.detail=null;a.transition=null;
 a.uniforms.from.value=a.base;a.uniforms.to.value=a.base;a.uniforms.blend.value=0;
 freeDetail(old);freeDetail(next);if(old||next)evictions++;request()}
 function disposeArt(a){if(!a.alive)return;a.alive=false;if(a.job){a.job.controller.abort();a.job=null}releaseDetail(a);a.base.dispose();a.material.dispose();baseBytes=Math.max(0,baseBytes-(a.baseAllocation||0));baseCount=Math.max(0,baseCount-1);const i=arts.indexOf(a);if(i>=0)arts.splice(i,1)}
 function pause(){if(timer){clearTimeout(timer);timer=0}for(const a of arts)if(a.job){a.job.controller.abort();a.job=null}}
 function dispose(){disposed=true;pause();for(const a of [...arts])disposeArt(a)}
 function usedBytes(){return baseBytes+arts.reduce((n,a)=>n+(a.detail?.bytes||0)+(a.transition?.next?.bytes||0)+(a.job?.bytes||0),0)}
 function ensureBudget(bytes,candidate){if(usedBytes()+bytes<=budget)return true;
 for(const a of evictionOrder(arts)){if(a===candidate)continue;releaseDetail(a);if(usedBytes()+bytes<=budget)return true}return usedBytes()+bytes<=budget}
 function start(a,variant){const reserved=variantBytes(a.work,variant);if(!ensureBudget(reserved,a))return false;
 const controller=new AbortController(),job={controller,variant,bytes:reserved};a.job=job;activeLoads++;requests++;if(!a.visibleNow&&a.predicted)predictedRequests++;
 peak=Math.max(peak,usedBytes());(async()=>{let decoded=null,texture=null,committed=false;try{
 const response=await fetch(uri(variant.path),{signal:controller.signal,cache:'force-cache'});if(!response.ok)throw Error('Artwork '+response.status);
 decoded=await decodeImage(await response.blob());if(!a.alive||a.job!==job||controller.signal.aborted||disposed)return;
 const actual=gpuBytes(decoded.image.width,decoded.image.height);a.job=null;if(!ensureBudget(actual,a)){a.failUntil=performance.now()+2000;return}
 texture=new T.Texture(decoded.image);texture.flipY=!decoded.bitmap;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=anisotropy;texture.needsUpdate=true;renderer.initTexture(texture);
 const next={texture,bitmap:decoded.bitmap?decoded.image:null,variant,bytes:actual};a.failures=0;a.failUntil=0;
 a.uniforms.from.value=a.detail?.texture||a.base;a.uniforms.to.value=texture;a.uniforms.blend.value=0;
 a.transition={next,start:performance.now()};committed=true;upgrades++;a.lastUsed=performance.now();peak=Math.max(peak,usedBytes());invalidate();
 }catch(e){if(e.name!=='AbortError'&&a.alive&&!disposed&&!controller.signal.aborted){a.failures++;a.failUntil=performance.now()+Math.min(15000,2500*a.failures);errors++;console.warn('Artwork detail unavailable; base retained',variant.path,e.message)}}
 finally{if(!committed){texture?.dispose();if(decoded?.bitmap)decoded.image.close()}if(a.job===job)a.job=null;activeLoads--;if(!disposed)invalidate()}})();return true}
 function advanceFades(now){let changing=false,finished=false;for(const a of arts){if(!a.transition)continue;const v=reduced.matches?1:fadeProgress(now,a.transition.start);a.uniforms.blend.value=v;changing=true;
 if(v>=1){const old=a.detail;a.detail=a.transition.next;a.transition=null;a.uniforms.from.value=a.detail.texture;a.uniforms.to.value=a.detail.texture;a.uniforms.blend.value=0;freeDetail(old);finished=true}}if(finished)invalidate();return changing}
 function projectedBounds(a){const corners=[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]],point=new T.Vector3(),viewPoint=new T.Vector3(),points=[];for(const [x,y] of corners){point.set(x,y,0).applyMatrix4(a.plane.matrixWorld);viewPoint.copy(point).applyMatrix4(camera.matrixWorldInverse);if(viewPoint.z>-.08)return null;point.project(camera);points.push({x:(point.x+1)*stage.clientWidth/2,y:(1-point.y)*stage.clientHeight/2})}
 const xs=points.map(q=>q.x),ys=points.map(q=>q.y);return{left:Math.min(...xs),top:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)}}
 function projectedPixels(a){const r=projectedBounds(a),max=Math.max(stage.clientWidth,stage.clientHeight);return (r?Math.min(max,Math.max(r.width,r.height)):max)*renderer.getPixelRatio()}
 function estimatedPixels(a,v){const distance=Math.max(.45,Math.hypot(v.x-a.s.x,v.z-a.s.z));return Math.min(Math.max(stage.clientWidth,stage.clientHeight),1.16*Math.max(a.size.w,a.size.h)*stage.clientHeight/(2*Math.tan(camera.fov*Math.PI/360)*distance))*renderer.getPixelRatio()}
 function predictedViews(state){return prediction(state).map(v=>{predictionCamera.fov=Math.min(100,camera.fov+20);predictionCamera.aspect=camera.aspect;predictionCamera.near=camera.near;predictionCamera.far=camera.far;predictionCamera.position.set(v.x,1.62,v.z);predictionCamera.rotation.set(v.pitch,-v.yaw,0,'YXZ');predictionCamera.updateProjectionMatrix();predictionCamera.updateMatrixWorld(true);predictionMatrix.multiplyMatrices(predictionCamera.projectionMatrix,predictionCamera.matrixWorldInverse);return{...v,volume:new T.Frustum().setFromProjectionMatrix(predictionMatrix)}})}
 function update(now,state){if(disposed)return;const views=predictedViews(state),p=state.position;let visibilityCount=0,predictedCount=0,retryAt=Infinity;
 for(const a of arts){a.visibleNow=visibleFrom(a,p,state.frustum);a.predicted=false;let pixels=a.visibleNow?projectedPixels(a):0,lead=Infinity;
 for(const v of views){if(!visibleFrom(a,v,v.volume))continue;a.predicted=true;lead=Math.min(lead,v.lead);pixels=Math.max(pixels,estimatedPixels(a,v))}
 const target=state.targetPath===a.work.path,reserve=roomOf(p.z)===a.i&&dist(p,a.s)<4.3&&lineOfSight(p,a.s);
 if(target)pixels=Math.max(pixels,Math.max(stage.clientWidth,stage.clientHeight)*renderer.getPixelRatio());
 a.priority=texturePriority({visible:a.visibleNow,predicted:a.predicted,lead,pixels,target,reserve});if(a.visibleNow)visibilityCount++;else if(a.predicted)predictedCount++;
 if(a.priority>=300){a.lastWanted=now;if(a.detail)a.lastUsed=now}else if(a.job&&now-a.lastWanted>REQUEST_GRACE){a.job.controller.abort();a.job=null}
 const current=a.transition?.next?.variant||a.detail?.variant||null;a.desiredVariant=a.priority>=300?detailVariant(a.work,pixels,current):null;
 if(a.failures>=3&&a.priority<300){a.failures=0;a.failUntil=0}if(a.desiredVariant&&a.failures<3&&a.failUntil>now)retryAt=Math.min(retryAt,a.failUntil);
 }
 // One request lane always remains available for a newly visible work.
 const queue=arts.filter(a=>a.desiredVariant&&!a.job&&!a.transition&&a.failures<3&&a.failUntil<=now).sort((a,b)=>b.priority-a.priority);
 for(const a of queue){if(activeLoads>=limit)break;if(a.priority<1000&&activeLoads>=limit-1)continue;start(a,a.desiredVariant)}
 if(timer){clearTimeout(timer);timer=0}if(Number.isFinite(retryAt))timer=setTimeout(()=>{timer=0;invalidate()},Math.max(100,retryAt-now));
 if(statsEnabled){const missing=arts.filter(a=>a.visibleNow&&(!a.base||!a.uniforms.from.value)).length,bytes=usedBytes();maxBlank=Math.max(maxBlank,missing);peak=Math.max(peak,bytes);
 const samples=arts.filter(a=>a.visibleNow).map(a=>({rect:projectedBounds(a),path:a.work.path,facing:((p.x-a.s.x)*a.s.nx+(p.z-a.s.z)*a.s.nz)/Math.max(.1,dist(p,a.s))})).filter(a=>a.rect&&a.rect.width>=32&&a.rect.height>=32&&a.facing>.66&&a.rect.left>=0&&a.rect.top>=0&&a.rect.left+a.rect.width<=stage.clientWidth&&a.rect.top+a.rect.height<=stage.clientHeight).sort((a,b)=>b.rect.width*b.rect.height-a.rect.width*a.rect.height).slice(0,5);
 Object.assign(stage.dataset,{baseCount:String(baseCount),baseBytes:String(baseBytes),visibleCount:String(visibilityCount),predictedCount:String(predictedCount),blankVisible:String(missing),maxBlank:String(maxBlank),artBytes:String(bytes),artPeak:String(peak),artBudget:String(budget),detailRequests:String(requests),predictedRequests:String(predictedRequests),detailUpgrades:String(upgrades),detailErrors:String(errors),evictions:String(evictions),artSamples:JSON.stringify(samples)});
 document.querySelector('#render-stats').textContent='Grundtexturen: '+baseCount+' / '+arts.length+'\\nSichtbar / voraus: '+visibilityCount+' / '+predictedCount+'\\nDetailtexturen: '+arts.filter(a=>a.detail||a.transition).length+'\\nArt-GPU: '+(bytes/1048576).toFixed(1)+' / '+(budget/1048576)+' MiB\\nAnfragen: '+activeLoads+' / '+limit+' · '+requests+' gesamt\\nVorausladungen: '+predictedRequests+'\\nFehlende Basis im Sichtfeld: '+missing;
 }
 }
 return {makeMaterial,prepareWall,register,seal,disposeArt,pause,dispose,update,advanceFades,visibleFrom};
}
