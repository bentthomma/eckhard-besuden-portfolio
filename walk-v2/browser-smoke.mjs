// Run after build: node walk-v2/browser-smoke.mjs
import {chromium} from 'playwright';
import {exhibitionView,cameraFov,seatedComposition} from './view-v44.mjs';
import {ATRIUM,benchApproach} from './walk-core.mjs';
import {ceilingRevealBoxes} from './museum-light.mjs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml','.txt':'text/plain','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{try{const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=resolve(root,'.'+(raw==='/'?'/index.html':raw));if(!p.startsWith(root+sep))throw Error('Invalid path');const s=await stat(p);if(!s.isFile())throw Error('Not a file');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;const errors=[],origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const desktop=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1});const page=await desktop.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 const state=async p=>p.locator('#stage').evaluate(el=>({x:Number(el.dataset.x),z:Number(el.dataset.z),yaw:Number(el.dataset.yaw),pitch:Number(el.dataset.pitch),speed:Number(el.dataset.speed),motion:el.dataset.motion}));
 async function ready(p){await p.goto(origin+'/?stats=1');await p.waitForFunction(()=>document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.x!==undefined&&document.querySelector('#loading').hidden,{timeout:20000});const skip=p.locator('#genesis-skip');if(await skip.isVisible()){try{await skip.click({timeout:1500})}catch(e){if(e.name!=='TimeoutError')throw e;/* The optional shortcut may disappear while the intro naturally finishes. The dedicated Genesis test still requires an explicit skip. */}}await p.waitForFunction(()=>document.documentElement.dataset.intro==='done',null,{timeout:20000});if(await p.locator('#start').isVisible())await p.locator('#start').click();await p.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle')}
 async function rightDrag(p,dx,dy){await p.mouse.move(550,310);await p.mouse.down({button:'right'});await p.mouse.move(550+dx,310+dy,{steps:8});await p.mouse.up({button:'right'});}
 // Keep diagnostics available to assertions but exclude the debug overlay from visual evidence.
 const evidenceShot=(p,options={})=>p.screenshot({...options,style:'#render-stats{visibility:hidden!important}'});
 // Same-camera comparison. Log small actual browser captures for visual review.
 const visual=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'reduce'});const capture=await visual.newPage();capture.on('pageerror',e=>errors.push(e.message));capture.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 async function sceneShot(legacy){await capture.goto(origin+'/?stats=1'+(legacy?'&graphics=legacy':''));await capture.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.graphics,null,{timeout:30000});await capture.waitForFunction(()=>document.documentElement.dataset.intro==='done');if(await capture.locator('#start').isVisible())await capture.locator('#start').click();await capture.waitForTimeout(200);const before=await state(capture);const actual=await capture.locator('#stage').evaluate(e=>({graphics:e.dataset.graphics,patches:Number(e.dataset.lightPatches),baseCount:Number(e.dataset.baseCount),featureLights:Number(e.dataset.featureLights),nativeFeatureLights:Number(e.dataset.nativeFeatureLights),ceilingReveals:JSON.parse(e.dataset.ceilingReveals)}));assert.deepEqual(actual.ceilingReveals,ceilingRevealBoxes(0).map(c=>[c.x,c.y,c.z,c.w,c.h,c.d]),'Rendered aperture must use the tested non-coplanar reveal boxes');assert.equal(actual.graphics,legacy?'legacy':'baked');assert.equal(actual.featureLights,legacy?0:2,'Neutral fields must attach to exactly the two intended feature slabs');assert.equal(actual.nativeFeatureLights,legacy?0:2,'Both slabs must use the shared native atlas, not a second lighting pass');assert.equal(actual.baseCount,24);if(!legacy)assert(actual.patches>300);await capture.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');const image=await evidenceShot(capture);const jpeg=await sharp(image).resize(700).jpeg({quality:72}).toBuffer();return{image,jpeg,pose:before,actual}}
 const previous=await sceneShot(true),modern=await sceneShot(false);assert.deepEqual(previous.pose,modern.pose);assert(!previous.jpeg.equals(modern.jpeg));
 await sharp(previous.image).toFile('v36-before.png');await sharp(modern.image).toFile('v36-after.png');
 console.log('VISUAL_LEGACY:'+previous.jpeg.toString('base64'));console.log('VISUAL_BAKED:'+modern.jpeg.toString('base64'));
 console.log('PASS identical viewpoint graphics comparison; '+modern.actual.patches+' diffuse-light patches');console.log('PASS runtime ceiling reveal geometry uses inset boxes in both baked and legacy modes');
 for(const [key,room] of [['new',0],['random',0]]){await capture.locator('#home').click();await capture.locator('[data-wall="'+key+'"]').click();await capture.waitForFunction(r=>document.querySelector('#stage').dataset.motion==='idle'&&document.querySelector('#room-name').textContent.startsWith('0'+(r+1)),room);await capture.waitForTimeout(350);const shot=await evidenceShot(capture);await sharp(shot).toFile('v310-'+key+'.png');console.log('VISUAL_ARCHITECTURE_'+key.toUpperCase()+':'+(await sharp(shot).resize(700).jpeg({quality:72}).toBuffer()).toString('base64'))}
 await capture.locator('#home').click();await capture.locator('[data-wall="water"]').click();const waterGoal=exhibitionView('water',cameraFov(1100,760),1100/760).point;await capture.waitForFunction(goal=>{const d=document.querySelector('#stage').dataset;return d.motion==='idle'&&Math.hypot(Number(d.x)-goal.x,Number(d.z)-goal.z)<.05},waterGoal);await capture.waitForTimeout(300);
 const waterShot=await evidenceShot(capture);await sharp(waterShot).toFile('v41-waterfall.png');console.log('VISUAL_ARCHITECTURE_WATER:'+(await sharp(waterShot).resize(700).jpeg({quality:72}).toBuffer()).toString('base64'));console.log('PASS waterfall viewpoint reachable');
 // Collect temporal evidence with motion enabled; keep the original static matched reference above.
 await capture.emulateMedia({reducedMotion:'no-preference'});await capture.evaluate(()=>window.dispatchEvent(new Event('resize')));await capture.waitForTimeout(350);
 const waterEvidencePose=await state(capture);for(const label of ['A','B']){if(label==='B')await capture.waitForTimeout(700);const pose=await state(capture);assert.deepEqual(pose,waterEvidencePose,'Temporal water captures must retain their camera pose');const shot=await evidenceShot(capture,{path:'v44-water-motion-'+label.toLowerCase()+'.png'});console.log('VISUAL_POSE_WATER_MOTION_'+label+':'+JSON.stringify({pose,viewport:capture.viewportSize(),reducedMotion:await capture.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)}));console.log('VISUAL_V44_WATER_MOTION_'+label+':'+(await sharp(shot).resize(700).jpeg({quality:72}).toBuffer()).toString('base64'))}await capture.emulateMedia({reducedMotion:'reduce'});
 // Standardized rear-room views and camera metadata for every lighting review.
 async function visualCapture(p,name){await p.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');const screenshot=await evidenceShot(p);const pose=await state(p),diagnostics=await p.locator('#stage').evaluate(e=>({graphics:e.dataset.graphics,lightPatches:e.dataset.lightPatches,artPeak:e.dataset.artPeak,artBudget:e.dataset.artBudget,eyeHeight:e.dataset.eyeHeight,standingFov:e.dataset.standingFov,cameraFov:e.dataset.cameraFov,seatTargetFov:e.dataset.seatTargetFov,seatBlend:e.dataset.seatBlend,baseCount:e.dataset.baseCount}));await sharp(screenshot).toFile('v44-'+name.toLowerCase()+'.png');console.log('VISUAL_POSE_'+name+':'+JSON.stringify({pose,diagnostics,viewport:p.viewportSize()}));console.log('VISUAL_V44_'+name+':'+(await sharp(screenshot).resize(700).jpeg({quality:72}).toBuffer()).toString('base64'));return pose}
 for(const room of [1,2]){await capture.locator('#home').click();await capture.locator('#map-toggle').click();await capture.locator('[data-room="'+room+'"]').click();await capture.waitForFunction(i=>document.querySelector('#room-name').textContent.startsWith('0'+(i+1))&&document.querySelector('#stage').dataset.motion==='idle',room);await visualCapture(capture,'ROOM_'+(room+1))}
 await visual.close();
 // Genesis must be an actual sampled 3D scene, not a separate generated asset.
 const genesisContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1});
 const genesisPage=await genesisContext.newPage();genesisPage.on('pageerror',e=>errors.push(e.message));genesisPage.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 const blackFraction=async image=>{const {data,info}=await sharp(image).resize(160,110).removeAlpha().raw().toBuffer({resolveWithObject:true});let n=0;for(let i=0;i<data.length;i+=info.channels)if(Math.max(data[i],data[i+1],data[i+2])<12)n++;return n/(data.length/info.channels)};
 await genesisPage.goto(origin+'/?stats=1');
 await genesisPage.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.genesisActive==='true',{},{timeout:30000});
 await genesisPage.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');
 const gates=await genesisPage.evaluate(()=>['#gallery-pill','.top','#hint'].map(s=>getComputedStyle(document.querySelector(s)).visibility));assert.deepEqual(gates,['hidden','hidden','hidden']);await genesisPage.keyboard.press('KeyW');await genesisPage.mouse.click(550,370);assert.notEqual(await genesisPage.locator('html').getAttribute('data-intro'),'done');
 const seedPose=await state(genesisPage),seed=await evidenceShot(genesisPage),seedBlack=await blackFraction(seed);assert(seedBlack>.66,'Genesis seed should be almost entirely black, got '+seedBlack);
 await genesisPage.locator('#simulation-sound').click();await genesisPage.waitForFunction(()=>document.querySelector('#simulation-controls').dataset.audio==='ready',null,{timeout:15000});assert(await genesisPage.locator('#simulation-sound').getAttribute('aria-pressed')==='true');console.log('PASS original bundled voice assets decoded and sound activated');
 await genesisPage.waitForFunction(()=>document.documentElement.dataset.intro==='resolve'||document.documentElement.dataset.intro==='interface'||document.documentElement.dataset.intro==='done',null,{timeout:12000});
 const resolving=await evidenceShot(genesisPage);
 await genesisPage.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#stage').dataset.genesisActive==='false',null,{timeout:12000});
 await genesisPage.waitForTimeout(250);
 if(await genesisPage.locator('#start').isVisible())await genesisPage.locator('#start').click();const final=await evidenceShot(genesisPage),finalBlack=await blackFraction(final);assert(finalBlack<.14,'Genesis must finish with the real gallery, black fraction '+finalBlack);
 assert.deepEqual(await state(genesisPage),seedPose);assert(Number(await genesisPage.locator('#stage').getAttribute('data-genesis-captures'))>=1);
 for(const [label,image] of [['SEED',seed],['RESOLVE',resolving],['FINAL',final]]){await sharp(image).toFile('v39-genesis-'+label.toLowerCase()+'.png');console.log('VISUAL_GENESIS_'+label+':'+(await sharp(image).resize(700).jpeg({quality:68}).toBuffer()).toString('base64'))}
 console.log('PASS Genesis black origin '+seedBlack.toFixed(3)+' to real scene '+finalBlack.toFixed(3)+', same camera and temporary pass released');
 await genesisPage.locator('#home').click();await genesisPage.locator('#simulation-sound-menu').click();assert.equal(await genesisPage.locator('#simulation-controls').getAttribute('data-audio'),'muted');await genesisPage.keyboard.press('Escape');console.log('PASS persistent sound control and mute');
 await genesisPage.reload();await genesisPage.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.genesisActive==='true');assert.notEqual(await genesisPage.locator('html').getAttribute('data-intro'),'done');await genesisPage.keyboard.press('Shift');assert.notEqual(await genesisPage.locator('html').getAttribute('data-intro'),'done');await genesisPage.locator('#genesis-skip').click();await genesisPage.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#stage').dataset.genesisActive==='false');
 console.log('PASS Genesis replays on reload, ignores incidental input and supports explicit skip');await genesisContext.close();
 await ready(page);const a=await state(page);await evidenceShot(page,{path:'v42-entrance.png'});const compass=page.locator('#simulation-compass'),bearingBefore=Number(await compass.getAttribute('data-bearing'));assert(await compass.isVisible());
 await rightDrag(page,115,-25);await page.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)>y+.20,a.yaw);
 const b=await state(page);assert(Math.hypot(b.x-a.x,b.z-a.z)<.01);assert(b.yaw>a.yaw);assert(Math.abs(Number(await compass.getAttribute('data-bearing'))-bearingBefore)>1);console.log('PASS right-drag changes camera and spatial compass without moving visitor');
 await ready(page);const keyStart=await state(page);await page.keyboard.down('KeyW');await page.waitForFunction(()=>['locked','relative'].includes(document.querySelector('#stage').dataset.mouseLook));await page.waitForFunction(z=>Number(document.querySelector('#stage').dataset.z)<z-.4,keyStart.z);await page.keyboard.up('KeyW');await page.waitForFunction(()=>document.querySelector('#stage').dataset.mouseLook==='off'&&!document.pointerLockElement);await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');const keyStop=await state(page);assert(keyStart.z-keyStop.z>.4);await page.waitForTimeout(250);assert(Math.hypot((await state(page)).x-keyStop.x,(await state(page)).z-keyStop.z)<.02);console.log('PASS WASD movement and release stop, automatic pointer capture and release');
 // A denied native lock is a supported browser condition, not a failed walk.
 // Exercise genuine mouse movement without a pressed mouse button.
 await ready(page);await page.evaluate(()=>{const canvas=document.querySelector('#stage canvas');Object.defineProperty(canvas,'requestPointerLock',{configurable:true,value:()=>Promise.reject(new DOMException('Fixture denies native pointer lock','NotAllowedError'))})});
 await page.mouse.move(490,370);const autoStart=await state(page);await page.keyboard.down('KeyW');await page.waitForFunction(()=>document.querySelector('#stage').dataset.mouseLook==='relative');
 await page.mouse.move(610,400,{steps:8});await page.waitForFunction(y=>Math.abs(Number(document.querySelector('#stage').dataset.yaw)-y)>.08,autoStart.yaw);
 await page.keyboard.down('KeyD');await page.keyboard.up('KeyW');assert.equal(await page.locator('#stage').getAttribute('data-mouse-look'),'relative');
 await page.keyboard.up('KeyD');await page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.mouseLook==='off'&&d.motion==='idle'&&Math.abs(Number(d.yawTarget)-Number(d.yaw))<.004});
 const released=await state(page);await page.mouse.move(450,370,{steps:5});await page.waitForTimeout(200);assert(Math.abs((await state(page)).yaw-released.yaw)<.012,'Released mouse must not rotate camera');
 await page.keyboard.down('KeyW');await page.waitForFunction(()=>document.querySelector('#stage').dataset.mouseLook==='relative');await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#stage').dataset.mouseLook==='off');await page.keyboard.up('KeyW');await page.locator('#pill-search').click();assert(await page.locator('#quick-search').isVisible());await page.keyboard.press('Escape');console.log('PASS relative fallback follows mouse while WASD held, releases after last key and Escape restores navigation');
 await ready(page);await page.keyboard.down('Shift');await page.keyboard.down('KeyW');await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>1.55);assert.equal(await page.locator('#stage').getAttribute('data-pace'),'2.5');await page.keyboard.up('KeyW');await page.keyboard.up('Shift');await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');console.log('PASS Shift accelerates manual walking');
 await ready(page);const beforeSearch=await state(page);await page.locator('#pill-search').click();await page.locator('#quick-search').fill('');await page.locator('#quick-search').pressSequentially('wasd');await page.waitForTimeout(200);assert.equal(await page.locator('#quick-search').inputValue(),'wasd');assert(Math.hypot((await state(page)).x-beforeSearch.x,(await state(page)).z-beforeSearch.z)<.005);await page.keyboard.press('Escape');console.log('PASS text input never moves visitor');
 await ready(page);await page.locator('#simulation-compass [data-destination="random"]').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='walking');await page.locator('#walk-stop').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');console.log('PASS compass target navigates through safe route');
 await ready(page);const targets=new Set(),order=['random','new','water','collection','search','center'];for(const expected of order){await page.waitForFunction(id=>document.querySelector('#simulation-compass').dataset.target===id,expected,{timeout:10000});targets.add(await page.locator('#simulation-compass').getAttribute('data-target'));assert(await page.locator('#simulation-compass [data-destination="'+expected+'"]').isVisible());await page.locator('#compass-next').click()}assert.equal(targets.size,6);await page.waitForFunction(()=>document.querySelector('#simulation-compass').dataset.target==='random');console.log('PASS all six compass destinations selectable even off-screen');
 await ready(page);
 async function floorClick(p,fast=false){const v=p.viewportSize();for(const y of [.60,.66,.72,.78])for(const x of [.24,.72,.38,.62]){await p.mouse.move(Math.round(v.width*x),Math.round(v.height*y));await p.waitForTimeout(75);const d=Number(await p.locator('#stage').getAttribute('data-hover-distance'));if(d>2.25&&await p.locator('#stage canvas').evaluate(e=>e.classList.contains('floor-hit'))){if(fast)await p.mouse.dblclick(Math.round(v.width*x),Math.round(v.height*y),{delay:90});else await p.mouse.click(Math.round(v.width*x),Math.round(v.height*y));return}}throw Error('No reachable floor target in actual view')}
 await floorClick(page);
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='walking');
 await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>.20);
 const walkStart=await state(page);await rightDrag(page,65,0);
 const walkLook=await state(page);assert(walkLook.motion!=='idle');assert(walkLook.yaw>walkStart.yaw);await page.locator('#walk-stop').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');const stopped=await state(page);await page.waitForTimeout(350);const stopped2=await state(page);assert(Math.hypot(stopped2.x-stopped.x,stopped2.z-stopped.z)<.001);console.log('PASS walk and look concurrently, stop and remain stationary');
 await ready(page);await floorClick(page,true);await page.waitForFunction(()=>document.querySelector('#stage').dataset.pace==='2.5');await page.locator('#walk-stop').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');console.log('PASS double click activates bounded fast walking');
 await ready(page);await page.locator('#home').click();await page.locator('#map-toggle').click();await page.locator('[data-room="1"]').click();await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>.15);await page.locator('#archive-open').click();await page.waitForFunction(()=>document.querySelector('#archive-dialog').open);await page.waitForFunction(()=>document.querySelectorAll('.archive-card').length>0);const freeze=await state(page);await page.waitForTimeout(250);await page.locator('.archive-card').first().click();await page.waitForFunction(()=>document.querySelector('#art-dialog').open);await evidenceShot(page,{path:'v3-art-detail.png'});await page.locator('[data-close="art-dialog"]').click();await page.locator('[data-close="archive-dialog"]').click();await page.waitForTimeout(300);const resumed=await state(page);assert(Math.hypot(resumed.x-freeze.x,resumed.z-freeze.z)<.005);assert.equal(resumed.motion,'idle');console.log('PASS opening archive/art freezes motion and closing returns to same position');
 await ready(page);await page.locator('#help').click();await page.locator('#look-mode').click();await page.locator('#guide-dismiss').click();const track=await state(page);await page.mouse.move(500,330);await page.mouse.down();await page.mouse.move(620,330,{steps:8});await page.mouse.up();await page.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)>y+.15,track.yaw);const tr=await state(page);assert.equal(tr.motion,'idle');assert(Math.hypot(tr.x-track.x,tr.z-track.z)<.005);console.log('PASS trackpad drag looks, no accidental click');
 const touch=await browser.newContext({viewport:{width:412,height:824},isMobile:true,hasTouch:true,deviceScaleFactor:1});const mobile=await touch.newPage();mobile.on('pageerror',e=>errors.push(e.message));await ready(mobile);await evidenceShot(mobile,{path:'v3-mobile.png'});
 const mobileGeometry=await mobile.evaluate(()=>{const box=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right}};return {compass:box('#simulation-compass'),brand:box('.brand'),help:box('#help'),width:innerWidth}});
 assert(mobileGeometry.compass.x>=-1&&mobileGeometry.compass.right<=mobileGeometry.width+1,'Compass exceeds mobile viewport');
 assert(mobileGeometry.compass.y>=mobileGeometry.brand.bottom-2||mobileGeometry.compass.x>=mobileGeometry.brand.right-2,'Compass overlaps wordmark');
 await mobile.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');await visualCapture(mobile,'MOBILE');console.log('PASS mobile HUD bounds and wordmark separation');
 const before=await state(mobile),cdp=await touch.newCDPSession(mobile);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:210,y:360,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:280,y:360,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mobile.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)<y-.15,before.yaw);assert.equal((await state(mobile)).motion,'idle');console.log('PASS real Chromium emulated touch drag looks and does not walk');
 const multi=await state(mobile);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:480,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:480,id:1},{x:270,y:480,id:2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mobile.waitForTimeout(400);assert.equal((await state(mobile)).motion,'idle');assert(Math.hypot((await state(mobile)).x-multi.x,(await state(mobile)).z-multi.z)<.005);console.log('PASS multi-touch suppresses navigation');
 await ready(page);const home=page.locator('#home'),nav=page.locator('#gallery-pill');
 await page.waitForFunction(()=>document.documentElement.dataset.intro==='done');
 const closed=await nav.boundingBox();assert(Math.abs(closed.width-224)<2);assert(Math.abs(closed.height-60)<2);
 await page.locator('#pill-search').click();await page.locator('#quick-search').fill('2017');await page.waitForFunction(()=>document.querySelectorAll('.gn-result').length>0);
 assert.equal(await page.locator('#pill-search').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#home').getAttribute('aria-pressed'),'false');
 await home.click();await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.mode==='menu');await page.locator('#pill-search').click();await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.mode==='closed');assert(await page.locator('.gn-body').evaluate(e=>e.inert));
 console.log('PASS compact shared shell, inline search, active-only label, interrupted transitions and Escape');
 await home.click();await page.locator('[data-island="philosophy"]').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='walking');try{await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.mode==='module',null,{timeout:45000})}catch(e){console.log('Arrival diagnostics '+JSON.stringify(await page.locator('#stage').evaluate(e=>({...e.dataset}))));throw e}assert.equal(await page.locator('#module-content h2').textContent(),'Antideterminismus');assert.equal(await page.locator('#info-dialog').evaluate(e=>e.open),false);await page.locator('#module-back').click();console.log('PASS menu walks to a real philosophy wall and opens inline text');
 await ready(mobile);await mobile.locator('#home').tap();await mobile.locator('#pill-help').tap();await mobile.waitForFunction(()=>!document.querySelector('#guide').hidden);await mobile.locator('#guide-dismiss').tap();console.log('PASS compact pill touch and help');
 // A genuinely cold browser: hold every high-resolution request while allowing
 // the single base atlas. The painted room must already be available.
 const slowContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1});const slow=await slowContext.newPage();
 slow.on('pageerror',e=>errors.push(e.message));slow.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 let releaseDetails,held=0,atlasRequests=0;const gate=new Promise(r=>releaseDetails=r);
 await slow.route('**/*',async route=>{const path=new URL(route.request().url()).pathname;
 if(path.startsWith('/textures/base-'))atlasRequests++;
 else if(path.startsWith('/textures/')||path.startsWith('/assets/bilder/')){held++;await gate}
 try{await route.continue()}catch{}});
 await ready(slow);await slow.waitForFunction(()=>Number(document.querySelector('#stage').dataset.baseCount)===24);
 // Finish only the one-time intro; no camera/position change.
 await slow.keyboard.press('Shift');await slow.waitForFunction(()=>document.documentElement.dataset.intro==='done');
 const diagnostics=async()=>slow.locator('#stage').evaluate(e=>({...e.dataset}));
 let diag=await diagnostics();assert.equal(atlasRequests,1);assert.equal(diag.roomGroups,'3');assert.equal(diag.blankVisible,'0');assert.equal(diag.detailUpgrades,'0');
 const baseShot=await slow.screenshot({path:'v3-base-only.png'});
 const samples=JSON.parse(diag.artSamples);assert(samples.length>0,'No face-on visible artwork to sample');
 let textured=false;const pixelStats=[];
 for(const item of samples){const r=item.rect,left=Math.floor(r.left+r.width*.23),top=Math.floor(r.top+r.height*.23),width=Math.max(2,Math.floor(r.width*.54)),height=Math.max(2,Math.floor(r.height*.54));
 const st=await sharp(baseShot).extract({left,top,width,height}).stats();const variance=Math.max(...st.channels.slice(0,3).map(c=>c.stdev));pixelStats.push(variance);if(variance>3.5)textured=true}
 assert(textured,'Base-only screenshot is unexpectedly flat: '+pixelStats.join(','));
 assert(held>0,'No delayed detail requests were exercised');
 // Fast look across multiple walls while all full-detail requests are blocked.
 for(let i=0;i<5;i++){await slow.mouse.move(130,300);await slow.mouse.down({button:'right'});await slow.mouse.move(610,300,{steps:5});await slow.mouse.up({button:'right'});await slow.waitForTimeout(140);diag=await diagnostics();assert.equal(diag.baseCount,'24');assert.equal(diag.maxBlank,'0');assert.equal(diag.roomGroups,'3');assert(Number(diag.artPeak)<=Number(diag.artBudget))}
 await slow.screenshot({path:'v3-base-turn.png'});console.log('PASS cold atlas + five rapid turns with '+held+' held detail requests; screenshot artwork variance '+pixelStats.map(v=>v.toFixed(1)).join(', '));
 // Release the real requests. Refinements may fade in, but base readiness is invariant.
 releaseDetails();await slow.waitForFunction(()=>Number(document.querySelector('#stage').dataset.detailUpgrades)>0,null,{timeout:20000});await slow.waitForTimeout(350);
 diag=await diagnostics();assert.equal(diag.maxBlank,'0');assert(Number(diag.artPeak)<=Number(diag.artBudget));assert(Number(diag.predictedRequests)>0,'No predictive detail request before visibility');
 console.log('PASS predictive detail requests '+diag.predictedRequests+', upgrades '+diag.detailUpgrades+', estimated peak art bytes '+diag.artPeak+' / '+diag.artBudget);
 await slowContext.close();
 // Live walls: an entirely separate reduced-motion browser context keeps the
 // long walking test independent and verifies the real content lifecycle.
 const wallContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'reduce'});const wall=await wallContext.newPage();wall.on('pageerror',e=>errors.push(e.message));wall.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 const wallMeta=await (await wall.request.get(origin+'/exhibitions.json')).json();assert.equal(wallMeta.latest.paths.length,3);assert.equal(wallMeta.latest.basis,'year');assert(wallMeta.random.eligible>500);
 let releaseWall,blocked=0;const wallGate=new Promise(r=>releaseWall=r);
 await wall.route('**/assets/bilder/**',async r=>{blocked++;await wallGate;try{await r.continue()}catch{}});
 await wall.goto(origin+'/?stats=1&walltest=1');await wall.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.randomCurrent,null,{timeout:30000});
 const wallState=()=>wall.locator('#stage').evaluate(e=>({...e.dataset}));const initial=await wallState();assert.equal(initial.baseCount,'24');assert.equal(initial.newImagesCount,'3');
 await wall.waitForFunction(()=>document.documentElement.dataset.intro==='done');if(await wall.locator('#start').isVisible())await wall.locator('#start').click();await wall.waitForFunction(()=>document.querySelector('#stage').dataset.randomPhase==='loading');await wall.waitForTimeout(2300);
 const waiting=await wallState();assert.equal(waiting.randomCurrent,initial.randomCurrent);assert.equal(waiting.randomSwaps,'0');assert(blocked>0);assert.equal(waiting.maxBlank,'0');console.log('PASS Random Wall keeps original image while candidate requests are blocked');
 releaseWall();await wall.waitForFunction(()=>Number(document.querySelector('#stage').dataset.randomSwaps)>=1,null,{timeout:20000});const rotated=await wallState();assert.notEqual(rotated.randomCurrent,initial.randomCurrent);assert.equal(rotated.maxBlank,'0');assert(Number(rotated.artPeak)<=Number(rotated.artBudget));
 await wall.locator('#archive-open').click();await wall.waitForFunction(()=>document.querySelector('#archive-dialog').open);await wall.waitForFunction(()=>document.querySelectorAll('.archive-card').length>0);const frozen=await wallState();await wall.waitForTimeout(2100);assert.equal((await wallState()).randomCurrent,frozen.randomCurrent);await wall.locator('[data-close="archive-dialog"]').click();await wall.waitForTimeout(200);
 await evidenceShot(wall,{path:'v37-random-wall.png'});console.log('PASS Random Wall swaps a fully prepared real artwork, preserves base continuity and pauses during archive');
 await wallContext.close();
 // Seat, private Search Wall and collection rotation all exercise actual DOM/WebGL.
 const livingContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'reduce'});
 const living=await livingContext.newPage();living.on('pageerror',e=>errors.push(e.message));living.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 await living.goto(origin+'/?stats=1');await living.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.motion==='idle');
 await living.waitForFunction(()=>document.documentElement.dataset.intro==='done');if(await living.locator('#start').isVisible())await living.locator('#start').click();await living.locator('#home').click();await living.locator('[data-seat="central"]').click();await living.waitForFunction(()=>document.querySelector('#stage').dataset.seated==='central'&&Number(document.querySelector('#stage').dataset.eyeHeight)<1.2);
 await living.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');
 async function seatedOptics(p){
  const v=await p.locator('#stage').evaluate(e=>{const d=e.dataset;return{base:+d.standingFov,fov:+d.cameraFov,target:+d.seatTargetFov,blend:+d.seatBlend,w:+d.seatWorkWidth,h:+d.seatWorkHeight,viewX:+d.viewX,viewZ:+d.viewZ,eye:+d.eyeHeight,x:+d.x,z:+d.z}});
  const b=ATRIUM.benches.find(b=>b.id==='central'),anchor=benchApproach(b),viewport=p.viewportSize();
  assert(v.w>0&&v.h>0,'Seated optics must use actual artwork dimensions');
  const expected=seatedComposition(b,v.base,viewport.width/viewport.height,{w:v.w,h:v.h},{maxFov:96,frame:{x:.90,top:.64,bottom:.57}});
  assert(Math.abs(v.target-expected.fov)<.002);
  assert(Math.hypot(v.x-anchor.x,v.z-anchor.z)<.002&&Math.hypot(v.viewX-b.x,v.viewZ-b.z)<.002&&Math.abs(v.eye-1.12)<.002);
  return v
 }
 const desktopSeat=await seatedOptics(living);assert.equal(desktopSeat.blend,1);assert(desktopSeat.fov>=desktopSeat.base&&desktopSeat.fov<=96.0001);assert(Math.abs(desktopSeat.fov-desktopSeat.target)<.001);await visualCapture(living,'SEATED');
 // Resize an already seated viewpoint: neither physical position nor gaze
 // may snap when the temporary lens is recalculated.
 const seatPose=await state(living);
 await living.setViewportSize({width:412,height:824});await living.waitForFunction(()=>Number(document.querySelector('#stage').dataset.standingFov)>70);
 const resized=await state(living);assert(Math.hypot(resized.x-seatPose.x,resized.z-seatPose.z)<.002);assert(Math.abs(resized.yaw-seatPose.yaw)<.002&&Math.abs(resized.pitch-seatPose.pitch)<.002);
 await living.locator('#stand-up').click();await living.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return !d.seated&&+d.seatBlend===0&&+d.eyeHeight>1.6&&Math.abs(+d.cameraFov-+d.standingFov)<.001});
 await living.locator('#home').click();await living.locator('[data-seat="central"]').click();await living.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.seated==='central'&&+d.seatBlend===1&&Math.abs(+d.cameraFov-+d.seatTargetFov)<.001});
 const portraitSeat=await seatedOptics(living);assert(portraitSeat.fov>=portraitSeat.base&&portraitSeat.fov<=96.0001);assert(Math.abs(portraitSeat.fov-portraitSeat.target)<.001);
 await visualCapture(living,'SEATED_PORTRAIT');await living.locator('#stand-up').click();await living.setViewportSize({width:1100,height:760});
 await living.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return !d.seated&&+d.seatBlend===0&&+d.eyeHeight>1.6&&Math.abs(+d.cameraFov-+d.standingFov)<.001});
 console.log('PASS physical seat, bounded seated lens, portrait composition, resize retains gaze, standing lens restored');
 await living.locator('#pill-search').click();await living.locator('#quick-search').fill('2017');await living.waitForFunction(()=>document.querySelectorAll('.gn-result').length>0);await living.locator('.gn-result').first().click();await living.waitForFunction(()=>!!document.querySelector('#stage').dataset.searchCurrent&&Number(document.querySelector('#stage').dataset.z)<-14,{},{timeout:30000});
 const chosen=await living.locator('#stage').getAttribute('data-search-current');assert(chosen);assert(await living.locator('#focus').isHidden());
 await living.waitForFunction(()=>{const d=document.querySelector('#stage').dataset,c=document.querySelector('#simulation-compass').dataset;if(!d.searchGoal)return false;const q=JSON.parse(d.searchGoal);return d.motion==='idle'&&c.target==='search'&&Math.hypot(+d.x-q.x,+d.z-q.z)<.04&&c.distance!==''&&Number(c.distance)<.45});
 await visualCapture(living,'SEARCH_WALL');console.log('PASS personal Search Wall and compass share actual artwork viewpoint; no artwork popup');
 await living.goto(origin+'/?stats=1&collectiontest=1');await living.waitForFunction(()=>document.documentElement.dataset.intro==='done');if(await living.locator('#start').isVisible())await living.locator('#start').click();await living.waitForFunction(()=>Number(document.querySelector('#stage').dataset.collectionSwaps)>=2,null,{timeout:45000});const live=await living.locator('#stage').evaluate(e=>({...e.dataset}));assert.equal(live.maxBlank,'0');assert(Number(live.artPeak)<=Number(live.artBudget));console.log('PASS regular collection cycles sequentially without blank textures');
 await livingContext.close();
 // PERF-P01: diagnostic only. rAF callback intervals are not GPU frame times:
 // this renderer may intentionally skip idle draws. No speed threshold is used.
 const perfContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'no-preference'});
 const perf=await perfContext.newPage();
 perf.on('pageerror',e=>errors.push(e.message));perf.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 try{
  await perf.bringToFront();await ready(perf);await perf.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');
  await perf.waitForTimeout(350);
  const environment=await perf.evaluate(()=>{
   const canvas=document.querySelector('#stage canvas'),gl=canvas.getContext('webgl2'),debug=gl?.getExtension('WEBGL_debug_renderer_info');
   return{viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},graphics:document.querySelector('#stage').dataset.graphics,renderer:gl?(debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):null,vendor:gl?(debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)):null,rendererIdentity:debug?'unmasked':gl?'masked':'unavailable',reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches}
  });
  const summarize=values=>{
   const sorted=[...values].sort((a,b)=>a-b),n=sorted.length;if(!n)return{medianMs:null,p95Ms:null,maxMs:null};
   const round=x=>Number(x.toFixed(3)),mid=Math.floor(n/2);
   return{medianMs:round(n%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2),p95Ms:round(sorted[Math.ceil(.95*n)-1]),maxMs:round(sorted[n-1])}
  };
  assert.deepEqual(summarize([40,10,30,20]),{medianMs:25,p95Ms:40,maxMs:40});
  assert.deepEqual(summarize([]),{medianMs:null,p95Ms:null,maxMs:null});
  const measure=async(label)=>{
   const sample=await perf.evaluate(windowMs=>new Promise(resolve=>{
    const stage=document.querySelector('#stage'),canvas=stage.querySelector('canvas');
    const snapshot=()=>{const d=stage.dataset;return{pose:{x:+d.x,z:+d.z,yaw:+d.yaw,pitch:+d.pitch,fov:+d.cameraFov},motion:d.motion,canvas:{width:canvas.width,height:canvas.height},visibility:document.visibilityState}};
    const before=snapshot(),start=performance.now(),deadline=start+windowMs,intervals=[];
    let last=null,raf=0,timer=0,done=false;
    function finish(){if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(timer);resolve({windowMs,elapsedMs:performance.now()-start,before,after:snapshot(),intervals})}
    function frame(t){if(t>=start&&t<=deadline){if(last!==null&&t>last)intervals.push(t-last);last=t}if(t>=deadline||performance.now()>=deadline)finish();else raf=requestAnimationFrame(frame)}
    timer=setTimeout(finish,windowMs);raf=requestAnimationFrame(frame)
   }),2000);
   const {before,after,intervals}=sample;
   const distance=Math.hypot(after.pose.x-before.pose.x,after.pose.z-before.pose.z);
   const visible=before.visibility==='visible'&&after.visibility==='visible';
   const motionObserved=label==='moving'?distance>0:distance===0&&before.motion==='idle'&&after.motion==='idle';
   console.log('PERF_V44:'+JSON.stringify({scenario:label,metric:'browser-rAF-callback-interval-not-rendered-FPS',softwareRenderingRequested:'ANGLE/SwiftShader',browser:browser.version(),environment,windowMs:sample.windowMs,elapsedMs:Number(sample.elapsedMs.toFixed(3)),sampleCount:intervals.length,...summarize(intervals),valid:visible&&motionObserved&&intervals.length>0,visible,motionObserved,distance,before,after}));
  };
  await measure('entrance-idle');
  await perf.keyboard.down('KeyW');
  try{await measure('moving')}finally{await perf.keyboard.up('KeyW')}
 }finally{await perfContext.close()}
 assert.deepEqual(errors,[]);console.log('PASS no uncaught browser or WebGL shader errors');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
