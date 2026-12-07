import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdtemp,symlink,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';

// ERR-P02: force an actual graphics-driver context-loss event via the standard
// WEBGL_lose_context extension. Do not dispatch a fake event, modify runtime
// handlers, or inject a substitute renderer. This is a Chromium/software-GPU
// recovery test, not a claim about every device driver or full VRAM reclamation.
const required=process.env.GITHUB_ACTIONS==='true'||process.env.BESUDEN_CONTEXT_LOSS_WEBGL==='1';
const repo=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.otf':'font/otf','.svg':'image/svg+xml','.mp3':'audio/mpeg'};

test('Chromium/WebGL: actual context loss during walking releases input and permits archive and reload recovery',{timeout:210000},async t=>{
 if(!required){t.skip('Run GitHub acceptance or BESUDEN_CONTEXT_LOSS_WEBGL=1 with installed Chromium');return}
 const {chromium}=await import('playwright');
 assert(existsSync(chromium.executablePath()),'Chromium must be installed for context-loss acceptance');
 const sharp=(await import('sharp')).default;
 const temp=await mkdtemp(join(tmpdir(),'besuden-context-loss-'));
 let browser,server;
 const errors=[];
 try{
  for(const name of ['assets','walk-v2','gallery-v2','node_modules','bilder-metadaten.json']){
   await symlink(join(repo,name),join(temp,name),name.endsWith('.json')?'file':'junction');
  }
  await promisify(execFile)(process.execPath,[join(repo,'walk-v2/build.mjs')],{cwd:temp,timeout:90000,maxBuffer:4*1024*1024});
  const root=resolve(temp,'dist');
  const works=JSON.parse(await readFile(join(root,'works.json'),'utf8'));
  assert(works.length>0,'Actual archive is required');
  server=createServer(async(req,res)=>{try{
   const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const file=resolve(root,'.'+(raw==='/'?'/index.html':raw));
   if(!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error('Invalid path');
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});
   res.end(await readFile(file));
  }catch{res.writeHead(404);res.end('Not found')}});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  const origin='http://127.0.0.1:'+server.address().port+'/?stats=1';
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'no-preference'});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
  page.setDefaultTimeout(15000);
  const pose=()=>page.locator('#stage').evaluate(e=>{const d=e.dataset;return{x:+d.x,z:+d.z,yaw:+d.yaw,pitch:+d.pitch,motion:d.motion,mode:d.mouseLook,baseCount:+d.baseCount}});
  const ready=async()=>{
   await page.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#loading').hidden&&document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.graphics==='baked',null,{timeout:45000});
   if(await page.locator('#start').isVisible())await page.locator('#start').click();
   await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle'&&document.querySelector('#guide').hidden);
  };
  const capture=async(name)=>{
   const stats=page.locator('#render-stats');
   const old=await stats.evaluate(e=>{const value={hidden:e.hidden,style:e.getAttribute('style')};e.hidden=true;e.style.setProperty('display','none','important');return value});
   try{
    assert.equal(await stats.evaluate(e=>e.getClientRects().length),0);
    const image=await page.screenshot({path:join(repo,'v44-context-loss-'+name.toLowerCase()+'.png')});
    console.log('VISUAL_CONTEXT_LOSS_'+name+':'+(await sharp(image).resize({width:700,withoutEnlargement:true}).jpeg({quality:76}).toBuffer()).toString('base64'));
   }finally{await stats.evaluate((e,v)=>{e.hidden=v.hidden;if(v.style===null)e.removeAttribute('style');else e.setAttribute('style',v.style)},old)}
  };
  await page.goto(origin);
  await ready();
  const supported=await page.evaluate(()=>{
   const canvas=document.querySelector('#stage canvas'),gl=canvas.getContext('webgl2');
   return !!(gl&&!gl.isContextLost()&&gl.getExtension('WEBGL_lose_context'));
  });
  if(!supported){
   console.log('NOT_VERIFIED ERR-P02: WEBGL_lose_context unavailable on this Chromium renderer');
   t.skip('WEBGL_lose_context unavailable; actual context loss was not exercised');return;
  }
  const before=await pose();
  assert.equal(before.baseCount,24);
  // Start the actual normal-motion WASD path, not a reduced-motion teleport.
  await page.keyboard.down('KeyW');
  try{
   await page.waitForFunction(start=>{const d=document.querySelector('#stage').dataset;return ['locked','relative'].includes(d.mouseLook)&&+d.speed>.15&&Math.hypot(+d.x-start.x,+d.z-start.z)>.18},before,{timeout:20000});
   const moving=await pose();
   assert(moving.mode==='locked'||moving.mode==='relative');
   assert(Math.hypot(moving.x-before.x,moving.z-before.z)>.18);
   const loss=await page.evaluate(()=>{
    const canvas=document.querySelector('#stage canvas'),gl=canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_lose_context');
    window.__errP02Loss={received:false,trusted:false,prevented:false,lost:false};
    // Register after the runtime listener; inspect the real event, including
    // its default prevention, without changing any handler or renderer state.
    canvas.addEventListener('webglcontextlost',e=>{
     window.__errP02Loss={received:true,trusted:e.isTrusted,prevented:e.defaultPrevented,lost:gl.isContextLost()};
    },{once:true});
    ext.loseContext();
    return true;
   });
   assert.equal(loss,true);
   await page.waitForFunction(()=>window.__errP02Loss?.received&&document.querySelector('#stage canvas')===null&&!document.querySelector('#loading').hidden&&!document.querySelector('#fallback-archive').hidden&&!document.querySelector('#fallback-reload').hidden&&!document.pointerLockElement&&document.querySelector('#stage').dataset.mouseLook==='off',null,{timeout:20000});
   const event=await page.evaluate(()=>window.__errP02Loss);
   assert.deepEqual(event,{received:true,trusted:true,prevented:true,lost:true},'Expected native WebGL loss and actual application recovery handler');
   assert(await page.locator('#fallback-archive').isVisible());
   assert(await page.locator('#fallback-archive').isEnabled());
   assert(await page.locator('#fallback-reload').isVisible());
   assert(await page.locator('#fallback-reload').isEnabled());
   assert(await page.locator('#walk-stop').isHidden());
   assert(await page.locator('#help').isHidden());
   assert(await page.locator('#map-toggle').isDisabled());
   assert.match(await page.locator('#load-status').textContent(),/unterbrochen|neu|Werkarchiv/i);
   const stopped=await pose();
   assert.equal(stopped.motion,'idle');
   await page.keyboard.up('KeyW');
   // A held or fresh key and mouse movement may not restart the disposed
   // world. Compare the exposed pose and verify no replacement canvas appears.
   await page.keyboard.down('KeyW');
   await page.mouse.move(620,410,{steps:4});
   await page.waitForTimeout(300);
   await page.keyboard.up('KeyW');
   assert.deepEqual(await pose(),stopped,'Disposed gallery moved or reactivated input after context loss');
   assert.equal(await page.locator('#stage canvas').count(),0);
   assert.equal(await page.evaluate(()=>document.pointerLockElement===null),true);
   console.log('CONTEXT_LOSS_MOTION:'+JSON.stringify({before,moving,stopped,event,viewport:page.viewportSize()}));
   await capture('FALLBACK');
  }finally{await page.keyboard.up('KeyW').catch(()=>{})}
  // Real public artwork archive remains useful even without any 3D context.
  await page.locator('#fallback-archive').click();
  await page.waitForFunction(()=>document.querySelector('#archive-dialog').open&&document.querySelectorAll('.archive-card').length>0);
  const count=await page.locator('#archive-count').textContent();
  assert(count.includes('/ '+works.length),'Fallback archive must expose the actual archive count');
  await page.locator('.archive-card').first().click();
  await page.waitForFunction(()=>{const d=document.querySelector('#art-dialog'),i=document.querySelector('#art-img');return d.open&&!i.hidden&&i.complete&&i.naturalWidth>0&&i.naturalHeight>0});
  assert((await page.locator('#art-title').textContent()).trim().length>0);
  assert.equal(await page.locator('#stage canvas').count(),0);
  // A decoded image can still be invisible during the native dialog entry
  // and image fade. Wait for actual settled paint, not a fixed delay or
  // disabled animations; retain normal-motion acceptance.
  await page.waitForFunction(()=>{
   const dialog=document.querySelector('#art-dialog'),image=document.querySelector('#art-img');
   const settled=e=>e.getAnimations().every(a=>!a.pending&&(a.playState==='finished'||a.playState==='idle'));
   const rect=image.getBoundingClientRect();
   return dialog.open&&!image.hidden&&image.complete&&image.naturalWidth>0&&image.naturalHeight>0&&rect.width>0&&rect.height>0&&settled(dialog)&&settled(image)&&Number(getComputedStyle(dialog).opacity)>=.99&&Number(getComputedStyle(image).opacity)>=.99;
  },null,{timeout:15000});
  console.log('CONTEXT_LOSS_ARCHIVE_SETTLED:'+JSON.stringify(await page.locator('#art-img').evaluate(image=>({naturalWidth:image.naturalWidth,naturalHeight:image.naturalHeight,imageOpacity:Number(getComputedStyle(image).opacity),dialogOpacity:Number(getComputedStyle(image.closest('dialog')).opacity),title:document.querySelector('#art-title').textContent}))));
  await capture('ARCHIVE_DETAIL');
  await page.locator('[data-close="art-dialog"]').click();
  await page.locator('[data-close="archive-dialog"]').click();
  assert(await page.locator('#fallback-reload').isVisible());
  // Reload through the actual recovery button, not a direct replacement of
  // the renderer or mocked context restoration. Use a fresh page WebGL context.
  await Promise.all([page.waitForEvent('load',{timeout:30000}),page.locator('#fallback-reload').click()]);
  await ready();
  const recovered=await pose();
  assert.equal(recovered.baseCount,24);
  assert.equal(recovered.motion,'idle');
  assert.equal(recovered.mode,'off');
  assert.equal(await page.locator('#stage canvas').count(),1);
  assert(await page.evaluate(()=>{const gl=document.querySelector('#stage canvas').getContext('webgl2');return !!gl&&!gl.isContextLost()}));
  assert(await page.locator('#fallback-reload').isHidden());
  assert(await page.locator('#fallback-archive').isHidden());
  // Preserve the actual stable recovered entrance composition before pointer
  // lock changes the visitor's gaze; still assert real movement below.
  await capture('RECOVERED');
  // Confirm the newly created 3D controls are usable, not merely a painted frame.
  await page.keyboard.down('KeyW');
  try{await page.waitForFunction(start=>{const d=document.querySelector('#stage').dataset;return +d.speed>.15&&Math.hypot(+d.x-start.x,+d.z-start.z)>.18},recovered,{timeout:20000})}
  finally{await page.keyboard.up('KeyW')}
  await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle'&&!document.pointerLockElement);
  console.log('CONTEXT_LOSS_RECOVERY:'+JSON.stringify({archiveRecords:works.length,archiveCountLabel:count,recovered,finalPose:await pose(),viewport:page.viewportSize()}));
  assert.deepEqual(errors,[],'Unexpected page or WebGL shader errors');
  await context.close();
  console.log('PASS real WebGL context loss during movement, input release, archive detail and reload recovery');
 }finally{
  await browser?.close();
  if(server)await new Promise(ok=>server.close(ok));
  await rm(temp,{recursive:true,force:true});
 }
});
