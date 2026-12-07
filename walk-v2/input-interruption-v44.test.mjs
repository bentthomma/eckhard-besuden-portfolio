import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, symlink, rm, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';

// INPUT-P02: actual Chromium keyboard input, pointer look, and rendered movement.
// Inject a controlled window blur, not a claimed physical OS focus transition.
// No runtime hooks are replaced; use only existing ?stats=1 diagnostics.
const required=process.env.GITHUB_ACTIONS==='true'||process.env.BESUDEN_INPUT_WEBGL==='1';
const repo=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.otf':'font/otf','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('INPUT-P02 Chromium/WebGL: blur interrupts held movement, rejects stale repeats, accepts fresh input',{timeout:210000},async t=>{
 if(!required){t.skip('Run GitHub acceptance or BESUDEN_INPUT_WEBGL=1 with installed Chromium');return}
 const {chromium}=await import('playwright');
 assert(existsSync(chromium.executablePath()),'Chromium required');
 const temp=await mkdtemp(join(tmpdir(),'besuden-input-'));
 let browser,server;
 const errors=[];
 try{
  for(const name of ['assets','walk-v2','gallery-v2','node_modules','bilder-metadaten.json']){
   await symlink(join(repo,name),join(temp,name),name.endsWith('.json')?'file':'junction');
  }
  await promisify(execFile)(process.execPath,[join(repo,'walk-v2/build.mjs')],{cwd:temp,timeout:90000,maxBuffer:4*1024*1024});
  const root=resolve(temp,'dist');
  server=createServer(async(req,res)=>{try{
   const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const file=resolve(root,'.'+(raw==='/'?'/index.html':raw));
   if(!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error('Invalid path');
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});
   res.end(await readFile(file));
  }catch{res.writeHead(404);res.end('Not found')}});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'no-preference'});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
  page.setDefaultTimeout(15000);
  await page.goto('http://127.0.0.1:'+server.address().port+'/?stats=1');
  await page.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.graphics==='baked'&&document.querySelector('#loading').hidden,null,{timeout:45000});
  if(await page.locator('#start').isVisible())await page.locator('#start').click();
  await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle'&&document.querySelector('#guide').hidden);
  await page.evaluate(()=>{
   window.__inputP02Events=[];
   window.addEventListener('keydown',e=>{if(['KeyW','KeyS'].includes(e.code))window.__inputP02Events.push({code:e.code,repeat:e.repeat,trusted:e.isTrusted})},true);
  });
  const pose=()=>page.locator('#stage').evaluate(e=>{const d=e.dataset;return{x:+d.x,z:+d.z,speed:+d.speed,motion:d.motion,mode:d.mouseLook,baseCount:+d.baseCount,locked:!!document.pointerLockElement}});
  const idle=async()=>{await page.waitForFunction(()=>{
   const d=document.querySelector('#stage').dataset;
   return d.motion==='idle'&&+d.speed<.001&&d.mouseLook==='off'&&!document.pointerLockElement;
  },null,{timeout:15000});return pose()};
  const freshMoving=async(code)=>{
   const before=await pose();
   await page.keyboard.down(code);
   await page.waitForFunction(start=>{
    const d=document.querySelector('#stage').dataset;
    return ['locked','relative'].includes(d.mouseLook)&&d.motion==='walking'&&+d.speed>.1&&Math.hypot(+d.x-start.x,+d.z-start.z)>.18;
   },before,{timeout:20000});
   const moving=await pose();
   assert(distance(before,moving)>.18);
   assert.equal(moving.baseCount,24);
   const last=await page.evaluate(()=>window.__inputP02Events.at(-1));
   assert.deepEqual(last,{code,repeat:false,trusted:true},'Deliberate new key must be real non-repeat input');
   return {before,moving};
  };
  const interrupt=async(code)=>{
   const motion=await freshMoving(code);
   // The pressed key remains held in Playwright's real keyboard state; blur
   // is deliberately injected so headless focus emulation cannot hide a test.
   await page.evaluate(()=>window.dispatchEvent(new FocusEvent('blur')));
   const stopped=await idle();
   assert(await page.locator('#walk-stop').isHidden());
   await page.evaluate(()=>window.dispatchEvent(new FocusEvent('focus')));
   // A second down while the original key is held generates a real auto-repeat.
   await page.keyboard.down(code);
   const repeated=await page.evaluate(()=>window.__inputP02Events.at(-1));
   assert.deepEqual(repeated,{code,repeat:true,trusted:true},'Test must exercise a real stale repeat, not a fresh press');
   await page.waitForTimeout(400);
   await page.evaluate(()=>new Promise(ok=>{let n=0;const tick=()=>{if(++n>=3)ok();else requestAnimationFrame(tick)};requestAnimationFrame(tick)}));
   const afterRepeat=await pose();
   assert(distance(stopped,afterRepeat)<.005,'Old held key restarted movement after blur');
   assert.equal(afterRepeat.motion,'idle');
   assert(afterRepeat.speed<.001);
   assert.equal(afterRepeat.mode,'off');
   assert.equal(afterRepeat.locked,false);
   assert(await page.locator('#walk-stop').isHidden());
   await page.keyboard.up(code);
   return {...motion,code,stopped,afterRepeat,repeated};
  };
  // Opposite directions exercise two complete interruption/recovery cycles
  // without reloading or replacing the input state machine.
  const first=await interrupt('KeyW');
  const second=await interrupt('KeyS');
  const recovery=await freshMoving('KeyW');
  await page.keyboard.up('KeyW');
  const released=await idle();
  assert.equal(released.baseCount,24);
  const final=await pose();
  assert.equal(final.locked,false);
  assert.deepEqual(errors,[],'Unexpected runtime/shader errors');
  const stats=page.locator('#render-stats');
  const old=await stats.evaluate(e=>({hidden:e.hidden,style:e.getAttribute('style')}));
  try{
   await stats.evaluate(e=>{e.hidden=true;e.style.setProperty('display','none','important')});
   assert.equal(await stats.evaluate(e=>e.getClientRects().length),0);
   await page.screenshot({path:join(repo,'v44-input-interruption-recovered.png')});
  }finally{await stats.evaluate((e,v)=>{e.hidden=v.hidden;if(v.style===null)e.removeAttribute('style');else e.setAttribute('style',v.style)},old)}
  console.log('INPUT_INTERRUPTION:'+JSON.stringify({method:'controlled window blur/focus; trusted Chromium keyboard down/repeat/up; no physical OS focus claim',first,second,recovery,released,final}));
  console.log('PASS two held-key blur interruptions, stale repeats suppressed and fresh movement restored');
  await context.close();
 }finally{
  await browser?.close();
  if(server)await new Promise(ok=>server.close(ok));
  await rm(temp,{recursive:true,force:true});
 }
});
