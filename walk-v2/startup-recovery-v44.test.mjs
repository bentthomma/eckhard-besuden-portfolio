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

// ERR-P01: only selected requests/context acquisition fail. All recovery
// actions, metadata and images use the actual built gallery, not mock UI.
const required=process.env.GITHUB_ACTIONS==='true'||process.env.BESUDEN_STARTUP_WEBGL==='1';
const repo=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.otf':'font/otf','.ttf':'font/ttf','.svg':'image/svg+xml','.mp3':'audio/mpeg'};
test('Chromium: failed room manifest, base atlas and unavailable WebGL recover through real archive and reload',{timeout:180000},async t=>{
 if(!required){t.skip('Run GitHub acceptance or BESUDEN_STARTUP_WEBGL=1 with installed Chromium');return}
 const {chromium}=await import('playwright');
 assert(existsSync(chromium.executablePath()),'Chromium mandatory in CI');
 const sharp=(await import('sharp')).default;
 const temp=await mkdtemp(join(tmpdir(),'besuden-startup-'));
 let server,browser;
 const errors=[],results=[];
 try{
  for(const name of ['assets','walk-v2','gallery-v2','node_modules','bilder-metadaten.json']){
   await symlink(join(repo,name),join(temp,name),name.endsWith('.json')?'file':'junction');
  }
  await promisify(execFile)(process.execPath,[join(repo,'walk-v2/build.mjs')],{cwd:temp,timeout:90000,maxBuffer:4*1024*1024});
  const root=resolve(temp,'dist'),works=JSON.parse(await readFile(join(root,'works.json'),'utf8'));
  assert(works.length>24,'actual archive fixture missing');
  server=createServer(async(req,res)=>{try{
   const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=resolve(root,'.'+(raw==='/'?'/index.html':raw));
   if(!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error('Invalid file');
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
   res.end(await readFile(file));
  }catch{res.writeHead(404);res.end('Not found')}});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  async function capture(page,name){
   const shot=await page.screenshot({path:join(repo,'v44-startup-'+name.toLowerCase()+'.png'),style:'#render-stats{display:none!important}'});
   console.log('VISUAL_STARTUP_'+name+':'+(await sharp(shot).resize({width:700,withoutEnlargement:true}).jpeg({quality:70}).toBuffer()).toString('base64'));
  }
  async function assertFallback(page){
   await page.waitForFunction(()=>{
    const loading=document.querySelector('#loading'),reload=document.querySelector('#fallback-reload'),archive=document.querySelector('#fallback-archive');
    return !loading.hidden&&!reload.hidden&&!archive.hidden&&document.querySelector('#load-status').textContent.includes('Werkarchiv bleibt verfügbar');
   },null,{timeout:25000});
   for(const id of ['fallback-reload','fallback-archive']){
    assert(await page.locator('#'+id).isVisible());assert(await page.locator('#'+id).isEnabled());
   }
   assert(await page.locator('#help').isHidden());
   assert(await page.locator('#walk-stop').isHidden());
   assert(await page.locator('#map-toggle').isDisabled());
   assert.equal(await page.locator('#stage canvas').count(),0,'No broken scene canvas');
  }
  async function assertArchive(page){
   const dialog=page.locator('#archive-dialog');
   await page.waitForFunction(n=>document.querySelector('#archive-dialog').open&&document.querySelector('#archive-count').textContent==='24 / '+n&&document.querySelectorAll('#archive-grid .archive-card').length===24,works.length);
   assert(await dialog.isVisible());
   const first=dialog.locator('.archive-card').first();
   const item=await first.evaluate(el=>({title:el.getAttribute('aria-label'),src:el.querySelector('img').getAttribute('src')}));
   assert(item.title&&item.src.startsWith('/assets/'),'Real local art required');
   await first.click();
   await page.waitForFunction(()=>{const d=document.querySelector('#art-dialog'),i=document.querySelector('#art-img');return d.open&&!i.hidden&&i.complete&&i.naturalWidth>0&&i.naturalHeight>0});
   const detail=await page.locator('#art-img').evaluate(i=>({src:i.getAttribute('src'),alt:i.alt,width:i.naturalWidth,height:i.naturalHeight}));
   assert.equal(detail.src,item.src);assert.equal(detail.alt,item.title);
   assert(await page.locator('#art-approach').isHidden(),'No approach without working 3D');
   await page.locator('#art-dialog [data-close="art-dialog"]').click();
   assert(await dialog.isVisible());
   await page.locator('#search').fill(item.title);
   await page.waitForFunction(title=>{const cards=[...document.querySelectorAll('#archive-grid .archive-card')];return cards.length>0&&cards.some(c=>c.getAttribute('aria-label')===title)},item.title);
   return detail;
  }
  for(const fault of ['ROOMS','ATLAS','WEBGL']){
   const context=await browser.newContext({viewport:{width:1100,height:760},deviceScaleFactor:1,reducedMotion:'reduce'});
   try{
    let rooms=0,atlas=0,worksRequests=0,blockedRooms=0,blockedAtlas=0,blockedWorks=0;
    let failRooms=fault==='ROOMS',failAtlas=fault==='ATLAS',failWorks=fault==='ROOMS';
    if(fault==='WEBGL')await context.addInitScript(()=>{
     const get=HTMLCanvasElement.prototype.getContext;window.startupBlockedWebGL=0;
     HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(['webgl','webgl2','experimental-webgl'].includes(String(kind).toLowerCase())){window.startupBlockedWebGL++;return null}
      return Reflect.apply(get,this,[kind,...args]);
     };
    });
    await context.route('**/*',async route=>{
     const req=new URL(route.request().url());if(req.origin!==origin)return route.abort();
     const fail=()=>route.fulfill({status:503,contentType:'text/plain',body:'ERR-P01 controlled failure'});
     if(req.pathname==='/rooms.json'){rooms++;if(failRooms){blockedRooms++;return fail()}}
     if(/^\/textures\/base-[a-f0-9]{20}\.webp$/.test(req.pathname)){atlas++;if(failAtlas){blockedAtlas++;return fail()}}
     if(req.pathname==='/works.json'){worksRequests++;if(failWorks){blockedWorks++;return fail()}}
     return route.continue();
    });
    const page=await context.newPage();page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(fault+': '+e.message));
    page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(fault+': '+m.text())});
    await page.goto(origin+'/?stats=1');await assertFallback(page);
    assert.equal(rooms,1);
    if(fault==='ROOMS'){assert.equal(blockedRooms,1);assert.equal(atlas,0)}
    if(fault==='ATLAS'){assert.equal(blockedAtlas,1);assert.equal(atlas,1)}
    if(fault==='WEBGL'){assert.equal(atlas,1);assert((await page.evaluate(()=>window.startupBlockedWebGL))>0,'WebGL rejection must be exercised')}
    await capture(page,fault+'_FALLBACK');
    await page.locator('#fallback-archive').click();
    if(fault==='ROOMS'){
     await page.waitForFunction(()=>document.querySelector('#archive-dialog').open&&document.querySelector('#archive-count').textContent.includes('Archiv konnte nicht geladen werden'));
     assert.equal(blockedWorks,1);assert.equal(await page.locator('#archive-grid .archive-card').count(),0);
     await capture(page,'ARCHIVE_FAILURE');
     await page.locator('#archive-dialog [data-close="archive-dialog"]').click();
     failWorks=false;await page.locator('#fallback-archive').click();
    }
    const detail=await assertArchive(page);await capture(page,fault+'_ARCHIVE');
    await page.locator('#archive-dialog [data-close="archive-dialog"]').click();
    assert(await page.locator('#fallback-reload').isVisible());
    // Remove transient failures and use the actual reload button. Persistent
    // no-WebGL is not pretended to recover: its real archive remains usable.
    let recovered=false;
    if(fault!=='WEBGL'){
     failRooms=false;failAtlas=false;await page.locator('#fallback-reload').click();
     await page.waitForFunction(()=>document.querySelector('#stage canvas')&&document.querySelector('#loading').hidden&&document.documentElement.dataset.intro==='done',null,{timeout:45000});
     if(await page.locator('#start').isVisible())await page.locator('#start').click();
     await page.waitForFunction(()=>document.querySelector('#stage').dataset.motion==='idle'&&+document.querySelector('#stage').dataset.baseCount===24);
     assert(await page.locator('#loading').isHidden());
     await capture(page,fault+'_RECOVERED');recovered=true;
    }
    results.push({fault,rooms,atlas,worksRequests,blockedRooms,blockedAtlas,blockedWorks,archiveImage:{width:detail.width,height:detail.height},recovered});
   }finally{await context.close()}
  }
  assert.equal(results.filter(x=>x.recovered).length,2);
  assert.deepEqual(errors,[],'Unexpected page/shader errors during failure or recovery');
  console.log('STARTUP_RECOVERY:'+JSON.stringify(results));
  console.log('PASS actual startup failures, persistent no-WebGL archive, archive retry/reopen and transient reload recovery');
 }finally{
  try{await browser?.close()}finally{
   if(server){server.closeAllConnections?.();await new Promise(ok=>server.close(ok))}
   await rm(temp,{recursive:true,force:true});
  }
 }
});
