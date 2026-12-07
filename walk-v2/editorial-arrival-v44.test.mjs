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
import { slots, walkable } from './walk-core.mjs';
import { artworkView, cameraFov } from './view-v44.mjs';
import { ISLANDS } from './islands.mjs';

// NAV-ARRIVAL-P02: actual editorial route, native rAF observation and
// a separate bounded contention fixture. Never replace the simulation clock.
const required=process.env.GITHUB_ACTIONS==='true'||process.env.BESUDEN_ARRIVAL_WEBGL==='1';
const repo=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const LIMIT=45000;
const phi=ISLANDS.find(x=>x.id==='philosophy');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const round=n=>Math.round(n*1000)/1000;
const percentile=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?round(s[Math.floor((s.length-1)*p)]):null};
function progress(point,route){
 let nearest=Infinity,along=0,total=0;
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(!len)continue;
  const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.z-a.z)*dz)/(len*len)));
  const d=distance(point,{x:a.x+t*dx,z:a.z+t*dz});
  if(d<nearest){nearest=d;along=total+t*len}
  total+=len;
 }
 return {nearest,remaining:Math.max(0,total-along),total};
}

test('NAV-ARRIVAL-P02 Chromium editorial route, frame cadence and gaze settlement',{timeout:310000},async t=>{
 if(!required){t.skip('Run GitHub acceptance or BESUDEN_ARRIVAL_WEBGL=1 with installed Chromium');return}
 const {chromium}=await import('playwright');
 assert(existsSync(chromium.executablePath()),'Chromium required');
 const temp=await mkdtemp(join(tmpdir(),'besuden-arrival-'));
 let browser,server;
 const errors=[],results=[];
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
  async function ready(context){
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
   page.setDefaultTimeout(15000);
   await page.goto('http://127.0.0.1:'+server.address().port+'/?stats=1');
   await page.waitForFunction(()=>document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.graphics==='baked'&&document.querySelector('#loading').hidden,null,{timeout:30000});
   const skip=page.locator('#genesis-skip');
   if(await skip.isVisible()){try{await skip.click({timeout:1500})}catch(e){if(e.name!=='TimeoutError')throw e}}
   await page.waitForFunction(()=>document.documentElement.dataset.intro==='done',null,{timeout:20000});
   if(await page.locator('#start').isVisible())await page.locator('#start').click();
   await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle'&&document.querySelector('#guide').hidden);
   assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),false);
   return page;
  }
  async function scenario(name,{concurrent=false,loadMs=0}={}){
   let mobileContext,context,page,mobile,outcome;
   try{
    if(concurrent){
     mobileContext=await browser.newContext({viewport:{width:412,height:824},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
     mobile=await ready(mobileContext);
    }
    context=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'no-preference'});
    page=await ready(context);
    await page.bringToFront();
    const before=await page.locator('#stage').evaluate(e=>({x:+e.dataset.x,z:+e.dataset.z,motion:e.dataset.motion,baseCount:+e.dataset.baseCount}));
    assert.equal(before.motion,'idle');assert.equal(before.baseCount,24);
    const slot=slots(phi.room)[phi.slot],size={w:Math.min(2.15,slot.maxW),h:Math.min(1.43,slot.maxH)};
    const plan=artworkView(before,slot,size,cameraFov(1100,760),1100/760);
    assert(plan?.route?.length,'Expected real collision-safe route');
    const route=[before,...plan.route];
    if(mobile)await mobile.evaluate(()=>{const d={frames:0,started:performance.now(),running:true,visibility:document.visibilityState};window.__arrivalMobile=d;const tick=()=>{if(d.running){d.frames++;requestAnimationFrame(tick)}};requestAnimationFrame(tick)});
    await page.locator('#home').click();
    await page.evaluate(({loadMs,limit})=>{
     const d={start:null,last:null,samples:[],visibility:[],running:true,handle:0,moduleSample:null};
     window.__editorialArrivalTrace=d;
     const pill=document.querySelector('#gallery-pill');
     const snapshot=(stamp=null)=>{
      const s=document.querySelector('#stage').dataset;
      return {t:performance.now()-d.start,frame:stamp,delta:stamp===null||d.last===null?null:stamp-d.last,x:+s.x,z:+s.z,yaw:+s.yaw,yawTarget:+s.yawTarget,pitch:+s.pitch,pitchTarget:+s.pitchTarget,speed:+s.speed,motion:s.motion,arrived:s.arrived==='true',settling:s.gazeSettling==='true',module:s.arrivalModule,mode:pill.dataset.mode,visibility:document.visibilityState,maxBlank:+s.maxBlank};
     };
     const vis=()=>d.visibility.push({t:performance.now()-d.start,state:document.visibilityState});
     const observer=new MutationObserver(()=>{if(d.start!==null&&pill.dataset.mode==='module'&&!d.moduleSample)d.moduleSample=snapshot()});
     observer.observe(pill,{attributes:true,attributeFilter:['data-mode']});
     const tick=stamp=>{
      if(!d.running)return;
      const item=snapshot(stamp);d.samples.push(item);d.last=stamp;
      if(d.moduleSample||item.t>=limit||d.samples.length>=6000){d.running=false;return}
      // Deliberate, bounded main-thread load in a native observer, not
      // replacement callbacks, fake timestamps or production tuning.
      if(loadMs){const until=performance.now()+loadMs;while(performance.now()<until){/* bounded contention */}}
      d.handle=requestAnimationFrame(tick);
     };
     document.addEventListener('click',event=>{
      if(!event.target.closest?.('[data-island="philosophy"]')||d.start!==null)return;
      d.start=performance.now();d.trusted=event.isTrusted;vis();
      document.addEventListener('visibilitychange',vis);
      d.handle=requestAnimationFrame(tick);
     },true);
     d.stop=()=>{d.running=false;cancelAnimationFrame(d.handle);observer.disconnect();document.removeEventListener('visibilitychange',vis);return {start:d.start,trusted:d.trusted,samples:d.samples,visibility:d.visibility,moduleSample:d.moduleSample,final:snapshot()}};
    },{loadMs,limit:LIMIT});
    await page.locator('[data-island="philosophy"]').click();
    let waitError=null;
    try{
     await page.waitForFunction(()=>{const t=window.__editorialArrivalTrace;return !!t.moduleSample||(t.start!==null&&performance.now()-t.start>=45000)},null,{timeout:LIMIT+2000,polling:100});
    }catch(e){waitError=e.message}
    const trace=await page.evaluate(()=>window.__editorialArrivalTrace.stop());
    const {samples,final}=trace;
    const frames=samples.map(x=>x.delta).filter(x=>Number.isFinite(x)&&x>0);
    const observations=[...samples,...(trace.moduleSample?[trace.moduleSample]:[]),final].sort((a,b)=>a.t-b.t);
    const firstWalk=observations.find(x=>x.motion==='walking');
    const firstArrival=observations.find(x=>x.arrived&&x.motion==='idle'&&distance(x,plan.point)<.05);
    const firstModule=trace.moduleSample;
    const maxCrossTrack=Math.max(...observations.map(x=>progress(x,route).nearest));
    const unsafe=observations.filter(x=>!walkable(x)).length;
    const finalProgress=progress(final,route);
    const checkpoints=observations.filter((x,i)=>!i||Math.floor(x.t/1000)!==Math.floor(observations[i-1].t/1000)||x===firstArrival||x===firstModule||x===final).map(x=>({ms:round(x.t),x:x.x,z:x.z,remainingM:round(progress(x,route).remaining),speed:x.speed,motion:x.motion,arrived:x.arrived,settling:x.settling,yawErrorRad:round(Math.abs(Math.atan2(Math.sin(x.yawTarget-x.yaw),Math.cos(x.yawTarget-x.yaw)))),mode:x.mode,visibility:x.visibility}));
    const mobileEvidence=mobile?await mobile.evaluate(()=>{const d=window.__arrivalMobile;d.running=false;return {frames:d.frames,elapsedMs:performance.now()-d.started,initialVisibility:d.visibility,visibility:document.visibilityState,graphics:document.querySelector('#stage').dataset.graphics}}):null;
    outcome={name,loadMs,concurrent,clickTrusted:trace.trusted,routeLengthM:round(finalProgress.total),goal:plan.point,start:{x:before.x,z:before.z},sampleCount:samples.length,frameP50Ms:percentile(frames,.5),frameP95Ms:percentile(frames,.95),frameMaxMs:frames.length?round(Math.max(...frames)):null,framesOver100Ms:frames.filter(x=>x>100).length,framesOver500Ms:frames.filter(x=>x>500).length,cappedObserverTimeMs:round(frames.reduce((a,x)=>a+Math.min(x,100),0)),firstWalkingMs:firstWalk?round(firstWalk.t):null,physicalArrivalMs:firstArrival?round(firstArrival.t):null,inlineModuleMs:firstModule?round(firstModule.t):null,gazeSettlementMs:firstArrival&&firstModule?round(firstModule.t-firstArrival.t):null,maxCrossTrackM:round(maxCrossTrack),unsafeSamples:unsafe,final,remainingM:round(finalProgress.remaining),visibility:trace.visibility,mobile:mobileEvidence,waitError,checkpoints};
    console.log('EDITORIAL_ARRIVAL_TRACE:'+JSON.stringify(outcome));
    assert.equal(trace.trusted,true,'Must use real Chromium click');
    assert(firstWalk,'Must observe real walking');
    assert(frames.length>0,'Missing native frame intervals');
    assert(maxCrossTrack<.08,'Visitor deviated from expected route');
    assert.equal(unsafe,0,'Sampled position outside walkable space');
    assert.equal(final.maxBlank,0,'Blank visible artwork');
    if(loadMs)assert(outcome.frameP50Ms>=loadMs-20,'Controlled cadence did not take effect');
    if(concurrent){assert.equal(mobileEvidence.graphics,'baked');assert(mobileEvidence.frames>0,'Second context did not execute native frames')}
    // The same original 45s deadline remains binding, including gaze and UI.
    assert(firstArrival&&firstModule&&firstModule.t<=LIMIT,'45s editorial arrival failed: '+name+' '+JSON.stringify({physicalArrivalMs:outcome.physicalArrivalMs,inlineModuleMs:outcome.inlineModuleMs,remainingM:outcome.remainingM,final}));
    assert.equal(final.mode,'module');
    assert.equal(await page.locator('#module-content h2').textContent(),'Antideterminismus');
    assert.equal(final.arrived,true);assert.equal(final.settling,false);
    assert.equal(final.motion,'idle');assert(final.speed<.001);
    assert(distance(final,plan.point)<.05);
    assert.equal(await page.locator('#info-dialog').evaluate(e=>e.open),false);
    assert.equal(waitError,null);
    await page.screenshot({path:join(repo,'v44-editorial-arrival-'+name+'.png'),style:'#render-stats{visibility:hidden!important}'});
    return {name,pass:true};
   }catch(e){
    console.log('EDITORIAL_ARRIVAL_FAILURE:'+JSON.stringify({name,message:e.message,traceAvailable:!!outcome}));
    if(page)try{await page.screenshot({path:join(repo,'v44-editorial-arrival-'+name+'-failure.png'),style:'#render-stats{visibility:hidden!important}',timeout:5000})}catch{}
    return {name,pass:false,message:e.message};
   }finally{await context?.close();await mobileContext?.close()}
  }
  results.push(await scenario('isolated'));
  results.push(await scenario('concurrent',{concurrent:true}));
  results.push(await scenario('constrained',{loadMs:140}));
  console.log('EDITORIAL_ARRIVAL_RESULTS:'+JSON.stringify(results));
  assert.deepEqual(errors,[],'Unexpected runtime/shader errors');
  assert(results.every(x=>x.pass),'Editorial arrival comparison failed: '+JSON.stringify(results));
 }finally{
  await browser?.close();
  if(server)await new Promise(ok=>server.close(ok));
  await rm(temp,{recursive:true,force:true});
 }
});
