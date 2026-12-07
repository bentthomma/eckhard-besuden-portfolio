import test from 'node:test';
import assert from 'node:assert/strict';
import {DESTINATIONS,destinationPoint,bearing,compassProjection,guideRoute,layoutMarks,mountCompass,compassScale,rearBearing,destinationSubject,subjectInView,guidanceCue} from './simulation-compass.mjs';
import {ENTRANCE,center,dist,walkable,safeRoute,segmentClear,routeLength,alongRoute,cameraYaw} from './walk-core.mjs';

test('all six targets retain safe, actual rounded walking distances at desktop and mobile optics',()=>{
  assert.deepEqual(DESTINATIONS.map(d=>d.id),['center','random','new','water','collection','search']);
  for(const aspect of [.42,.56,1.6,2.2])for(const start of [ENTRANCE,center(0),center(1),center(2)])for(const d of DESTINATIONS){
    const goal=destinationPoint(d.id,55,aspect);
    assert(walkable(goal),d.id);
    const g=guideRoute(start,goal),route=safeRoute(start,goal);
    assert(g,d.id);
    assert(Math.abs(g.distance-routeLength(start,route))<1e-9);
    assert(g.distance>=dist(start,goal)-1e-8);
    assert(segmentClear(start,g.next),d.id);
    let previous=start;
    for(const point of g.route){assert(segmentClear(previous,point));previous=point}
  }
});
test('route guidance follows safe look-ahead and never points through the partition',()=>{
  const goal=destinationPoint('search'),g=guideRoute(ENTRANCE,goal);
  assert(g.distance>dist(ENTRANCE,goal));
  const candidate=alongRoute(ENTRANCE,g.route,.60);
  if(segmentClear(ENTRANCE,candidate))assert.deepEqual(g.next,candidate);
  const arrived=guideRoute(goal,goal);
  assert.equal(arrived.distance,0);
  assert.equal(guideRoute({x:0,z:1.15},goal),null);
});
test('projection and camera-relative direction are continuous across the yaw seam',()=>{
  const p={x:0,z:0},q={x:0,z:-1};
  assert.equal(compassProjection(-180),3);
  assert.equal(compassProjection(180),97);
  assert.equal(compassProjection(0),50);
  assert.equal(bearing(p,0,q),0);
  assert(Math.abs(bearing(p,Math.PI*2-.001,q)-bearing(p,-.001,q))<1e-8);
  assert.equal(bearing(p,0,{x:1,z:0}),90);
});
test('pixel packing prevents hit-area overlaps, preserves the true pin and prioritizes selection',()=>{
  const ids=DESTINATIONS.map(d=>d.id),widths=[44,62,44,81,96,60];
  for(const width of [296,366,440,624,1000])for(const active of ids)for(let yaw=-180;yaw<=180;yaw+=5){
    const items=ids.map((id,i)=>({id,angle:((yaw+i*23+540)%360)-180,width:widths[i],selected:id===active,wasVisible:i%2===0}));
    const result=layoutMarks(items,width),visible=[...result.values()].filter(x=>x.visible).sort((a,b)=>a.left-b.left);
    assert(result.get(active).visible);
    for(let i=0;i<visible.length;i++){
      const p=visible[i];assert(p.left>=-1e-8&&p.right<=width+1e-8);
      if(i)assert(p.left>=visible[i-1].right+6-1e-8);
    }
    for(const item of items){
      const p=result.get(item.id);
      assert(Math.abs(p.x+p.pinOffset-compassProjection(item.angle)*width/100)<1e-8);
    }
  }
});
test('edge arrows distinguish left and right; unreachable routes never invent a pin',()=>{
  const items=[{id:'a',angle:-179,width:90,selected:true},{id:'b',angle:-175,width:50},{id:'c',angle:null,width:44},{id:'d',angle:170,width:50}];
  const left=layoutMarks(items,300);
  assert(left.get('a').visible);assert.equal(left.get('a').edge,'left');
  assert(!left.get('b').visible);assert(!left.get('c').visible);assert(!left.get('d').visible);
  const right=layoutMarks(items.map(x=>({...x,selected:x.id==='d'})),300);
  assert(right.get('d').visible);assert.equal(right.get('d').edge,'right');
});

test('mounted HUD cycles through all six destinations, honors Genesis and navigates exactly once',()=>{
  // Deliberately small DOM contract double: this exercises the actual mount,
  // selection and request wiring without depending on a browser test runner.
  class Element {
    constructor(){this.children=[];this.dataset={};this.hidden=false;this.style={setProperty(){}};this.events={};this.textContent=''}
    addEventListener(name,fn){this.events[name]=fn}
    setAttribute(name,value){this[name]=value}
    append(child){this.children.push(child)}
    click(){this.events.click?.()}
    querySelector(name){if(name==='span')return this.span??={textContent:''};return this.nodes[name]}
    getBoundingClientRect(){return{width:Math.max(44,(this.span?.textContent.length||0)*7+14)}}
    focus(){doc.activeElement=this}
  }
  let genesis=true,requests=0;const navigations=[];
  const doc={documentElement:{classList:{contains:name=>name==='gallery-intro-running'&&genesis}},createElement:()=>new Element()};
  const root=new Element();root.ownerDocument=doc;
  root.nodes=Object.fromEntries(['compass-marks','compass-target','compass-heading','compass-prev','compass-next'].map(id=>['#'+id,new Element()]));
  const marks=root.nodes['#compass-marks'];marks.clientWidth=296;
  const compass=mountCompass(root,{request:()=>requests++,navigate:id=>navigations.push(id)});
  let time=0;const update=()=>compass.update(ENTRANCE,0,55,.48,time++);
  update();assert(root.inert);genesis=false;update();assert(!root.inert);
  const seen=new Set();
  for(let i=0;i<6;i++){
    update();const id=root.dataset.target;seen.add(id);
    const selected=marks.children.find(b=>b.dataset.destination===id);
    assert(!selected.hidden);assert.equal(selected['aria-pressed'],'true');
    assert(Number.isFinite(Number(root.dataset.distance)));
    root.nodes['#compass-next'].click();
  }
  assert.equal(seen.size,6);assert.equal(compass.active,'random');assert.equal(requests,6);
  update();root.nodes['#compass-target'].click();assert.deepEqual(navigations,['random']);
  root.nodes['#compass-prev'].click();update();assert.equal(compass.active,'center');
  marks.children.find(b=>b.dataset.destination==='center').click();
  assert.deepEqual(navigations,['random','center']);
});

test('angular ticks and destination projections share a single rail scale',()=>{
  for(const width of [296,366,740,1200])for(const degrees of [0,7,29.999,30,127,179,359.9]){
    const s=compassScale(width,degrees*Math.PI/180);
    const nearest=Math.floor(s.degrees/30)*30;
    const relative=nearest-s.degrees;
    const tick=width*.03+s.offset;
    assert(Math.abs(tick-width*compassProjection(relative)/100)<1e-8);
    assert(Math.abs(s.major-s.minor*3)<1e-8);
  }
  assert.equal(compassProjection(-95),3);
  assert.equal(compassProjection(95),97);
  assert.equal(compassProjection(90),50+90*94/190);
});
test('selected rear arrow keeps a stable side at the antipode only',()=>{
  const start=rearBearing(179,0),cross=rearBearing(-179.5,start.side);
  assert.equal(cross.side,1);assert.equal(cross.angle,179.5);
  assert.deepEqual(rearBearing(-177,cross.side),{angle:-177,side:-1});
  assert.deepEqual(rearBearing(null,-1),{angle:null,side:0});
});

test('Chromium: actual compass markup, six target clicks, contrast fixtures and responsive geometry', {timeout:60000}, async t=>{
  const {readFile}=await import('node:fs/promises');
  let chromium,browser;
  try{
    ({chromium}=await import('playwright'));
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  }catch(error){
    if(process.env.CI)throw error;
    t.skip('Chromium unavailable locally: '+error.message.split('\n')[0]);return;
  }
  t.after(()=>browser.close());
  const root=new URL('./',import.meta.url);
  const index=await readFile(new URL('index.html',root),'utf8');
  const start=index.indexOf('<header class="top">'),end=index.indexOf('</header>',start);
  assert(start>=0&&end>start,'existing header contract');
  const header=index.slice(start,end+9);
  const cssFiles=['walk.css','gallery-nav.css','identity-v44.css','compass-v44.css'];
  const moduleFiles=['simulation-compass.mjs','walk-core.mjs','wall-model.mjs','manual-motion.mjs'];
  const fixtures=new Map();
  for(const name of [...cssFiles,...moduleFiles])fixtures.set('/'+name,await readFile(new URL(name,root),'utf8'));
  // The integration branch shares camera presets via view-v44. Serve its
  // real source when present; workers retain their frozen baseline imports.
  try{fixtures.set('/view-v44.mjs',await readFile(new URL('view-v44.mjs',root),'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
  // Use the actual project typeface when available. No network or third-party assets.
  for(const name of ['ApfelGrotezk-Regular.woff2','OrticaLinear-Light.woff2']){
    const path='/assets/fonts/collletttivo/'+name;
    try{fixtures.set(path,await readFile(new URL('..'+path,root)))}catch{}
  }
  const artPath='/assets/bilder/schluesselwerke/Bild2-2020Seehasgrossultramarinblau.jpg';
  fixtures.set(artPath,await readFile(new URL('..'+artPath,root)));
  const background='linear-gradient(90deg,#ece9e0 0 50%,#232820 50% 100%)';
  const html='<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+cssFiles.map(x=>'<link rel="stylesheet" href="/'+x+'">').join('')+'</head><body><main id="museum"><div id="stage" style="background:'+background+'"></div>'+header+'</main></body></html>';
  const errors=[];
  for(const width of [1100,820,412,390,320]){
    const page=await browser.newPage({viewport:{width,height:width===1100?520:width===820?380:width===412?824:580},deviceScaleFactor:1,hasTouch:width<800,reducedMotion:'reduce'});
    try{
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.hostname!=='compass.test')return route.abort();
        const path=url.pathname;
        if(path==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
        const data=fixtures.get(path);
        if(data===undefined)return route.fulfill({status:404,body:'Not found'});
        return route.fulfill({contentType:path.endsWith('.css')?'text/css':path.endsWith('.mjs')?'text/javascript':path.endsWith('.jpg')?'image/jpeg':'font/woff2',body:data});
      });
      await page.goto('http://compass.test/');
      await page.evaluate(async()=>{
        const {mountCompass}=await import('/simulation-compass.mjs');
        const root=document.querySelector('#simulation-compass');
        await document.fonts.ready;
        const state={yaw:0,navigations:[],position:{x:0,z:8.55},context:{}};
        const update=()=>compass.update(state.position,state.yaw,55,innerWidth/innerHeight,performance.now(),state.context);
        const compass=mountCompass(root,{navigate:id=>state.navigations.push(id),request:()=>update()});
        window.compassFixture={state,update,compass};
        update();
      });
      await page.evaluate(()=>window.compassFixture.update());
      const hud=page.locator('#simulation-compass');
      const geometry=await hud.evaluate(e=>{
        const bounds=el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
        const b=bounds(e),brand=bounds(document.querySelector('.brand')),help=bounds(document.querySelector('#help'));
        return{b,brand,help,background:getComputedStyle(e).backgroundColor};
      });
      assert.equal(geometry.background,'rgba(0, 0, 0, 0)');
      assert(geometry.b.x>=0&&geometry.b.right<=width+.5);
      if(width>800){
        assert(geometry.b.x>geometry.brand.right&&geometry.b.right<geometry.help.x);
        assert(geometry.b.width>width*.60);
      }else assert(geometry.b.y>=Math.max(geometry.brand.bottom,geometry.help.bottom));
      // CO-P05: each desktop caption has its own row above the compass
      // scale. Check actual button/text geometry, not merely CSS declarations.
      // Portrait retains the original stack; no overlapping hit targets.
      const captionGeometry=()=>hud.evaluate(e=>{
        const rect=node=>{const r=node.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
        const readout=e.querySelector('#compass-target'),range=document.createRange();
        range.selectNodeContents(readout);
        return{caption:rect(range),selection:rect(e.querySelector('.compass-selection')),
          belt:rect(e.querySelector('.compass-belt')),marks:rect(e.querySelector('#compass-marks')),
          controls:[...e.querySelectorAll('.compass-selection button')].map(rect),
          header:[rect(document.querySelector('.brand')),rect(document.querySelector('#help'))]};
      });
      const assertCaptionRows=(layout,w)=>{
        assert(layout.controls.every(b=>b.height>=44&&b.width>=44),JSON.stringify(layout));
        const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
        for(const button of layout.controls){
          assert(!overlap(button,layout.marks),JSON.stringify({w,layout}));
          for(const brand of layout.header)assert(!overlap(button,brand),JSON.stringify({w,layout}));
        }
        if(w>800){
          assert(layout.selection.bottom<=layout.belt.top+.5,JSON.stringify(layout));
          // Conservative desktop exclusion bands based on the 1100x760
          // R4 captures: wall title near y=100 (seat), y=115 (Random),
          // Search Wall title at the very top and painted surface y>=115.
          // This is a DOM layout fixture, not a substitute for actual
          // WebGL screenshots or a claim of arbitrary-scene occlusion.
          assert(layout.caption.top>=17&&layout.caption.bottom<=90,JSON.stringify(layout));
        }else assert(layout.selection.top>=layout.belt.bottom-.5,JSON.stringify(layout));
      };
      const baselineCaption=await captionGeometry();
      assertCaptionRows(baselineCaption,width);
      const seen=new Set();
      for(let i=0;i<6;i++){
        const id=await hud.getAttribute('data-target');seen.add(id);
        const selected=hud.locator('[data-destination="'+id+'"]');
        assert(await selected.isVisible());
        assert.equal(await selected.getAttribute('aria-pressed'),'true');
        const hitAreas=await hud.locator('.compass-mark:visible').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,right:r.right,height:r.height,width:r.width}}).sort((a,b)=>a.x-b.x));
        for(let j=0;j<hitAreas.length;j++){
          const box=hitAreas[j];
          assert(box.width>=44&&box.height>=44);
          assert(box.x>=geometry.b.x-.5&&box.right<=geometry.b.right+.5);
          if(j)assert(box.x>=hitAreas[j-1].right+5.5);
        }
        const activate=width<800?'tap':'click';
        await hud.locator('#compass-target')[activate]();
        await hud.locator('#compass-next')[activate]();
      }
      assert.equal(seen.size,6);
      assert.deepEqual(await page.evaluate(()=>window.compassFixture.state.navigations),['random','new','water','collection','search','center']);
      assert.equal(await hud.getAttribute('data-target'),'random');
      await hud.locator('[data-destination="random"]')[width<800?'tap':'click']();
      assert.equal(await page.evaluate(()=>window.compassFixture.state.navigations.at(-1)),'random');
      await page.locator('#compass-prev').focus();
      await page.keyboard.press('Enter');
      assert.equal(await hud.getAttribute('data-target'),'center');
      await page.locator('#compass-next').click();
      assert.equal(await hud.getAttribute('data-target'),'random','next after keyboard previous');
      await hud.locator('#compass-target').focus();
      await page.evaluate(()=>{window.compassArrowLeaks=0;window.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow'))window.compassArrowLeaks++})});
      await page.keyboard.press('ArrowRight');
      assert.equal(await hud.getAttribute('data-target'),'new');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await hud.getAttribute('data-target'),'random');
      assert.equal(await page.evaluate(()=>window.compassArrowLeaks),0);
      await page.evaluate(()=>{
        document.documentElement.classList.add('gallery-intro-running');
        window.compassFixture.update();
      });
      assert(await hud.evaluate(e=>e.inert));
      assert.equal(await hud.evaluate(e=>getComputedStyle(e).visibility),'hidden');
      await page.evaluate(()=>{
        document.documentElement.classList.remove('gallery-intro-running');
        window.compassFixture.update();
      });
      assert.equal(await hud.evaluate(e=>e.inert),false);
      assert.equal(await hud.evaluate(e=>getComputedStyle(e).visibility),'visible');
      assert.equal(await hud.getAttribute('data-target'),'random','selection survives Genesis');
      const markState=()=>hud.evaluate(e=>{const b=e.querySelector('[data-destination="random"]'),r=b.getBoundingClientRect(),s=getComputedStyle(b);return{target:e.dataset.target,bearing:e.dataset.bearing,distance:e.dataset.distance,hidden:b.hidden,active:b.dataset.active,display:s.display,visibility:s.visibility,opacity:s.opacity,rect:{x:r.x,y:r.y,width:r.width,height:r.height},html:document.documentElement.className}});
      for(const yaw of [Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2-.001]){
        await page.evaluate(y=>{window.compassFixture.state.yaw=y;window.compassFixture.update()},yaw);
        const actual=await markState();
        assert.equal(actual.target,'random',JSON.stringify({width,yaw,actual}));
        assert(await hud.locator('[data-destination="random"]').isVisible(),JSON.stringify({width,yaw,actual}));
        const intervals=await hud.locator('.compass-mark:visible').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return{x:r.x,right:r.right}}).sort((a,b)=>a.x-b.x));
        for(let j=1;j<intervals.length;j++)assert(intervals[j].x>=intervals[j-1].right+5.5,JSON.stringify({width,yaw,intervals}));
      }
      await page.evaluate(()=>{document.activeElement?.blur();window.compassFixture.state.yaw=0;window.compassFixture.update()});
      console.log('VISUAL_COMPASS_'+width+':'+(await page.screenshot({type:'jpeg',quality:78})).toString('base64'));
      await page.evaluate(async()=>{
        const {destinationSubject}=await import('/simulation-compass.mjs');
        const {cameraYaw}=await import('/walk-core.mjs');
        const fixture=window.compassFixture,subject=destinationSubject('random');
        fixture.state.position={x:.4,z:6.2};
        fixture.state.yaw=cameraYaw(fixture.state.position,subject);
        fixture.state.context={pitch:0,target:{id:'random',point:{x:.4,z:7.1},subject}};
        fixture.update();
      });
      assert.equal(await hud.getAttribute('data-guide-mode'),'exhibit');
      assert(Math.abs(Number(await hud.getAttribute('data-bearing')))>150);
      assert(Math.abs(Number(await hud.getAttribute('data-display-bearing')))<.01);
      assert(Math.abs(Number(await hud.getAttribute('data-distance'))-.9)<.01);
      assert.equal(await hud.locator('#compass-target').textContent(),'Random · Blickpunkt 1 m');
      assert.equal(await hud.locator('[data-destination="random"] span').isVisible(),false);
      // Arrival and exhibit mode must not move the navigation row. At the
      // actual R4 desktop aspect, verify all six readout lengths and the
      // projected title-clearance band. Keep the previous fixture sizes.
      const exhibitCaption=await captionGeometry();assertCaptionRows(exhibitCaption,width);
      assert(Math.abs(exhibitCaption.selection.top-baselineCaption.selection.top)<.5);
      if(width===1100){
        await page.setViewportSize({width:1100,height:760});
        const captures=[];
        for(const id of ['random','search']){
          await page.evaluate(async id=>{
            const {destinationPoint,destinationSubject}=await import('/simulation-compass.mjs');
            const {cameraYaw}=await import('/walk-core.mjs');
            const f=window.compassFixture,subject=destinationSubject(id);
            const point=destinationPoint(id,55,innerWidth/innerHeight);
            f.state.position=point;f.state.yaw=cameraYaw(point,subject);
            f.state.context={target:{id,point,subject},viewFov:55};f.compass.select(id);f.update();
          },id);
          const layout=await captionGeometry();assertCaptionRows(layout,width);
          assert(Number(await hud.getAttribute('data-distance'))<.02);
          assert.equal(await hud.locator('#compass-target').textContent(),id==='random'?'Random · Hier':'Search Wall · Hier');
          captures.push({id,caption:layout.caption,selection:layout.selection,belt:layout.belt});
        }
        console.log('COMPASS_CAPTION_LAYOUT:'+JSON.stringify({width:1100,height:760,captures}));
        await page.setViewportSize({width:1100,height:520});
        await page.evaluate(async()=>{
          const {destinationSubject}=await import('/simulation-compass.mjs');
          const {cameraYaw}=await import('/walk-core.mjs');
          const f=window.compassFixture,subject=destinationSubject('random');
          f.state.position={x:.4,z:6.2};f.state.yaw=cameraYaw(f.state.position,subject);
          f.state.context={pitch:0,target:{id:'random',point:{x:.4,z:7.1},subject}};
          f.compass.select('random');f.update();
        });
      }else console.log('COMPASS_CAPTION_LAYOUT:'+JSON.stringify({width,caption:exhibitCaption.caption,selection:exhibitCaption.selection,belt:exhibitCaption.belt}));

      if(width===1100||width===412){
        // Actual original artwork, used only as a high-frequency contrast
        // fixture. This is not a fake WebGL gallery screenshot.
        await page.evaluate(async path=>{
          const img=new Image();img.src=path;await img.decode();
          const stage=document.querySelector('#stage');
          stage.style.backgroundImage='url("'+path+'")';
          stage.style.backgroundSize='cover';stage.style.backgroundPosition='center';
        },artPath);
        // GitHub truncates individual lines at 64 KiB. Crop the actual HUD area
        // so the complete original-art contrast capture remains inspectable.
        console.log('VISUAL_COMPASS_ART_'+width+':'+(await page.screenshot({type:'jpeg',quality:72,clip:{x:0,y:0,width,height:Math.min(220,width===1100?520:824)}})).toString('base64'));
        await page.locator('#stage').evaluate((stage,bg)=>{stage.style.background=bg},background);
      }
      console.log('VISUAL_COMPASS_EXHIBIT_'+width+':'+(await page.screenshot({type:'jpeg',quality:78})).toString('base64'));
      await page.evaluate(()=>{const f=window.compassFixture;f.state.yaw+=Math.PI;f.update()});
      assert.equal(await hud.getAttribute('data-guide-mode'),'route');
      await page.evaluate(()=>{const f=window.compassFixture;f.state.position={x:0,z:8.55};f.state.context={};f.state.yaw=0;f.update()});
      if(width===1100){
        // The same camera input path the gallery uses: actual collision-safe
        // WASD integration plus the camera's critically damped angular step.
        // The test injects camera samples; native pointer lock is tested by
        // the shared integration harness, not acquired by this component.
        const result=await page.evaluate(async()=>{
          const {manualStep}=await import('/manual-motion.mjs');
          const {angularStep,segmentClear,wrapAngle,walkable}=await import('/walk-core.mjs');
          const f=window.compassFixture,root=document.querySelector('#simulation-compass');
          const stage=document.querySelector('#stage'),target=document.querySelector('#compass-target');
          stage.dataset.mouseLook='relative';target.focus();
          const keys=new Set(['KeyW','KeyD']);
          let v={x:0,z:0},yaw=0,velocity=0,goalYaw=0,maxError=0,minGap=Infinity,visible=0;
          const counts={nav:f.state.navigations.length,selection:root.dataset.target};
          target.click();document.querySelector('#compass-next').click();
          if(f.state.navigations.length!==counts.nav||root.dataset.target!==counts.selection)throw Error('HUD activated during free look');
          const arrow=new KeyboardEvent('keydown',{key:'ArrowRight',code:'ArrowRight',bubbles:true,cancelable:true});
          target.dispatchEvent(arrow);if(arrow.defaultPrevented||root.dataset.target!==counts.selection)throw Error('HUD intercepted camera keys');
          for(let i=0;i<360;i++){
            goalYaw+=.045;
            const a=angularStep(yaw,goalYaw,velocity,1/60,{response:.095,maxRate:6.4});
            yaw=a.value;velocity=a.velocity;
            const old=f.state.position,step=manualStep(old,v,keys,yaw,1/60);
            if(!walkable(step.position)||!segmentClear(old,step.position))throw Error('movement fixture invalid');
            v=step.velocity;f.state.position=step.position;f.state.yaw=yaw;
            f.state.context={pitch:.12*Math.sin(i/25),lookActive:true};
            f.update();
            const active=root.querySelector('[data-active="true"]');
            if(active.hidden||getComputedStyle(active).visibility!=='visible')throw Error('active target vanished at frame '+i);
            visible++;
            const marks=root.querySelector('#compass-marks'),rail=marks.getBoundingClientRect();
            const pin=active.querySelector('i').getBoundingClientRect();
            const expected=rail.left+rail.width*(50+Math.max(-95,Math.min(95,Number(root.dataset.displayBearing)))*94/190)/100;
            maxError=Math.max(maxError,Math.abs(pin.left+pin.width/2-expected));
            const boxes=[...marks.querySelectorAll('button:not([hidden])')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.x-b.x);
            for(let j=1;j<boxes.length;j++)minGap=Math.min(minGap,boxes[j].x-boxes[j-1].right);
          }
          const observer=new MutationObserver(()=>{});
          observer.observe(root,{subtree:true,attributes:true,childList:true,characterData:true});
          for(let i=0;i<60;i++)f.update();
          const idleWrites=observer.takeRecords().length;observer.disconnect();
          stage.dataset.mouseLook='off';f.state.context={};f.update();
          document.querySelector('#compass-next').click();
          if(root.dataset.target===counts.selection)throw Error('HUD did not restore selection after free look');
          f.compass.select('random');
          return{visible,maxError,minGap,idleWrites,yaw};
        });
        assert.equal(result.visible,360);
        assert(result.maxError<.2,JSON.stringify(result));
        assert(result.minGap>=5.5,JSON.stringify(result));
        assert.equal(result.idleWrites,0,JSON.stringify(result));
        assert(result.yaw>Math.PI*4,JSON.stringify(result));
        console.log('COMPASS_MOTION_METRICS:'+JSON.stringify(result));
        // Repeat rapid camera rotation with every destination selected, both
        // along a moving path and across the antipode. No native lock request
        // is made here; that belongs to the full integration browser test.
        const all=await page.evaluate(async()=>{
          const {DESTINATIONS,compassProjection}=await import('/simulation-compass.mjs');
          const {manualStep}=await import('/manual-motion.mjs');
          const {angularStep,segmentClear,walkable}=await import('/walk-core.mjs');
          const f=window.compassFixture,root=document.querySelector('#simulation-compass');
          const stage=document.querySelector('#stage'),readout=document.querySelector('#compass-target');
          let samples=0,maxError=0,minGap=Infinity;
          const targets=[];
          for(const d of DESTINATIONS){
            stage.dataset.mouseLook='off';f.state.context={};f.state.position={x:0,z:8.55};f.state.yaw=0;
            f.compass.select(d.id);f.update();
            targets.push(root.dataset.target);
            let velocity={x:0,z:0},yaw=0,yawVelocity=0,goalYaw=0;
            const keys=new Set(['KeyW','KeyD','ShiftLeft']);
            stage.dataset.mouseLook='relative';
            for(let i=0;i<144;i++){
              goalYaw+=.07;
              const a=angularStep(yaw,goalYaw,yawVelocity,1/60,{response:.095,maxRate:6.4});
              yaw=a.value;yawVelocity=a.velocity;
              const old=f.state.position,step=manualStep(old,velocity,keys,yaw,1/60);
              if(!walkable(step.position)||!segmentClear(old,step.position))throw Error('unsafe sample');
              velocity=step.velocity;f.state.position=step.position;f.state.yaw=yaw;
              f.state.context={pitch:.25*Math.sin(i/18),lookActive:true};f.update();
              const active=root.querySelector('[data-active="true"]');
              if(active.hidden||root.dataset.target!==d.id||active.getAttribute('aria-disabled')!=='true'||getComputedStyle(active).visibility!=='visible')throw Error('missing selected cue '+d.id+' at '+i);
              if(root.dataset.distance==='')throw Error('missing route distance '+d.id);
              const rail=root.querySelector('#compass-marks').getBoundingClientRect(),pin=active.querySelector('i').getBoundingClientRect();
              const expected=rail.left+rail.width*compassProjection(Number(root.dataset.displayBearing))/100;
              maxError=Math.max(maxError,Math.abs(pin.left+pin.width/2-expected));
              const boxes=[...root.querySelectorAll('.compass-mark:not([hidden])')].map(e=>e.getBoundingClientRect()).sort((a,b)=>a.x-b.x);
              for(let j=1;j<boxes.length;j++)minGap=Math.min(minGap,boxes[j].x-boxes[j-1].right);
              samples++;
            }
          }
          stage.dataset.mouseLook='off';f.state.context={};f.state.position={x:0,z:8.55};f.state.yaw=0;f.compass.select('random');f.update();
          if(readout.getAttribute('aria-disabled')!=='false')throw Error('readout did not become available');
          const other=root.querySelector('.compass-mark[data-active="false"]:not([hidden])');
          if(!other)throw Error('no alternate focus target');
          other.focus();stage.dataset.mouseLook='relative';f.state.context={lookActive:true};
          // Rotate until that particular nonselected label leaves the belt.
          for(let i=1;i<=24&&!other.hidden;i++){f.state.yaw=i*Math.PI/12;f.update()}
          if(!other.hidden||document.activeElement!==readout)throw Error('lost focus during rotation');
          stage.dataset.mouseLook='off';f.state.context={};f.update();
          if(document.activeElement!==readout||readout.getAttribute('aria-disabled')!=='false')throw Error('lost focus after release');
          return{targets,samples,maxError,minGap};
        });
        assert.deepEqual(all.targets,['center','random','new','water','collection','search']);
        assert.equal(all.samples,864);
        assert(all.maxError<.2,JSON.stringify(all));assert(all.minGap>=5.5,JSON.stringify(all));
        console.log('COMPASS_ALL_TARGETS_MOTION:'+JSON.stringify(all));
        // Resize the same mounted HUD instead of relying on clean page loads.
        await page.setViewportSize({width:360,height:620});
        await page.waitForFunction(()=>document.querySelector('#simulation-compass').getBoundingClientRect().width<360);
        const resized=await hud.boundingBox();assert(resized.x>=0&&resized.x+resized.width<=360);
        await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
        assert.equal(await hud.locator('#compass-prev').evaluate(e=>getComputedStyle(e).fontSize),'24px');
        assert.equal(await hud.locator('.compass-needle').evaluate(e=>getComputedStyle(e).forcedColorAdjust),'none');
      }
    }finally{await page.close()}
  }
  assert.deepEqual(errors,[]);
});

test('near an exhibit, frame the actual subject instead of a viewpoint behind the visitor',()=>{
  const p={x:.4,z:6.2},subject=destinationSubject('random'),yaw=cameraYaw(p,subject);
  const goal={x:.4,z:7.1},g=guideRoute(p,goal);
  assert(g&&g.distance>.45&&g.distance<2.5);
  assert(subjectInView(p,yaw,67,.5,subject));
  const cue=guidanceCue(p,yaw,67,.5,g,subject);
  assert.equal(cue.mode,'exhibit');
  assert(Math.abs(cue.angle)<1e-6);
  assert(Math.abs(cue.routeBearing)>150);
  assert.equal(g.distance,routeLength(p,g.route));
  assert.equal(guidanceCue(p,yaw+Math.PI,67,.5,g,subject).mode,'route');
  assert.equal(guidanceCue(p,yaw,67,.5,g,subject,{pitch:1.2}).mode,'route');
  assert.equal(guidanceCue(p,yaw,67,.5,g,{...subject,nz:-1}).mode,'route');
  const behindWall={x:0,z:-.6,y:1.8};
  assert(!subjectInView(p,cameraYaw(p,behindWall),67,.5,behindWall));
  const arrived=guideRoute(p,p);
  assert.equal(guidanceCue(p,yaw,67,.5,arrived,subject).mode,'exhibit');
  assert.equal(guidanceCue(p,yaw+Math.PI,67,.5,arrived,subject).mode,'arrival');
  assert.equal(guidanceCue(p,yaw,67,.5,null,subject).mode,'unavailable');
});
