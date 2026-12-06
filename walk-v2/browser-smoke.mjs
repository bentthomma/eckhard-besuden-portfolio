// Run after build: node walk-v2/browser-smoke.mjs
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain'};
const server=createServer(async(req,res)=>{try{const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=resolve(root,'.'+(raw==='/'?'/index.html':raw));if(!p.startsWith(root+sep))throw Error('Invalid path');const s=await stat(p);if(!s.isFile())throw Error('Not a file');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;const errors=[],origin='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const desktop=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1});const page=await desktop.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 const state=async p=>p.locator('#stage').evaluate(el=>({x:Number(el.dataset.x),z:Number(el.dataset.z),yaw:Number(el.dataset.yaw),pitch:Number(el.dataset.pitch),speed:Number(el.dataset.speed),motion:el.dataset.motion}));
 async function ready(p){await p.goto(origin+'/?stats=1');await p.waitForFunction(()=>document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.x!==undefined&&document.querySelector('#loading').hidden,{timeout:20000});if(await p.locator('#start').isVisible())await p.locator('#start').click();await p.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle')}
 async function rightDrag(p,dx,dy){await p.mouse.move(550,310);await p.mouse.down({button:'right'});await p.mouse.move(550+dx,310+dy,{steps:8});await p.mouse.up({button:'right'});}
 await ready(page);await page.waitForFunction(()=>document.querySelector('#map-toggle').dataset.ready==='true');const a=await state(page);await page.screenshot({path:'v3-entrance.png'});
 await rightDrag(page,115,-25);await page.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)>y+.20,a.yaw);
 const b=await state(page);assert(Math.hypot(b.x-a.x,b.z-a.z)<.01);assert(b.yaw>a.yaw);console.log('PASS right-drag changes camera without moving visitor');
 await ready(page);
 await page.mouse.click(550,560);
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='walking');
 await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>.20);
 const walkStart=await state(page);await rightDrag(page,65,0);
 const walkLook=await state(page);assert(walkLook.motion!=='idle');assert(walkLook.yaw>walkStart.yaw);await page.locator('#walk-stop').click();await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle');const stopped=await state(page);await page.waitForTimeout(350);const stopped2=await state(page);assert(Math.hypot(stopped2.x-stopped.x,stopped2.z-stopped.z)<.001);console.log('PASS walk and look concurrently, stop and remain stationary');
 await ready(page);await page.locator('#map-toggle').click();await page.locator('[data-room="1"]').click();await page.waitForFunction(()=>Number(document.querySelector('#stage').dataset.speed)>.15);await page.locator('#archive-open').click();await page.waitForFunction(()=>document.querySelector('#archive-dialog').open);await page.waitForFunction(()=>document.querySelectorAll('.archive-card').length>0);const freeze=await state(page);await page.waitForTimeout(250);await page.locator('.archive-card').first().click();await page.waitForFunction(()=>document.querySelector('#art-dialog').open);await page.screenshot({path:'v3-art-detail.png'});await page.locator('[data-close="art-dialog"]').click();await page.locator('[data-close="archive-dialog"]').click();await page.waitForTimeout(300);const resumed=await state(page);assert(Math.hypot(resumed.x-freeze.x,resumed.z-freeze.z)<.005);assert.equal(resumed.motion,'idle');console.log('PASS opening archive/art freezes motion and closing returns to same position');
 await ready(page);await page.locator('#help').click();await page.locator('#look-mode').click();await page.locator('#guide-dismiss').click();const track=await state(page);await page.mouse.move(500,330);await page.mouse.down();await page.mouse.move(620,330,{steps:8});await page.mouse.up();await page.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)>y+.15,track.yaw);const tr=await state(page);assert.equal(tr.motion,'idle');assert(Math.hypot(tr.x-track.x,tr.z-track.z)<.005);console.log('PASS trackpad drag looks, no accidental click');
 const touch=await browser.newContext({viewport:{width:412,height:824},isMobile:true,hasTouch:true,deviceScaleFactor:1});const mobile=await touch.newPage();mobile.on('pageerror',e=>errors.push(e.message));await ready(mobile);await mobile.screenshot({path:'v3-mobile.png'});
 const before=await state(mobile),cdp=await touch.newCDPSession(mobile);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:210,y:360,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:280,y:360,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mobile.waitForFunction(y=>Number(document.querySelector('#stage').dataset.yaw)<y-.15,before.yaw);assert.equal((await state(mobile)).motion,'idle');console.log('PASS real Chromium emulated touch drag looks and does not walk');
 const multi=await state(mobile);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:480,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:480,id:1},{x:270,y:480,id:2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await mobile.waitForTimeout(400);assert.equal((await state(mobile)).motion,'idle');assert(Math.hypot((await state(mobile)).x-multi.x,(await state(mobile)).z-multi.z)<.005);console.log('PASS multi-touch suppresses navigation');
 await ready(page);
 const home=page.locator('#home');
 await home.click();await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.open==='true');
 await page.waitForFunction(()=>document.querySelector('#pill-help').dataset.ready==='true');
 assert.equal(await home.getAttribute('aria-expanded'),'true');
 assert.equal(await page.locator('#pill-modules').evaluate(el=>el.inert),false);
 await page.screenshot({path:'v3-pill-open.png'});
 await page.locator('#info-open').click();await page.waitForFunction(()=>document.querySelector('#info-dialog').open);
 await page.locator('[data-close="info-dialog"]').click();
 await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.open==='false');
 await home.click();await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.open==='true');
 await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('#gallery-pill').dataset.open==='false');
 assert.equal(await page.locator('#pill-modules').evaluate(el=>el.inert),true);
 console.log('PASS original V9 pill disclosure, satellite action, modal return and Escape');
 await ready(mobile);await mobile.locator('#home').tap();await mobile.waitForFunction(()=>document.querySelector('#pill-help').dataset.ready==='true');
 await mobile.locator('#pill-help').tap();await mobile.waitForFunction(()=>!document.querySelector('#guide').hidden);
 await mobile.locator('#guide-dismiss').tap();console.log('PASS V9 pill touch opens help with one deliberate tap');
 assert.deepEqual(errors,[]);console.log('PASS no uncaught browser errors');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
