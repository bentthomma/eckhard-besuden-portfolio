// Run after build: node walk-v2/browser-smoke.mjs
import {chromium} from 'playwright';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain'};
const server=createServer(async(req,res)=>{try{const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=resolve(root,'.'+(raw==='/'?'/index.html':raw));if(!p.startsWith(root+sep))throw Error('Invalid path');const s=await stat(p);if(!s.isFile())throw Error('Not a file');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;const errors=[],origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const desktop=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1});const page=await desktop.newPage();
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 const state=async p=>p.locator('#stage').evaluate(el=>({x:Number(el.dataset.x),z:Number(el.dataset.z),yaw:Number(el.dataset.yaw),pitch:Number(el.dataset.pitch),speed:Number(el.dataset.speed),motion:el.dataset.motion}));
 async function ready(p){await p.goto(origin+'/?stats=1');await p.waitForFunction(()=>document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.x!==undefined&&document.querySelector('#loading').hidden,{timeout:20000});await p.keyboard.press('Shift');await p.waitForFunction(()=>document.documentElement.dataset.intro==='done');if(await p.locator('#start').isVisible())await p.locator('#start').click();await p.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle')}
 async function rightDrag(p,dx,dy){await p.mouse.move(550,310);await p.mouse.down({button:'right'});await p.mouse.move(550+dx,310+dy,{steps:8});await p.mouse.up({button:'right'});}
 // Same-camera comparison. Log small actual browser captures for visual review.
 const visual=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'reduce'});const capture=await visual.newPage();capture.on('pageerror',e=>errors.push(e.message));capture.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 async function sceneShot(legacy){await capture.goto(origin+'/?stats=1'+(legacy?'&graphics=legacy':''));await capture.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.graphics,null,{timeout:30000});await capture.waitForTimeout(700);const before=await state(capture);const actual=await capture.locator('#stage').evaluate(e=>({graphics:e.dataset.graphics,patches:Number(e.dataset.lightPatches),baseCount:Number(e.dataset.baseCount)}));assert.equal(actual.graphics,legacy?'legacy':'baked');assert.equal(actual.baseCount,24);if(!legacy)assert(actual.patches>300);await capture.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');const image=await capture.screenshot();const jpeg=await sharp(image).resize(700).jpeg({quality:72}).toBuffer();return{image,jpeg,pose:before,actual}}
 const previous=await sceneShot(true),modern=await sceneShot(false);assert.deepEqual(previous.pose,modern.pose);assert(!previous.jpeg.equals(modern.jpeg));
 await sharp(previous.image).toFile('v36-before.png');await sharp(modern.image).toFile('v36-after.png');
 console.log('VISUAL_LEGACY:'+previous.jpeg.toString('base64'));console.log('VISUAL_BAKED:'+modern.jpeg.toString('base64'));
 console.log('PASS identical viewpoint graphics comparison; '+modern.actual.patches+' diffuse-light patches');
 for(const [key,room] of [['new',0],['random',0]]){await capture.locator('#home').click();await capture.locator('[data-wall="'+key+'"]').click();await capture.waitForFunction(r=>document.querySelector('#stage').dataset.motion==='idle'&&document.querySelector('#room-name').textContent.startsWith('0'+(r+1)),room);await capture.waitForTimeout(350);const shot=await capture.screenshot();await sharp(shot).toFile('v310-'+key+'.png');console.log('VISUAL_ARCHITECTURE_'+key.toUpperCase()+':'+(await sharp(shot).resize(700).jpeg({quality:72}).toBuffer()).toString('base64'))}
 await capture.locator('#home').click();await capture.locator('[data-wall="water"]').click();await capture.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle'&&Math.abs(Number(document.querySelector('#stage').dataset.x)-1.95)<.05);await capture.waitForTimeout(300);
 const waterShot=await capture.screenshot();await sharp(waterShot).toFile('v41-waterfall.png');console.log('VISUAL_ARCHITECTURE_WATER:'+(await sharp(waterShot).resize(700).jpeg({quality:72}).toBuffer()).toString('base64'));console.log('PASS waterfall viewpoint reachable');
 await visual.close();
 // Genesis must be an actual sampled 3D scene, not a separate generated asset.
 const genesisContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1});
 const genesisPage=await genesisContext.newPage();genesisPage.on('pageerror',e=>errors.push(e.message));genesisPage.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 const blackFraction=async image=>{const {data,info}=await sharp(image).resize(160,110).removeAlpha().raw().toBuffer({resolveWithObject:true});let n=0;for(let i=0;i<data.length;i+=info.channels)if(Math.max(data[i],data[i+1],data[i+2])<12)n++;return n/(data.length/info.channels)};
 await genesisPage.goto(origin+'/?stats=1');
 await genesisPage.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.genesisActive==='true',{},{timeout:30000});
 await genesisPage.locator('#render-stats').evaluate(e=>e.style.visibility='hidden');
 const gates=await genesisPage.evaluate(()=>['#gallery-pill','.top','#hint'].map(s=>getComputedStyle(document.querySelector(s)).visibility));assert.deepEqual(gates,['hidden','hidden','hidden']);
 const seedPose=await state(genesisPage),seed=await genesisPage.screenshot(),seedBlack=await blackFraction(seed);assert(seedBlack>.66,'Genesis seed should be almost entirely black, got '+seedBlack);
 await genesisPage.waitForFunction(()=>document.documentElement.dataset.intro==='resolve'||document.documentElement.dataset.intro==='interface'||document.documentElement.dataset.intro==='done',null,{timeout:12000});
 const resolving=await genesisPage.screenshot();
 await genesisPage.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#stage').dataset.genesisActive==='false',null,{timeout:12000});
 await genesisPage.waitForTimeout(250);
 if(await genesisPage.locator('#start').isVisible())await genesisPage.locator('#start').click();const final=await genesisPage.screenshot(),finalBlack=await blackFraction(final);assert(finalBlack<.14,'Genesis must finish with the real gallery, black fraction '+finalBlack);
 assert.deepEqual(await state(genesisPage),seedPose);assert(Number(await genesisPage.locator('#stage').getAttribute('data-genesis-captures'))>=1);
 for(const [label,image] of [['SEED',seed],['RESOLVE',resolving],['FINAL',final]]){await sharp(image).toFile('v39-genesis-'+label.toLowerCase()+'.png');console.log('VISUAL_GENESIS_'+label+':'+(await sharp(image).resize(700).jpeg({quality:68}).toBuffer()).toString('base64'))}
 console.log('PASS Genesis black origin '+seedBlack.toFixed(3)+' to real scene '+finalBlack.toFixed(3)+', same camera and temporary pass released');
 await genesisPage.reload();await genesisPage.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.genesisActive==='true');assert.notEqual(await genesisPage.locator('html').getAttribute('data-intro'),'done');await genesisPage.keyboard.press('Shift');await genesisPage.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#stage').dataset.genesisActive==='false');
 console.log('PASS Genesis replays on same-session reload, gates all chrome and supports immediate interruption');await genesisContext.close();
 await ready(page);const a=await state(page);await page.screenshot({path:'v3-entrance.png'});
 await rightDrag(page,115,-25);await page.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)>y+.20,a.yaw);
 const b=await state(page);assert(Math.hypot(b.x-a.x,b.z-a.z)<.01);assert(b.yaw>a.yaw);console.log('PASS right-drag changes camera without moving visitor');
 await ready(page);
 async function floorClick(p,fast=false){const v=p.viewportSize();for(const y of [.60,.66,.72,.78])for(const x of [.24,.72,.38,.62]){await p.mouse.move(Math.round(v.width*x),Math.round(v.height*y));await p.waitForTimeout(75);const d=Number(await p.locator('#stage').getAttribute('data-hover-distance'));if(d>2.25&&await p.locator('#stage canvas').evaluate(e=>e.classList.contains('floor-hit'))){if(fast)await p.mouse.dblclick(Math.round(v.width*x),Math.round(v.height*y),{delay:90});else await p.mouse.click(Math.round(v.width*x),Math.round(v.height*y));return}}throw Error('No reachable floor target in actual view')}
 await floorClick(page);
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='walking');
 await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>.20);
 const walkStart=await state(page);await rightDrag(page,65,0);
 const walkLook=await state(page);assert(walkLook.motion!=='idle');assert(walkLook.yaw>walkStart.yaw);await page.locator('#walk-stop').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');const stopped=await state(page);await page.waitForTimeout(350);const stopped2=await state(page);assert(Math.hypot(stopped2.x-stopped.x,stopped2.z-stopped.z)<.001);console.log('PASS walk and look concurrently, stop and remain stationary');
 await ready(page);await floorClick(page,true);await page.waitForFunction(()=>document.querySelector('#stage').dataset.pace==='2.5');await page.locator('#walk-stop').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');console.log('PASS double click activates bounded fast walking');
 await ready(page);await page.locator('#home').click();await page.locator('#map-toggle').click();await page.locator('[data-room="1"]').click();await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>.15);await page.locator('#archive-open').click();await page.waitForFunction(()=>document.querySelector('#archive-dialog').open);await page.waitForFunction(()=>document.querySelectorAll('.archive-card').length>0);const freeze=await state(page);await page.waitForTimeout(250);await page.locator('.archive-card').first().click();await page.waitForFunction(()=>document.querySelector('#art-dialog').open);await page.screenshot({path:'v3-art-detail.png'});await page.locator('[data-close="art-dialog"]').click();await page.locator('[data-close="archive-dialog"]').click();await page.waitForTimeout(300);const resumed=await state(page);assert(Math.hypot(resumed.x-freeze.x,resumed.z-freeze.z)<.005);assert.equal(resumed.motion,'idle');console.log('PASS opening archive/art freezes motion and closing returns to same position');
 await ready(page);await page.locator('#help').click();await page.locator('#look-mode').click();await page.locator('#guide-dismiss').click();const track=await state(page);await page.mouse.move(500,330);await page.mouse.down();await page.mouse.move(620,330,{steps:8});await page.mouse.up();await page.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)>y+.15,track.yaw);const tr=await state(page);assert.equal(tr.motion,'idle');assert(Math.hypot(tr.x-track.x,tr.z-track.z)<.005);console.log('PASS trackpad drag looks, no accidental click');
 const touch=await browser.newContext({viewport:{width:412,height:824},isMobile:true,hasTouch:true,deviceScaleFactor:1});const mobile=await touch.newPage();mobile.on('pageerror',e=>errors.push(e.message));await ready(mobile);await mobile.screenshot({path:'v3-mobile.png'});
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
 await wall.waitForFunction(()=>document.querySelector('#stage').dataset.randomPhase==='loading');await wall.waitForTimeout(2300);
 const waiting=await wallState();assert.equal(waiting.randomCurrent,initial.randomCurrent);assert.equal(waiting.randomSwaps,'0');assert(blocked>0);assert.equal(waiting.maxBlank,'0');console.log('PASS Random Wall keeps original image while candidate requests are blocked');
 releaseWall();await wall.waitForFunction(()=>Number(document.querySelector('#stage').dataset.randomSwaps)>=1,null,{timeout:20000});const rotated=await wallState();assert.notEqual(rotated.randomCurrent,initial.randomCurrent);assert.equal(rotated.maxBlank,'0');assert(Number(rotated.artPeak)<=Number(rotated.artBudget));
 await wall.locator('#archive-open').click();await wall.waitForFunction(()=>document.querySelector('#archive-dialog').open);await wall.waitForFunction(()=>document.querySelectorAll('.archive-card').length>0);const frozen=await wallState();await wall.waitForTimeout(2100);assert.equal((await wallState()).randomCurrent,frozen.randomCurrent);await wall.locator('[data-close="archive-dialog"]').click();await wall.waitForTimeout(200);
 await wall.screenshot({path:'v37-random-wall.png'});console.log('PASS Random Wall swaps a fully prepared real artwork, preserves base continuity and pauses during archive');
 await wallContext.close();
 // Seat, private Search Wall and collection rotation all exercise actual DOM/WebGL.
 const livingContext=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'reduce'});
 const living=await livingContext.newPage();living.on('pageerror',e=>errors.push(e.message));living.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 await living.goto(origin+'/?stats=1');await living.waitForFunction(()=>document.querySelector('#loading').hidden&&document.querySelector('#stage').dataset.motion==='idle');
 await living.locator('#home').click();await living.locator('[data-seat="central"]').click();await living.waitForFunction(()=>document.querySelector('#stage').dataset.seated==='central'&&Number(document.querySelector('#stage').dataset.eyeHeight)<1.2);
 await living.screenshot({path:'v4-seat.png'});await living.locator('#stand-up').click();await living.waitForFunction(()=>!document.querySelector('#stage').dataset.seated&&Number(document.querySelector('#stage').dataset.eyeHeight)>1.6);
 await living.locator('#pill-search').click();await living.locator('#quick-search').fill('2017');await living.waitForFunction(()=>document.querySelectorAll('.gn-result').length>0);await living.locator('.gn-result').first().click();await living.waitForFunction(()=>!!document.querySelector('#stage').dataset.searchCurrent&&Number(document.querySelector('#stage').dataset.z)<-14,{},{timeout:30000});
 const chosen=await living.locator('#stage').getAttribute('data-search-current');assert(chosen);assert(await living.locator('#focus').isHidden());await living.screenshot({path:'v4-search-wall.png'});console.log('PASS real seat position and standing, personal Search Wall and no artwork popup');
 await living.goto(origin+'/?stats=1&collectiontest=1');await living.waitForFunction(()=>Number(document.querySelector('#stage').dataset.collectionSwaps)>=2,null,{timeout:45000});const live=await living.locator('#stage').evaluate(e=>({...e.dataset}));assert.equal(live.maxBlank,'0');assert(Number(live.artPeak)<=Number(live.artBudget));console.log('PASS regular collection cycles sequentially without blank textures');
 await livingContext.close();
 assert.deepEqual(errors,[]);console.log('PASS no uncaught browser or WebGL shader errors');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
