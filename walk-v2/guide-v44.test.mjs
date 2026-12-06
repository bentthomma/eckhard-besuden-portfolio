import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {GUIDE_CHAPTERS,guideIndex} from './guide-v44.mjs';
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
test('Chromium: actual guide cascade is stable, reachable and reusable at thirteen input/viewport combinations',{timeout:90000},async t=>{
 const {chromium}=await import('playwright').catch(()=>({}));
 if(!chromium||!existsSync(chromium.executablePath())){
   if(process.env.CI) assert.fail('CI must install Playwright Chromium before guide acceptance');
   t.skip('Local Chromium unavailable; install the pinned Playwright browser');return;
 }
 const fixture=browserFixture(),browser=await chromium.launch({headless:true});
 try{
   for(const [touch,sizes] of [
     [false,[[1440,900],[1100,760],[800,600],[680,480],[320,480],[568,320]]],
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
             return {height:g.height,within:g.left>=0&&g.top>=0&&g.right<=innerWidth+1&&g.bottom<=innerHeight+1,
               exit:cta.top>=g.top&&cta.bottom<=g.bottom+1&&cta.height>=48,
               overlap:v.left<copy.right-1&&v.right>copy.left+1&&v.top<copy.bottom-1&&v.bottom>copy.top+1,
               horizontalOverflow:Math.max(root.scrollWidth-root.clientWidth,chapter.scrollWidth-chapter.clientWidth),
               outerScroll:root.scrollHeight-root.clientHeight};
           });
           assert(m.within&&m.exit&&!m.overlap&&m.horizontalOverflow<=1&&m.outerScroll<=1,label+' chapter '+i+' '+JSON.stringify(m));heights.push(m.height);
           if((label==='1100x760'&&i===0)||(label==='390x844'&&i===3)||(label==='568x320'&&i===1)){
             const shot=await page.locator('#guide').screenshot({type:'jpeg',quality:82});
             console.log('VISUAL_GUIDE_FIXTURE_'+label+'_'+i+':'+shot.toString('base64'));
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
