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
import {hanging,searchWorks} from './islands.mjs';
import {eligible,ART_COUNT} from './wall-model.mjs';

// SW-P01: actual built gallery, original images and real UI. Reduced motion
// isolates arrival, framing, replacement and session state; the shared smoke
// suite still owns continuous walking, physical collision and touch gestures.
const required=process.env.GITHUB_ACTIONS==='true'||process.env.BESUDEN_SEARCH_WEBGL==='1';
const repo=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.otf':'font/otf','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
const urlFor=w=>'/'+w.path.split('/').map(encodeURIComponent).join('/');

test('Chromium/WebGL: private Search Wall replaces real wide/tall works, shares repeat viewpoint and isolates sessions',{timeout:210000},async t=>{
 if(!required){t.skip('Run GitHub acceptance or BESUDEN_SEARCH_WEBGL=1 with installed Chromium');return}
 const {chromium}=await import('playwright');
 assert(existsSync(chromium.executablePath()),'Chromium must be installed for Search Wall acceptance');
 const sharp=(await import('sharp')).default;
 const temp=await mkdtemp(join(tmpdir(),'besuden-search-'));
 let browser,server;
 const errors=[];
 try{
  for(const name of ['assets','walk-v2','gallery-v2','node_modules','bilder-metadaten.json']){
   await symlink(join(repo,name),join(temp,name),name.endsWith('.json')?'file':'junction');
  }
  await promisify(execFile)(process.execPath,[join(repo,'walk-v2/build.mjs')],{cwd:temp,timeout:90000,maxBuffer:4*1024*1024});
  const root=resolve(temp,'dist'),works=JSON.parse(await readFile(join(root,'works.json'),'utf8')),
   rooms=JSON.parse(await readFile(join(root,'rooms.json'),'utf8')),displayed=hanging(rooms),seen=new Set(displayed.map(w=>w.path));
  const pool=[...displayed,...works.filter(w=>!seen.has(w.path))];
  async function pick(kind){
   for(const w of works){
    if(!eligible(w)||seen.has(w.path)||!w.title_de?.trim())continue;
    const query=w.title_de.trim(),result=searchWorks(pool,query).slice(0,8);
    if(!result.some(x=>x.path===w.path))continue;
    const meta=await sharp(join(root,w.path)).metadata();
    const swap=meta.orientation>=5&&meta.orientation<=8;
    const ratio=swap?meta.height/meta.width:meta.width/meta.height;
    if(kind==='wide'?ratio>=1.3:ratio<=.77)return{work:w,query,ratio,kind};
   }
   assert.fail('No reachable original '+kind+' archive work found through existing search');
  }
  const wide=await pick('wide'),tall=await pick('tall');
  assert.notEqual(wide.work.path,tall.work.path);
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
  const snap=p=>p.locator('#stage').evaluate(el=>{
   const d=el.dataset,c=document.querySelector('#simulation-compass').dataset;
   return {current:d.searchCurrent||'',goal:d.searchGoal?JSON.parse(d.searchGoal):null,x:+d.x,z:+d.z,
    baseCount:+d.baseCount,artPeak:+d.artPeak,artBudget:+d.artBudget,maxBlank:+d.maxBlank,
    target:c.target,distance:c.distance===''?null:Number(c.distance),samples:JSON.parse(d.artSamples||'[]')};
  });
  async function open(touch,viewport=touch?{width:412,height:824}:{width:1100,height:760}){
   const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
   page.setDefaultTimeout(15000);
   await page.goto(origin);
   await page.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#guide').dataset.open==='true'&&document.querySelector('#stage').dataset.graphics==='baked',null,{timeout:45000});
   await page.locator('#start').click();
   await page.waitForFunction(n=>{const d=document.querySelector('#stage').dataset;return d.motion==='idle'&&+d.baseCount===n&&d.searchGoal!==undefined},ART_COUNT);
   const state=await snap(page);
   assert.equal(state.current,'','Fresh context must have an empty private Search Wall');
   assert.equal(state.goal,null);
   return {context,page};
  }
  async function arrival(p,expected){
   await p.waitForFunction(({path,count})=>{
    const d=document.querySelector('#stage').dataset,c=document.querySelector('#simulation-compass').dataset;
    if(d.searchCurrent!==path||!d.searchGoal||d.motion!=='idle'||c.target!=='search'||c.distance===''||+c.distance>=.45||+d.baseCount!==count)return false;
    const q=JSON.parse(d.searchGoal),samples=JSON.parse(d.artSamples||'[]');
    return Math.hypot(+d.x-q.x,+d.z-q.z)<.04&&samples.some(a=>a.path===path);
   },{path:expected.work.path,count:ART_COUNT+1},{timeout:30000});
   const s=await snap(p),rect=s.samples.find(a=>a.path===expected.work.path).rect,v=p.viewportSize();
   assert(Number.isFinite(s.distance)&&s.distance>=0&&s.distance<.45,'Truthful near-arrival compass distance');
   assert(s.goal&&Math.hypot(s.x-s.goal.x,s.z-s.goal.z)<.04);
   assert.equal(s.baseCount,ART_COUNT+1,'Private wall must add exactly one base texture');
   assert.equal(s.maxBlank,0);
   assert(s.artBudget>0&&s.artPeak<=s.artBudget,'Artwork budget exceeded');
   assert(await p.locator('#focus').isHidden());
   assert.equal(await p.locator('#art-dialog').evaluate(d=>d.open),false,'Search must not open detail popup');
   assert(rect.left>=0&&rect.top>=0&&rect.left+rect.width<=v.width+.01&&rect.top+rect.height<=v.height+.01,'Artwork corners must remain inside viewport');
   assert(expected.kind==='wide'?rect.width>rect.height:rect.height>rect.width,'Projected artwork must preserve expected landscape/portrait form');
   // SW-P02: actual rendered HUD, not merely the viewport. Include the
   // complete compass row and the stable collapsed navigation pill.
   const hud=await p.evaluate(()=>({top:Math.max(...['#simulation-compass','.top .brand','#help'].map(k=>document.querySelector(k).getBoundingClientRect().bottom)),bottom:document.querySelector('#gallery-pill .gn-row').getBoundingClientRect().top,planned:document.querySelector('#stage').dataset.searchHudFits}));
   assert.equal(hud.planned,'true','Expected a physically feasible HUD-clear plan');
   assert(rect.top>=hud.top+2&&rect.top+rect.height<=hud.bottom-2,'Painted artwork overlaps persistent HUD: '+JSON.stringify({rect,hud,viewport:v}));
   s.hud=hud;
   return s;
  }
  async function select(p,expected){
   await p.locator('#pill-search').click();
   await p.locator('#quick-search').fill(expected.query);
   const result=p.locator('.gn-result').filter({has:p.locator('img[src='+JSON.stringify(urlFor(expected.work))+']')});
   await result.click();
   return arrival(p,expected);
  }
  async function capture(p,name,s,expected){
   // Keep the stats datasets and remove only the visible debug overlay.
   const stats=p.locator('#render-stats');
   const prior=await stats.evaluate(e=>{const old=e.getAttribute('style');e.style.setProperty('display','none','important');return old});
   try{
    assert.equal(await stats.evaluate(e=>getComputedStyle(e).display),'none');
    await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
    const shot=await p.screenshot({path:join(repo,'v44-search-'+name.toLowerCase()+'.png')});
    console.log('SEARCH_WALL_'+name+':'+JSON.stringify({path:expected.work.path,sourceAspect:expected.ratio,goal:s.goal,position:{x:s.x,z:s.z},distance:s.distance,baseCount:s.baseCount,artPeak:s.artPeak,artBudget:s.artBudget,rect:s.samples.find(a=>a.path===expected.work.path).rect,hud:s.hud,viewport:p.viewportSize()}));
    console.log('VISUAL_SEARCH_WALL_'+name+':'+(await sharp(shot).resize({width:700,withoutEnlargement:true}).jpeg({quality:76}).toBuffer()).toString('base64'));
   }finally{await stats.evaluate((e,old)=>old===null?e.removeAttribute('style'):e.setAttribute('style',old),prior)}
  }
  const a=await open(false);
  const first=await select(a.page,wide);
  await capture(a.page,'WIDE_DESKTOP',first,wide);
  const b=await open(true);
  const second=await select(b.page,tall);
  await capture(b.page,'TALL_MOBILE',second,tall);
  await b.context.close();
  const narrow=await open(true,{width:320,height:568});
  const narrowFirst=await select(narrow.page,tall);
  await capture(narrow.page,'TALL_MOBILE_320',narrowFirst,tall);
  await narrow.page.locator('#home').click();await narrow.page.locator('#pill-entrance').click();
  await narrow.page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.motion==='idle'&&+d.z>0});
  const narrowCompass=narrow.page.locator('#simulation-compass');
  for(let n=0;n<6;n++){const prev=await narrowCompass.getAttribute('data-target');if(prev==='search')break;await narrow.page.locator('#compass-next').click();await narrow.page.waitForFunction(old=>document.querySelector('#simulation-compass').dataset.target!==old,prev)}
  assert.equal(await narrowCompass.getAttribute('data-target'),'search');await narrow.page.locator('#compass-target').click();
  const narrowRepeat=await arrival(narrow.page,tall);assert.deepEqual(narrowRepeat.goal,narrowFirst.goal,'Narrow repeat uses the same HUD-clear goal');
  await capture(narrow.page,'TALL_MOBILE_320_REPEAT',narrowRepeat,tall);await narrow.context.close();
  await a.page.bringToFront();
  const isolated=await arrival(a.page,wide);
  assert.deepEqual(isolated.goal,first.goal,'Other session changed first session viewpoint');
  // Leave the artwork and navigate back through the actual compass readout.
  await a.page.locator('#home').click();
  await a.page.locator('#pill-entrance').click();
  await a.page.waitForFunction(()=>{const d=document.querySelector('#stage').dataset;return d.motion==='idle'&&+d.z>0});
  assert.equal((await snap(a.page)).current,wide.work.path);
  const compass=a.page.locator('#simulation-compass');
  for(let n=0;n<6;n++){
   const previous=await compass.getAttribute('data-target');
   if(previous==='search')break;
   await a.page.locator('#compass-next').click();
   await a.page.waitForFunction(prev=>document.querySelector('#simulation-compass').dataset.target!==prev,previous);
  }
  assert.equal(await compass.getAttribute('data-target'),'search');
  await a.page.locator('#compass-target').click();
  const repeated=await arrival(a.page,wide);
  assert.deepEqual(repeated.goal,first.goal,'Repeat approach must use original selected viewpoint');
  await capture(a.page,'REAPPROACH_DESKTOP',repeated,wide);
  const replacement=await select(a.page,tall);
  assert.notEqual(replacement.current,wide.work.path);
  assert(!replacement.samples.some(a=>a.path===wide.work.path),'Replaced private work remains visible');
  await capture(a.page,'REPLACEMENT_DESKTOP',replacement,tall);
  await a.context.close();
  assert.deepEqual(errors,[],'Unexpected browser or shader errors');
  console.log('PASS private Search Wall multi-format, replacement, compass reapproach and isolated browser contexts');
 }finally{
  await browser?.close();
  if(server)await new Promise(ok=>server.close(ok));
  await rm(temp,{recursive:true,force:true});
 }
});
