import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {resolveTheme,THEME_KEY,waveGeometry,THEME_WAVE} from './components/theme.mjs';
const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),css=await readFile(new URL('./components/theme.css',import.meta.url),'utf8'),js=await readFile(new URL('./gallery.js',import.meta.url),'utf8'),paint=await readFile(new URL('./components/paint-splats.mjs',import.meta.url),'utf8');
function luma(s){return [0,2,4].map(i=>parseInt(s.slice(i+1,i+3),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);}
function contrast(a,b){return (Math.max(luma(a),luma(b))+.05)/(Math.min(luma(a),luma(b))+.05);}
test('room preference is explicit, persisted locally and applied before stylesheets',()=>{assert.equal(THEME_KEY,'besuden-gallery-theme');assert.equal(resolveTheme('dark'),'dark');for(const x of ['light','auto',null,'invalid'])assert.equal(resolveTheme(x),'light');assert.ok(html.indexOf('galleryRoot.dataset.theme=')<html.indexOf('<link rel="stylesheet"'));assert.match(html,/localStorage.getItem\("besuden-gallery-theme"\)/);assert.match(js,/mountTheme\(\{reduced\}\)/);});
test('two equal accessible appearance targets stay inside existing navigation',()=>{assert.match(html,/id="theme-settings"/);assert.match(html,/data-gallery-theme="light"/);assert.match(html,/data-gallery-theme="dark"/);assert.match(css,/#theme-settings button\{width:48px;height:48px;min-width:48px;min-height:48px/);assert.match(js,/dockMenu.append\(\$\('#theme-settings'\)\)/);});
test('dark room has differentiated surfaces and readable ink, unchanged art and themed opening cover',()=>{for(const bg of ['#080a0e','#121820','#10151c','#263341']){assert.ok(contrast('#f1f2f5',bg)>=4.5);assert.ok(contrast('#aab3bf',bg)>=4.5);}assert.ok(contrast('#0b1017','#e6edf6')>=4.5);assert.match(css,/--paper:#080a0e;--wall-color:#080a0e/);assert.match(css,/#canvas-cutout\{background:var\(--wall-color\)/);assert.match(paint,/ctx.fillStyle=wallColor;ctx.globalAlpha=paperOpacity/);assert.doesNotMatch(css,/world-art img\{[^}]*filter:/);assert.match(css,/\.zoom-frame\.zoomed img\{box-shadow:none\}/);});
test('dark styles include the full gallery chrome, detail, guide, calendar and contact rather than a page inversion',()=>{for(const target of ['#detail .detail-scrim','#gallery-guide .guide-panel','#language.language-switch','.gallery-controls','.contact-fields input','.public-event-row','.gallery-dock.continuous-dock .dock-surface','.site-journey-veil'])assert.ok(css.includes(target),target);assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/forced-colors:active/);assert.doesNotMatch(css,/body\{[^}]*filter:invert/);});

test('water front originates at the actual pressed control and covers all four viewport corners',()=>{
 for(const [w,h] of [[320,568],[390,844],[1440,900],[2560,1080]]){
  for(const rect of [{left:12,top:12,width:48,height:48},{left:w/2,top:h-72,width:48,height:48}]){
   const g=waveGeometry(rect,w,h);assert.equal(g.x,rect.left+24);assert.equal(g.y,rect.top+24);
   for(const x of [0,w])for(const y of [0,h])assert.ok(g.radius-g.feather>=Math.hypot(x-g.x,y-g.y));
  }
 }
 assert.equal(THEME_WAVE.duration,1480);
});
test('one same-document root ripple with a feathered edge, not navigation or reload',async()=>{
 const source=await readFile(new URL('./components/theme.mjs',import.meta.url),'utf8');
 assert.match(source,/doc.startViewTransition\(\(\)=>/);
 assert.match(source,/origin:b.getBoundingClientRect\(\)/);
 assert.match(source,/transition\?\.skipTransition\(\)/);
 assert.match(css,/::view-transition-new\(root\)/);
 assert.match(css,/mask-image:radial-gradient\(circle at var\(--theme-wave-x/);
 assert.match(css,/--theme-wave-r:var\(--theme-wave-radius\)/);
 assert.doesNotMatch(source,/location\.(reload|assign|replace)|history\.|setWorks\(|reset\(/);
});
test('expanded zoom and main pill share appearance, keep menu open and do not recolor original art',async()=>{
 const canvas=await readFile(new URL('./components/damico-pill.mjs',import.meta.url),'utf8');
 assert.match(html,/id="zoom-theme-toggle"[^>]*data-theme-toggle/);
 assert.ok(html.indexOf('id="zoom-pill-content"')<html.indexOf('id="zoom-theme-toggle"'));
 assert.match(js,/!e.target.closest\('\[data-theme-toggle\],\[data-gallery-theme\]'\)/);
 assert.match(canvas,/listen\(document,'gallery:theme'/);
 assert.match(canvas,/dark:\{surface:'#10151c'/);
 assert.doesNotMatch(css,/world-art img\{[^}]*filter:/);
});
