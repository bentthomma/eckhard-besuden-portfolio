import * as T from '/vendor/three.module.min.js';
import {cameraFov,clamp,dragThreshold,pinchRadius,projectedBounds} from './scene-core.mjs';
const $=s=>document.querySelector(s), studio=$('#studio'), host=$('#webgl-stage'), bridge=()=>window.BesudenAtelier;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const small=()=>host.clientWidth<800;
const artUrl=w=>'/'+w.path.split('/').map(encodeURIComponent).join('/');
function init(){
 if(!bridge())throw Error('Atelier UI not initialized');
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,small()?1.35:1.75));
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','3D-Atelier. Mit Pfeiltasten drehen, Plus und Minus zoomen. Gemälde antippen oder unten auswählen.');host.append(canvas);
 const scene=new T.Scene();scene.background=new T.Color(0xdeddd9);scene.fog=new T.Fog(0xe5e3df,22,42);
 const camera=new T.PerspectiveCamera(44,1,.1,65), aim=new T.Vector3(0,1.75,-1.6);
 const hemisphere=new T.HemisphereLight(0xfffdfa,0xa8a197,1.65);scene.add(hemisphere);
 const sun=new T.DirectionalLight(0xfff7e8,2.65);sun.position.set(3.5,7,1.1);sun.target.position.set(-1,0,-3);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(small()?1024:2048,small()?1024:2048);Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:22});sun.shadow.normalBias=.025;sun.shadow.bias=-.0001;sun.shadow.radius=3;
 const fill=new T.DirectionalLight(0xe5edff,.62);fill.position.set(-7,4,3);scene.add(fill);
 const spot=new T.SpotLight(0xfff1d9,9,12,.66,.65,2);spot.position.set(-3,4.0,2);spot.target.position.set(-1.3,1.8,-3);spot.visible=false;scene.add(spot,spot.target);
 const mat=(c,roughness=.86)=>new T.MeshStandardMaterial({color:c,roughness,metalness:0});
 const wall=mat(0xe9e5dd),floor=mat(0xd6d0c6),wood=mat(0xd6cec0),white=mat(0xece8df),dark=mat(0xa7a6a2),metal=mat(0xb2b1aa,.48),paper=mat(0xf3f0e9),glass=new T.MeshStandardMaterial({color:0xf3f6f9,roughness:.2,transparent:true,opacity:.18,depthWrite:false}),outer=new T.MeshBasicMaterial({color:0xe2e6eb});
 const unit=new T.BoxGeometry(1,1,1), cylGeo=new T.CylinderGeometry(1,1,1,16);
 function box(parent,w,h,d,x,y,z,m=white,cast=true){const o=new T.Mesh(unit,m);o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o}
 function cylinder(parent,r,h,x,y,z,m=white,r2=r){const g=r===r2?cylGeo:new T.CylinderGeometry(r,r2,1,18);const o=new T.Mesh(g,m);o.scale.set(r===r2?r:1,h,r===r2?r:1);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function group(x=0,y=0,z=0,parent=scene){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 function rod(parent,a,b,r,m=metal){const v=new T.Vector3(...a),w=new T.Vector3(...b),delta=w.clone().sub(v);const o=cylinder(parent,r,delta.length(),...v.add(w).multiplyScalar(.5).toArray(),m);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o}
 const room=group();
 // Open-sided, full-volume studio with a real window opening, sill and jambs.
 box(room,18,.2,18,0,-.105,2,floor,false);
 box(room,10.5,4.8,.23,0,2.4,-4.1,wall,false);
 box(room,.24,4.8,7.6,-5.15,2.4,-.4,wall,false);
 box(room,10.1,.1,.07,0,.09,-3.94,wood,false);
 box(room,.07,.1,7.4,-4.98,.09,-.38,wood,false);
 // Return wall contains a 2.5 × 2.6 metre opening.
 const right=group(5.15,0,-2,room);
 box(right,.24,.76,4.2,0,.38,0,wall,false);box(right,.24,.9,4.2,0,4.35,0,wall,false);
 box(right,.24,3.14,.65,0,2.33,-1.775,wall,false);box(right,.24,3.14,.65,0,2.33,1.775,wall,false);
 box(right,.44,.11,3.15,-.07,.79,0,white,false);box(right,.15,3.14,.10,-.05,2.33,-1.45,white,false);box(right,.15,3.14,.10,-.05,2.33,1.45,white,false);box(right,.15,.10,2.9,-.05,3.84,0,white,false);
 for(const z of [-.48,.48])box(right,.15,3.0,.065,-.03,2.3,z,white);
 box(right,.15,.075,2.9,-.03,2.35,0,white);box(right,.045,3.04,2.9,.03,2.33,0,glass,false);
 // Softly illuminated buildings beyond the glazing, in the same neutral palette.
 box(scene,.15,9,12,9,3,-2,outer,false);
 for(let i=0;i<5;i++){const m=mat(0xd0d4d8+i*0x020202);box(scene,1.1,2.4+(i%3)*.65,1.15,7.5,1.2+(i%3)*.325,-5.0+i*1.5,m,false)}
 const floorLine=mat(0xc9c7c2);for(let i=-5;i<6;i++)box(room,.009,.003,10,i*.88,.003,.8,floorLine,false);
 // Custom procedural contact shadows, no image downloads.
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,5,64,64,64);g.addColorStop(0,'rgba(48,43,37,.28)');g.addColorStop(.5,'rgba(48,43,37,.13)');g.addColorStop(1,'rgba(48,43,37,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);const shadowTex=new T.CanvasTexture(c);const sm=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false});
 function contact(x,z,w,d){const o=new T.Mesh(new T.PlaneGeometry(w,d),sm);o.rotation.x=-Math.PI/2;o.position.set(x,.012,z);scene.add(o)}
 // Paint shelves, stacked canvases, bottles and books.
 const rack=group(-4.71,0,-.6,room);rack.rotation.y=Math.PI/2;
 for(const x of [-1.5,1.5])box(rack,.075,3.6,.075,x,1.8,0,wood);
 let rand=17;const r=()=>{rand=(rand*16807)%2147483647;return rand/2147483647};
 const jarM=[white,paper,dark,wood,metal];
 for(let row=0;row<5;row++){const y=.48+row*.73;box(rack,3.1,.095,.55,0,y,.08,wood);
 for(let j=0;j<7;j++){const x=-1.32+j*.42+(r()-.5)*.07,h=.13+r()*.25,rad=.06+r()*.045;const jar=group(x,y+.055,.11+(r()-.5)*.20,rack);cylinder(jar,rad,h,0,h/2,0,jarM[(row+j)%jarM.length]);cylinder(jar,rad*1.06,.028,0,h+.014,0,metal);if((row+j)%3===0)box(jar,rad*1.2,h*.37,.012,0,h*.48,rad*.96,paper)}}
 for(let i=0;i<4;i++){const frame=group(-4.35,.75+i*.07,2.25+i*.13,room);frame.rotation.set(.08,Math.PI/2-.13,-.12-i*.02);box(frame,1.0+i*.13,1.4+i*.12,.065,0,0,0,wood);box(frame,.94+i*.13,1.34+i*.12,.018,0,0,.044,paper)}
 // Working table with drawer rail, tools, paper and brushes.
 const table=group(2.2,0,.62,room);table.rotation.y=-.13;
 box(table,2.35,.10,1.22,0,.97,0,wood);for(const x of [-1.02,1.02])for(const z of [-.47,.47])box(table,.09,.93,.09,x,.465,z,white);
 box(table,1.9,.12,.045,0,.82,-.48,wood);box(table,1.7,.04,.04,0,.29,.42,metal);
 const pad=box(table,.64,.028,.43,-.46,1.04,-.14,paper);pad.rotation.y=.16;
 const palette=cylinder(table,.29,.024,.44,1.04,.17,white);palette.scale.x*=1.3;palette.scale.z*=.67;
 for(let j=0;j<5;j++){const t=group(-.8+j*.14,1.05,.37,table);t.rotation.y=.4+j*.23;rod(t,[-.13,0,0],[.10,0,0],.011,metal);rod(t,[.10,0,0],[.16,0,0],.019,wood)}
 const cup=group(.83,1.025,-.28,table);cylinder(cup,.09,.18,0,.09,0,dark);for(let j=0;j<8;j++){let a=j*2.4;rod(cup,[0,.08,0],[Math.cos(a)*.10,.29+r()*.13,Math.sin(a)*.10],.012,wood)}
 contact(2.2,.62,3.1,2.1);
 // Artist stool, supply cart and studio floor lamp.
 const stool=group(.37,0,1.32,room);cylinder(stool,.34,.09,0,.65,0,wood);for(let i=0;i<3;i++){let a=i*Math.PI*2/3;rod(stool,[Math.cos(a)*.21,.61,Math.sin(a)*.21],[Math.cos(a)*.31,.035,Math.sin(a)*.31],.035,metal)}contact(.37,1.32,1.2,1.15);
 const cart=group(3.65,0,2.2,room);cart.rotation.y=.09;for(let y of [.20,.52,.84]){box(cart,.72,.055,.48,0,y,0,wood);for(let x of [-.35,.35])box(cart,.035,.09,.48,x,y+.045,0,white)}for(let x of [-.32,.32])for(let z of [-.2,.2]){box(cart,.035,.87,.035,x,.46,z,metal);const w=cylinder(cart,.065,.045,x,.065,z,dark);w.rotation.z=Math.PI/2}for(let j=0;j<4;j++)cylinder(cart,.065,.18+j*.024,-.23+j*.15,.96+j*.012,.03,jarM[j]);contact(3.65,2.2,1.1,.9);
 const lamp=group(-2.8,0,1.2,room);cylinder(lamp,.28,.045,0,.025,0,metal);rod(lamp,[0,.04,0],[0,2.3,0],.028,metal);rod(lamp,[0,2.3,0],[.55,2.7,0],.024,metal);const shade=new T.Mesh(new T.ConeGeometry(.26,.24,24,1,true),white);shade.position.set(.55,2.56,0);shade.rotation.z=.3;shade.castShadow=true;lamp.add(shade);cylinder(lamp,.15,.04,.55,2.47,0,paper);contact(-2.8,1.2,.9,.8);
 // Ladder and two easels are actual meshes.
 const ladder=group(4.3,0,-2.5,room);ladder.rotation.y=-.1;for(let x of [-.26,.26])rod(ladder,[x,.05,.38],[x,2.65,-.12],.043,wood);for(let i=0;i<7;i++)rod(ladder,[-.26,.3+i*.32,.32-i*.06],[.26,.3+i*.32,.32-i*.06],.035,wood);
 const easel=group(-2.0,0,-.3,room);easel.rotation.y=.24;
 for(const x of [-.6,.6])rod(easel,[x,.02,.3],[x*.1,2.8,0],.045,wood);
 rod(easel,[0,.02,-.78],[0,2.5,0],.04,wood);box(easel,1.52,.08,.19,0,.92,.22,wood);box(easel,.4,.07,.10,0,2.58,.18,wood);contact(-2,-.3,1.8,1.6);
 const bench=group(0,0,3.1,room);box(bench,2,.13,.65,0,.46,0,wood);for(const x of [-.86,.86])box(bench,.10,.43,.5,x,.215,0,white);contact(0,3.1,2.8,1.1);
 // Artwork has a canvas thickness and the original image aspect ratio.
 const slots=[],hit=[],loader=new T.TextureLoader(),texCache=new Map();
 function slot(parent,x,y,z,maxW,maxH,rotation=0){const holder=group(x,y,z,parent);holder.rotation.y=rotation;
 const backing=box(holder,maxW,maxH,.055,0,0,0,wood);
 const material=new T.MeshBasicMaterial({color:0xf1eee8,toneMapped:false});
 const painting=new T.Mesh(new T.PlaneGeometry(1,1),material);painting.position.z=.030;holder.add(painting);
 const s={holder,backing,painting,material,maxW,maxH,index:-1,token:0,ready:false};painting.userData.slot=s;backing.userData.slot=s;hit.push(painting,backing);slots.push(s);return s}
 const hero=slot(room,-.20,2.35,-3.94,3.75,2.75);
 const leftArt=slot(room,-4.97,2.02,-2.45,1.22,1.38,Math.PI/2);
 const easelArt=slot(easel,0,1.73,.23,1.45,1.56);easelArt.holder.rotation.x=-.08;
 const smallArt=slot(room,3.28,2.05,-3.94,1.25,1.5);
 function texture(w){const url=artUrl(w);if(!texCache.has(url)){
 const p=loader.loadAsync(url).then(t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}).catch(e=>{texCache.delete(url);throw e});texCache.set(url,p)}return texCache.get(url)}
 let raf=0,visible=true,disposed=false,dirty=true;
 function schedule(){dirty=true;if(!raf&&visible&&!disposed&&!document.hidden)raf=requestAnimationFrame(frame)}
 function updateSlot(s,i){const works=bridge().works;if(!works.length)return;const index=(i%works.length+works.length)%works.length,w=works[index],token=++s.token;
 texture(w).then(t=>{if(token!==s.token||disposed)return;const im=t.image,aspect=im.width/im.height,h=Math.min(s.maxH,s.maxW/aspect),width=h*aspect;s.backing.scale.set(width,h,.055);s.painting.scale.set(width,h,1);s.material.map=t;s.material.color.set(0xffffff);s.material.needsUpdate=true;s.index=index;s.ready=true;renderer.shadowMap.needsUpdate=true;schedule()}).catch(()=>{if(token!==s.token||disposed)return;if(!s.ready){s.material.map=null;s.material.color.set(0xe1dfda);s.material.needsUpdate=true;s.index=-1;if(s===hero)$('#scene-loading').hidden=true;}schedule()})}
 let activeIndex=-1,poolLength=-1,arrange=0;
 function syncWorks(force=false){const b=bridge();if(!b)return;const len=b.works.length;if(force||b.index!==activeIndex||len!==poolLength){activeIndex=b.index;poolLength=len;slots.forEach((s,i)=>updateSlot(s,activeIndex+i));renderer.shadowMap.needsUpdate=true}}
 // Camera moves around the architecture, not a transformed image. User drag has inertia.
 const presets=[{theta:.13,radius:7.6,y:2.22,target:[-.2,2.08,-2.25],de:'Atelier',en:'Studio'},{theta:-.48,radius:7.5,y:2.30,target:[-2.25,1.92,-1.8],de:'Staffelei',en:'Easel'},{theta:.66,radius:7.8,y:2.45,target:[.9,1.85,-2.15],de:'Arbeitstisch',en:'Work table'},{theta:.02,radius:5.8,y:2.35,target:[-.2,2.32,-3.45],de:'Gemälde',en:'Painting'}];
 let preset=0,theta=presets[0].theta,radius=presets[0].radius,y=presets[0].y,tTheta=theta,tRadius=radius,tY=y;
 let target=new T.Vector3(...presets[0].target),tTarget=target.clone(),pointerX=0,pointerY=0,drag=null,exploring=false,wasDark=null,scrollT=0,last=performance.now(),firstFrame=false;
 const pointers=new Map();let pinch=null;const pointerDistance=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 const ray=new T.Raycaster(),mouse=new T.Vector2();
 function updateControls(){const p=presets[preset],de=bridge().language==='de';$('#view-name').textContent=String(preset+1).padStart(2,'0')+' / '+String(presets.length).padStart(2,'0')+' — '+(de?p.de:p.en);const toggle=$('#explore');toggle.textContent=exploring?(de?'Fertig':'Done'):(de?'Umsehen':'Look around');toggle.setAttribute('aria-pressed',String(exploring));$('#scene-hint').hidden=!exploring;}
 function setPreset(n,instant=false){preset=(n+presets.length)%presets.length;const p=presets[preset];tTheta=small()?p.theta*.72:p.theta;tRadius=p.radius;tY=p.y;tTarget.set(...p.target);pointerX=pointerY=0;updateControls();if(instant||reduced.matches){theta=tTheta;radius=tRadius;y=tY;target.copy(tTarget)}schedule()}
 function setExplore(v){exploring=v;canvas.classList.toggle('exploring',v);if(!v){drag=null;pinch=null;pointers.clear()}updateControls();if(v)canvas.focus({preventScroll:true});schedule()}
 function updateLight(){const darkMode=bridge().dark;if(darkMode===wasDark)return;wasDark=darkMode;scene.background.set(darkMode?0x1b1c20:0xdeddd9);scene.fog.color.set(darkMode?0x1b1c20:0xe5e3df);hemisphere.intensity=darkMode?.42:1.65;sun.intensity=darkMode?.42:2.65;fill.intensity=darkMode?.15:.62;spot.visible=darkMode;renderer.toneMappingExposure=darkMode?1.02:1.06;renderer.shadowMap.needsUpdate=true;schedule()}
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setPixelRatio(Math.min(devicePixelRatio||1,small()?1.35:1.75));renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=cameraFov(w,h);camera.updateProjectionMatrix();schedule()}
 function frame(now){raf=0;if(disposed||!visible)return;const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;const ease=reduced.matches?1:1-Math.exp(-dt*6);const parallax=!exploring&&!reduced.matches;const angleGoal=tTheta+(parallax?pointerX*.035+scrollT*.055:0),radGoal=tRadius-(parallax?scrollT*.5:0),yGoal=tY+(parallax?pointerY*.08:0);const changed=Math.abs(theta-angleGoal)+Math.abs(radius-radGoal)+Math.abs(y-yGoal)+target.distanceTo(tTarget)>.0005;
 theta+=(angleGoal-theta)*ease;radius+=(radGoal-radius)*ease;y+=(yGoal-y)*ease;target.lerp(tTarget,ease);
 camera.position.set(target.x+Math.sin(theta)*radius,y,target.z+Math.cos(theta)*radius);camera.lookAt(target);camera.updateMatrixWorld();
 if(dirty||changed||!firstFrame){dirty=false;renderer.render(scene,camera);if(!firstFrame&&hero.ready){firstFrame=true;studio.classList.add('webgl-ready');$('#scene-tools').hidden=false;$('#scene-loading').hidden=true}}
 if(changed&&!raf&&!document.hidden)raf=requestAnimationFrame(frame)}
 function getHit(e){const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(mouse,camera);return ray.intersectObjects(hit.filter(o=>o.userData.slot.ready),false)[0]?.object.userData.slot||null}
 function artworkRect(s){s.painting.updateWorldMatrix(true,false);const rect=canvas.getBoundingClientRect();const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([x,y])=>{const p=s.painting.localToWorld(new T.Vector3(x,y,0)).project(camera);return {x:p.x,y:p.y}});return projectedBounds(corners,rect)}
 function openArtwork(s){if(!s?.ready)return;bridge().open(s.index,canvas,artworkRect(s))}
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(exploring||e.pointerType==='mouse')canvas.setPointerCapture(e.pointerId);if(exploring&&pointers.size===2){pinch={distance:pointerDistance(),radius:tRadius};drag=null;return}if(pointers.size===1)drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false}});
 canvas.addEventListener('pointermove',e=>{if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&pointers.size>=2){tRadius=pinchRadius(pinch.radius,pinch.distance,pointerDistance());schedule();return}if(drag?.id===e.pointerId){const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;if(dragThreshold(e.clientX-drag.x,e.clientY-drag.y))drag.moved=true;if(drag.moved&&(exploring||e.pointerType==='mouse')){tTheta=clamp(tTheta-dx*.0035,-.72,.85);tY=clamp(tY+dy*.006,1.65,4.2);schedule()}drag.lastX=e.clientX;drag.lastY=e.clientY}else if(!pointers.size){if(!reduced.matches&&e.pointerType==='mouse'){const rect=canvas.getBoundingClientRect();pointerX=(e.clientX-rect.left)/rect.width-.5;pointerY=(e.clientY-rect.top)/rect.height-.5;schedule()}canvas.classList.toggle('hit',!!getHit(e))}});
 function releasePointer(e,allowClick){const wasPinching=!!pinch;const click=allowClick&&!wasPinching&&drag?.id===e.pointerId&&!drag.moved;pointers.delete(e.pointerId);if(pointers.size<2)pinch=null;if(drag?.id===e.pointerId)drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(click)openArtwork(getHit(e))}
 canvas.addEventListener('pointerup',e=>releasePointer(e,true));
 canvas.addEventListener('pointercancel',e=>releasePointer(e,false));canvas.addEventListener('lostpointercapture',e=>releasePointer(e,false));
 canvas.addEventListener('pointerleave',()=>{pointerX=pointerY=0;canvas.classList.remove('hit');schedule()});
 canvas.addEventListener('wheel',e=>{if(!exploring)return;e.preventDefault();tRadius=clamp(tRadius+e.deltaY*.009,3.5,14);schedule()},{passive:false});
 canvas.addEventListener('keydown',e=>{let handled=true;switch(e.key){case'ArrowLeft':tTheta=clamp(tTheta-.12,-.72,.85);break;case'ArrowRight':tTheta=clamp(tTheta+.12,-.72,.85);break;case'ArrowUp':tY=clamp(tY+.16,1.65,4.8);break;case'ArrowDown':tY=clamp(tY-.16,1.65,4.8);break;case'+':case'=':tRadius=clamp(tRadius-.45,3.5,14);break;case'-':tRadius=clamp(tRadius+.45,3.5,14);break;case'Escape':setExplore(false);break;case'Enter':openArtwork(hero);break;default:handled=false}if(handled){e.preventDefault();schedule()}});
 $('#explore').addEventListener('click',()=>setExplore(!exploring));
 $('#camera-next').addEventListener('click',()=>setPreset(preset+1));
 $('#light').addEventListener('click',updateLight);
 $('#reset').addEventListener('click',()=>{setPreset(0);setExplore(false);arrange=0;easel.rotation.y=.24;table.rotation.y=-.13;renderer.shadowMap.needsUpdate=true;setTimeout(()=>{syncWorks(true);updateLight()},300)});
 $('#rearrange').addEventListener('click',()=>{arrange++;easel.rotation.y=.24+(arrange%3-1)*.26;table.rotation.y=-.13+(arrange%3-1)*.12;renderer.shadowMap.needsUpdate=true;setTimeout(()=>syncWorks(true),310);setPreset((preset+1)%3)});
 const observer=new MutationObserver(()=>{syncWorks();updateLight();updateControls()});observer.observe($('#hero-image'),{attributes:true,attributeFilter:['src']});observer.observe($('#art-grid'),{childList:true});observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','lang']});
 window.addEventListener('scroll',()=>{scrollT=clamp(scrollY/Math.max(1,studio.offsetHeight),0,1);if(visible)schedule()},{passive:true});
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
 const io=new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible){last=performance.now();schedule()}else if(raf){cancelAnimationFrame(raf);raf=0}},{threshold:0});io.observe(studio);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0}else{last=performance.now();schedule()}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;if(raf)cancelAnimationFrame(raf);studio.classList.remove('webgl-ready');$('#scene-tools').hidden=true;canvas.remove();observer.disconnect();resizeObserver.disconnect();io.disconnect();$('#scene-loading').hidden=true});
 setPreset(0,true);resize();syncWorks(true);updateLight();renderer.shadowMap.needsUpdate=true;schedule();
}
function boot(){try{init()}catch(e){console.warn('WebGL atelier unavailable; using accessible fallback.',e);$('#scene-loading').hidden=true;studio.classList.remove('webgl-ready');$('#webgl-stage').querySelector('canvas')?.remove();$('#scene-tools').hidden=true}}
if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
