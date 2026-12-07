import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {GUIDE_CHAPTERS,guideIndex} from './guide-v44.mjs';
import {mkdtemp,symlink,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
const browserRequired=process.env.GITHUB_ACTIONS==='true'||process.env.BESUDEN_GUIDE_WEBGL==='1';
const html = readFileSync(new URL('./guide-v44.html',import.meta.url),'utf8');
const css = readFileSync(new URL('./guide-v44.css',import.meta.url),'utf8');
test('guide retains integration IDs exactly once and starts hidden',()=>{
 for(const id of ['guide','start','guide-dismiss','look-mode']) assert.equal([...html.matchAll(new RegExp('\\bid="'+id+'"','g'))].length,1,id);
 assert.match(html,/<section[^>]+id="guide"[^>]+hidden/);assert.match(html,/id="look-mode"[^>]+aria-pressed="false"/);
});
test('chapter and selector order match model; only first chapter starts visible',()=>{
 assert.deepEqual([...html.matchAll(/data-guide-chapter="([a-z]+)"/g)].map(m=>m[1]),GUIDE_CHAPTERS);
 assert.deepEqual([...html.matchAll(/data-guide-step="(\d+)"/g)].map(m=>Number(m[1])),[0,1,2,3]);
 assert.equal([...html.matchAll(/data-guide-chapter="[a-z]+" hidden/g)].length,3);
});
test('guide selection is bounded and rejects invalid indices',()=>{
 assert.deepEqual([-1,0,1,3,4,99,NaN,1.3].map(i=>guideIndex(i)),[0,0,1,3,3,3,0,0]);assert.equal(guideIndex(0,0),0);
});
test('guide has reduced motion, a finite demo cycle and no external resources',()=>{
 assert.match(css,/prefers-reduced-motion:reduce/);assert.doesNotMatch(css,/\binfinite\b/);assert.doesNotMatch(html,/(?:src|href)="https?:/);assert.match(html,/aria-live="polite"/);assert.match(html,/aria-modal="false"/);
});

test('replay and visible progression preserve the exit action and original controls',()=>{
 assert.match(html,/data-guide-replay[^>]+aria-label="Demonstration wiederholen"/);
 assert.match(html,/data-guide-next[^>]*><span>Weiter<\/span>/);
 assert.match(css,/block-size:204px/);assert.match(css,/data-demo="true"/);
 assert.match(css,/4s ease-in-out 1 both/);assert.match(css,/guide-v44-pan-touch/);
 assert.match(css,/data-page-visible="false"/);
});

/* Browser fixture uses the actual source cascade, markup, module and local fonts.
 * It intentionally isolates presentation from the WebGL runtime. The shared
 * browser-smoke suite separately verifies real gallery interactions.
 */
function browserFixture(){
 const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const cascade=['./walk.css','./gallery-nav.css','./identity-v44.css','./compass-v44.css','./guide-v44.css']
   .map(read).join('\n').replace(/url\((['"]?)(\/assets\/fonts\/collletttivo\/[^)'"]+)\1\)/g,(_,q,path)=>
     'url("data:font/woff2;base64,'+readFileSync(new URL('..'+path,import.meta.url)).toString('base64')+'")');
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>'+cascade+
   '\n#stage{background:#e8e5dd}</style></head><body><main id="museum"><div id="stage"></div><header class="top"><span></span><button id="help" class="circle" type="button" aria-label="Hilfe">?</button></header>'+html+
   '</main><script type="module">'+read('./guide-v44.mjs')+
   '\nconst root=document.querySelector("#guide"),presentation=mountGuide(root);'+
   'const show=open=>{root.hidden=!open;presentation.setOpen(open)};'+
   'document.querySelector("#help").addEventListener("click",()=>show(root.hidden));'+
   'for(const id of ["start","guide-dismiss"])document.getElementById(id).addEventListener("click",()=>show(false));'+
   'document.querySelector("#look-mode").addEventListener("click",e=>{const on=e.currentTarget.getAttribute("aria-pressed")!=="true";e.currentTarget.setAttribute("aria-pressed",String(on));e.currentTarget.textContent="Trackpad-Modus: "+(on?"an":"aus")});'+
   'show(true);</script></body></html>';
}
test('Chromium: actual guide cascade is stable, reachable and reusable at fourteen input/viewport combinations',{timeout:90000},async t=>{
 const {chromium}=await import('playwright').catch(()=>({}));
 if(!chromium||!existsSync(chromium.executablePath())){
   if(browserRequired) assert.fail('GitHub acceptance/explicit browser QA requires installed Chromium');
   t.skip('Local Chromium unavailable; install the pinned Playwright browser');return;
 }
 const fixture=browserFixture(),browser=await chromium.launch({headless:true});
 try{
   for(const [touch,sizes] of [
     [false,[[1440,900],[1100,760],[800,600],[680,480],[320,480],[568,320],[844,390]]],
     [true,[[320,568],[375,667],[390,844],[412,824],[430,932],[844,390],[568,320]]]
   ]){
     const context=await browser.newContext({viewport:{width:1100,height:760},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,reducedMotion:'reduce'});
     try{
       const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
       for(const [width,height] of sizes){
         const label=width+'x'+height;
         await page.setViewportSize({width,height});await page.setContent(fixture);
         await page.waitForFunction(()=>document.querySelector('#guide').dataset.open==='true');
         await page.evaluate(()=>document.fonts.ready);
         const heights=[];
         for(let i=0;i<GUIDE_CHAPTERS.length;i++){
           await page.locator('[data-guide-step="'+i+'"]').click();
           assert.equal(await page.locator('[data-guide-chapter]:not([hidden])').count(),1,label);
           assert.equal(await page.locator('[aria-current="step"]').count(),1,label);
           assert.equal(await page.locator('[data-guide-step][tabindex="0"]').count(),1,label);
           const m=await page.evaluate(()=>{
             const root=document.querySelector('#guide'),chapter=root.querySelector('[data-guide-chapter]:not([hidden])');
             const g=root.getBoundingClientRect(),cta=root.querySelector('#start').getBoundingClientRect(),v=chapter.querySelector('.guide-diagram').getBoundingClientRect(),copy=chapter.querySelector('.guide-copy').getBoundingClientRect();
             const visible=e=>e.getClientRects().length>0;
             const size=e=>parseFloat(getComputedStyle(e).fontSize);
             const within=e=>{const b=e.getBoundingClientRect();return b.top>=g.top-1&&b.bottom<=g.bottom+1&&b.left>=g.left-1&&b.right<=g.right+1};
             const controls=[...root.querySelectorAll('button')].filter(visible);
             const secondary=[...root.querySelectorAll('.guide-next,.guide-replay,#look-mode,.guide-steps button')].filter(visible);
             const copyText=[...chapter.querySelectorAll('.guide-copy p:not(.guide-index)')].filter(visible);
             const note=root.querySelector('.guide-note');
             const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number);
             const luminance=value=>rgb(value).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
             const background=luminance(getComputedStyle(root).backgroundColor);
             const contrast=e=>{const fg=luminance(getComputedStyle(e).color);return (Math.max(fg,background)+.05)/(Math.min(fg,background)+.05)};
             return {height:g.height,within:g.left>=0&&g.top>=0&&g.right<=innerWidth+1&&g.bottom<=innerHeight+1,
               exit:cta.top>=g.top&&cta.bottom<=g.bottom+1&&cta.height>=48,
               overlap:v.left<copy.right-1&&v.right>copy.left+1&&v.top<copy.bottom-1&&v.bottom>copy.top+1,
               horizontalOverflow:Math.max(root.scrollWidth-root.clientWidth,chapter.scrollWidth-chapter.clientWidth),
               outerScroll:root.scrollHeight-root.clientHeight,
               chapterScroll:chapter.scrollHeight-chapter.clientHeight,
               controlsFit:controls.every(within)&&within(note),minimumHit:Math.min(...controls.map(e=>e.getBoundingClientRect().height)),
               minSecondary:Math.min(...secondary.map(size)),minCopy:Math.min(...copyText.map(size)),noteSize:size(note),
               minContrast:Math.min(...[note,...copyText,...secondary.filter(e=>!e.disabled)].map(contrast))};
           });
           assert(m.within&&m.exit&&!m.overlap&&m.horizontalOverflow<=1&&m.outerScroll<=1,label+' chapter '+i+' '+JSON.stringify(m));
           assert(m.controlsFit&&m.minimumHit>=48&&m.minSecondary>=12&&m.minCopy>=12&&m.noteSize>=12&&m.minContrast>=4.5,label+' legibility '+i+' '+JSON.stringify(m));
           if(['320x568','390x844','1100x760','844x390'].includes(label))assert(m.chapterScroll<=1,label+' supporting instructions require scrolling '+i+' '+JSON.stringify(m));
           heights.push(m.height);
           if((label==='1100x760'&&i===0)||(label==='390x844'&&i===3)||(label==='568x320'&&i===1)||(label==='320x568'&&i===0)||(label==='844x390'&&i===0)){
             const shot=await page.locator('#guide').screenshot({type:'jpeg',quality:82});
             console.log('VISUAL_GUIDE_FIXTURE_'+label+'_'+i+':'+shot.toString('base64'));
             const frame=await page.locator('#guide').evaluate(e=>{
               const chapter=e.querySelector('[data-guide-chapter]:not([hidden])'),rect=chapter.getBoundingClientRect();
               const font=s=>{const x=e.querySelector(s);return x?getComputedStyle(x).fontSize:null};
               return {chapterHeight:rect.height,chapterScroll:chapter.scrollHeight-chapter.clientHeight,note:font('.guide-note'),secondary:font('[data-guide-next]'),trackpad:font('#look-mode')};
             });
             console.log('GUIDE_LEGIBILITY_'+(touch?'TOUCH':'DESKTOP')+'_'+label+'_'+i+':'+JSON.stringify(frame));
           }
         }
         assert(Math.max(...heights)-Math.min(...heights)<=1,label+' popup shifts between chapters');
         await page.locator('[data-guide-step="3"]').focus();await page.keyboard.press('Home');
         assert.equal(await page.locator('#guide').getAttribute('data-chapter'),'look');
         await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#guide').getAttribute('data-chapter'),'move');
         await page.keyboard.press('End');
         assert.equal(await page.locator('[data-guide-next]').textContent(),'Fertig');
         await page.locator('[data-guide-next]').click();
         assert(await page.locator('#guide').isHidden());
         await page.locator('#help').click();
         await page.keyboard.press('Escape');assert(await page.locator('#guide').isHidden());
         assert.equal(await page.evaluate(()=>document.activeElement.id),'help');
         assert.equal(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).length),0);
         await page.locator('#help').click();assert.equal(await page.locator('#guide').getAttribute('data-chapter'),'look');
         if(touch)assert(await page.locator('#look-mode').isHidden());
         else{await page.locator('#look-mode').click();assert.equal(await page.locator('#look-mode').getAttribute('aria-pressed'),'true')}
         assert.equal(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).length),0);
         await page.locator('#start').click();assert(await page.locator('#guide').isHidden());
         assert.deepEqual(errors,[]);
       }
     }finally{await context.close()}
   }
   const context=await browser.newContext({viewport:{width:1100,height:760}});
   try{
     const page=await context.newPage();await page.setContent(fixture);
     await page.waitForFunction(()=>document.querySelector('#guide').dataset.open==='true');
     for(const [ms,lock,cursor] of [[0,0,1],[1600,1,0],[3700,0,1]]){
       const phase=await page.locator('#guide').evaluate((e,ms)=>{
         for(const a of e.getAnimations({subtree:true})){a.pause();const duration=a.effect.getTiming().duration;a.currentTime=duration===4000?ms:duration}
         return ['.guide-look-lock','.guide-look-cursor'].map(s=>Number(getComputedStyle(e.querySelector(s)).opacity));
       },ms);
       assert.deepEqual(phase,[lock,cursor],'hold/release demonstration phase '+ms);
       const shot=await page.locator('#guide').screenshot({type:'jpeg',quality:82});
       console.log('VISUAL_GUIDE_MOUSE_'+ms+':'+shot.toString('base64'));
     }
     await page.locator('[data-guide-replay]').click();
     assert(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).some(a=>a.playState==='running')));
     await page.locator('#guide-dismiss').click();
     assert.equal(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).length),0);
   }finally{await context.close()}
   const forced=await browser.newContext({viewport:{width:390,height:844},forcedColors:'active',reducedMotion:'reduce'});
   try{const page=await forced.newPage();await page.setContent(fixture);await page.waitForFunction(()=>document.querySelector('#guide').dataset.open==='true');assert(await page.locator('#start').isVisible());assert.equal(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).length),0)}finally{await forced.close()}
 }finally{await browser.close()}
});

test('round four tutorial describes automatic look, release, alternatives and bounded fallback',()=>{
 assert.match(html,/WASD halten:<\/strong> gehen und automatisch mit der Maus umsehen/);
 assert.match(html,/Alle loslassen: Zeiger zurück/);
 assert.match(html,/rechte Maustaste ziehen oder <kbd>M<\/kbd> für freie Maus/);
 assert.match(html,/<kbd>Esc<\/kbd> stoppt/);
 assert.match(html,/Ohne Mausfreigabe: nur verfügbarer Zeigerweg/);
 assert.match(html,/Loslassen, dann Boden anklicken/);
 assert.match(html,/Zweimal tippen: schneller gehen/);
 for(const name of GUIDE_CHAPTERS)assert.match(html,new RegExp('aria-controls="guide-chapter-'+name+'"'));
 assert.match(css,/guide-v44-auto-pan/);assert.match(css,/guide-v44-release/);
});


/* Full gallery acceptance in an isolated temporary build. No writes to the
 * repository's shared dist or changes to runtime/build/CI files. GitHub
 * acceptance runs this automatically; local QA: BESUDEN_GUIDE_WEBGL=1.
 * The existing deployment build need not install a browser.
 */
test('Chromium/WebGL: guide appears after Genesis, advances, closes and reopens in the real gallery',{timeout:180000},async t=>{
 if(!browserRequired){t.skip('Run in GitHub Actions or set BESUDEN_GUIDE_WEBGL=1 with installed Chromium');return}
 const {chromium}=await import('playwright');
 assert(existsSync(chromium.executablePath()),'Chromium must be installed for gallery guide acceptance');
 const sharp=(await import('sharp')).default;
 const repo=fileURLToPath(new URL('../',import.meta.url)),temp=await mkdtemp(join(tmpdir(),'besuden-guide-'));
 let browser,server;
 try{
   for(const name of ['assets','walk-v2','gallery-v2','node_modules','bilder-metadaten.json']){
     await symlink(join(repo,name),join(temp,name),name.endsWith('.json')?'file':'junction');
   }
   await promisify(execFile)(process.execPath,[join(repo,'walk-v2/build.mjs')],{cwd:temp,timeout:90000,maxBuffer:4*1024*1024});
   const root=resolve(temp,'dist'),mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml','.txt':'text/plain','.mp3':'audio/mpeg'};
   server=createServer(async(req,res)=>{try{
     const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
     const file=resolve(root,'.'+(raw==='/'?'/index.html':raw));
     if(!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error('Invalid path');
     res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});res.end(await readFile(file));
   }catch{res.writeHead(404);res.end('Not found')}});
   await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
   const url='http://127.0.0.1:'+server.address().port+'/?stats=1';
   browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
   for(const touch of [false,true]){
     const context=await browser.newContext({viewport:touch?{width:390,height:844}:{width:1100,height:760},deviceScaleFactor:1,isMobile:touch,hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'});
     try{
       const page=await context.newPage(),errors=[];
       page.on('pageerror',e=>errors.push(e.message));
       page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error|VALIDATE_STATUS|GL_INVALID/i.test(m.text()))errors.push(m.text())});
       page.setDefaultTimeout(15000);
       await page.addInitScript(()=>{
         window.__guideOpenedEarly=false;
         new MutationObserver(()=>{
           if(document.querySelector('#guide:not([hidden])')&&document.documentElement.dataset.intro!=='done')window.__guideOpenedEarly=true;
         }).observe(document,{subtree:true,attributes:true,childList:true,attributeFilter:['hidden','data-intro']});
       });
       await page.goto(url);
       await page.waitForFunction(()=>document.documentElement.dataset.intro==='done'&&document.querySelector('#guide').dataset.open==='true'&&document.querySelector('#stage canvas')&&document.querySelector('#stage').dataset.graphics,null,{timeout:45000});
       assert.equal(await page.evaluate(()=>window.__guideOpenedEarly),false,'guide opened before Genesis finished');
       assert.equal(await page.locator('#guide').getAttribute('data-chapter'),'look');
       const pose=()=>page.locator('#stage').evaluate(e=>[Number(e.dataset.x),Number(e.dataset.z),Number(e.dataset.yaw)]);
       const initial=await pose();
       assert(initial.every(Number.isFinite));
       if(!touch){
         await page.keyboard.down('w');await page.keyboard.down('Shift');await page.waitForTimeout(250);
         await page.keyboard.up('Shift');await page.keyboard.up('w');
         assert.deepEqual(await pose(),initial,'guide must not move the visitor');
       }
       if(touch){
         assert(await page.locator('#look-mode').isHidden());
         assert.equal(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).length),0);
       }
       const press=locator=>touch?locator.tap():locator.click();
       const capture=async(name)=>{
         // Finish only the entrance/chapter fade, preserving the demonstration phase.
         await page.locator('#guide').evaluate(e=>{for(const a of e.getAnimations({subtree:true}))if(a.animationName==='guide-v44-enter'||a.animationName==='guide-v44-chapter'||a.animationName==='guide-v44-legible-chapter')a.finish()});
         const stats=page.locator('#render-stats');
         const old=await stats.evaluate(e=>{const old={hidden:e.hidden,style:e.style.cssText};e.hidden=true;e.style.setProperty('display','none','important');return old});
         try{
           await page.waitForFunction(()=>document.querySelector('#render-stats').getClientRects().length===0);
           assert.equal(await stats.evaluate(e=>e.getClientRects().length),0,'diagnostic overlay must not contaminate visual evidence');
           const shot=await page.screenshot({type:'png',path:join(repo,'v44-guide-'+name.toLowerCase()+'.png'),style:'#render-stats{visibility:hidden!important}'});
           const jpeg=await sharp(shot).resize({width:800,withoutEnlargement:true}).jpeg({quality:76}).toBuffer();
           console.log('VISUAL_GUIDE_WEBGL_'+name+':'+jpeg.toString('base64'));
         }finally{await stats.evaluate((e,old)=>{e.style.cssText=old.style;e.hidden=old.hidden},old)}
       };
       if(!touch){
         // Capture the actual hold state without racing a four-second demo.
         await page.locator('#guide').evaluate(e=>{
           for(const a of e.getAnimations({subtree:true})){
             const d=a.effect.getTiming().duration;
             a.pause();a.currentTime=d===4000?1600:d;
           }
         });
       }
       await capture(touch?'MOBILE_LOOK':'DESKTOP_HOLD');
       if(touch){
         await page.setViewportSize({width:320,height:568});
         await capture('MOBILE_320_LOOK');
         await page.setViewportSize({width:390,height:844});
       }
       if(!touch)await press(page.locator('[data-guide-replay]'));
       for(let i=1;i<GUIDE_CHAPTERS.length;i++){
         await press(page.locator('[data-guide-next]'));
         assert.equal(await page.locator('#guide').getAttribute('data-chapter'),GUIDE_CHAPTERS[i]);
         assert.equal(await page.locator('[data-guide-chapter]:not([hidden])').count(),1);
         if(i===1&&!touch)await capture('DESKTOP_MOVE');
         if(i===2&&touch)await capture('MOBILE_FIND');
       }
       if(touch){
         await page.setViewportSize({width:844,height:390});
         await capture('LANDSCAPE_844_REST');
         await page.setViewportSize({width:568,height:320});
         const g=await page.locator('#guide').boundingBox(),b=await page.locator('#start').boundingBox();
         assert(g&&b&&g.y>=-1&&g.y+g.height<=321&&b.y+b.height<=g.y+g.height+1,'landscape enter action clipped');
         await capture('LANDSCAPE_REST');
       }
       await press(page.locator('[data-guide-next]'));
       assert(await page.locator('#guide').isHidden());
       assert.equal(await page.locator('#guide').evaluate(e=>e.getAnimations({subtree:true}).length),0);
       assert.deepEqual(await pose(),initial,'tutorial interaction moved the real scene');
       await press(page.locator('#help'));
       assert.equal(await page.locator('#guide').getAttribute('data-chapter'),'look');
       if(touch)await press(page.locator('#guide-dismiss'));
       else{await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'help')}
       assert(await page.locator('#guide').isHidden());
       if(!touch){
         const autoRuntime=await page.locator('#stage').evaluate(e=>Object.hasOwn(e.dataset,'mouseLook'));
         if(autoRuntime){
           const mode=()=>page.locator('#stage').getAttribute('data-mouse-look');
           assert.equal(await mode(),'off');
           await page.keyboard.down('w');
           await page.waitForFunction(()=>['locked','relative'].includes(document.querySelector('#stage').dataset.mouseLook));
           await page.keyboard.down('a');await page.keyboard.up('w');
           assert(['locked','relative'].includes(await mode()),'one held key still owns mouse look');
           await page.keyboard.up('a');
           await page.waitForFunction(()=>document.querySelector('#stage').dataset.mouseLook==='off');
           console.log('PASS integrated runtime: first WASD key enables look, last release restores pointer');
         }else console.log('Guide auto-look runtime gate pending integration: frozen worker baseline predates mouse-look-v44.mjs');
       }
       assert.deepEqual(errors,[]);
       console.log('PASS real gallery guide '+(touch?'touch/landscape':'desktop/keyboard'));
     }finally{await context.close()}
   }
 }finally{
   try{await browser?.close()}finally{
     if(server){server.closeAllConnections?.();await new Promise(ok=>server.close(ok))}
     await rm(temp,{recursive:true,force:true});
   }
 }
});
