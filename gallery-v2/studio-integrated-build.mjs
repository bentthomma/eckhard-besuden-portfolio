import {readFile,writeFile,mkdir,cp,access} from 'node:fs/promises';
if(process.env.VERCEL_GIT_COMMIT_REF&&process.env.VERCEL_GIT_COMMIT_REF!=='master')throw Error('Wrong V1 deployment branch');
const read=p=>readFile(p,'utf8'),write=(p,s)=>writeFile(p,s);
function replace(s,from,to,label){if(!s.includes(from))throw Error('Adapter mismatch: '+label);return s.replace(from,to)}
await import('./build.mjs');
await import('../studio/v1-rooms.mjs');
const oldDate='<p data-de="Einzelausstellung im Bürgersaal Konstanz, 27.–28. November 2026." data-en="Solo exhibition at Bürgersaal Konstanz, 27–28 November 2026.">Einzelausstellung im Bürgersaal Konstanz, 27.–28. November 2026.</p>';
const btn='<button id="pilot-studio-link" class="dock-button" type="button" aria-label="Studio öffnen" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.5-1 12-12-4-4-12 12L4 20z"/></svg><span>Studio</span></button>';
function publicMarkup(h){
 h=replace(h,oldDate,'<div id="public-exhibitions" aria-live="polite">Ausstellungstermine werden geladen …</div>','central exhibitions');
 h=replace(h,'<h2>Konstanz 2026</h2>','<h2>Ausstellungen</h2>','neutral partner title');
 h=replace(h,'<p data-de="Bürgersaal Konstanz · 27.–28. November 2026" data-en="Bürgersaal Konstanz · 27–28 November 2026">Bürgersaal Konstanz · 27.–28. November 2026</p>','<p>Termine ansehen</p>','neutral partner date');
 h=replace(h,' </div>\n</div>\n<dialog id="detail"',' '+btn+'\n </div>\n</div>\n<dialog id="detail"','conditional Studio control');
 return replace(h,'</body>','<script type="module" src="/public-events.mjs"></script><script type="module" src="/studio/access-nav.mjs"></script></body>','session and public event modules')
}
let live=publicMarkup(await read('dist/index.html'));
const artistPage=await read('studio/access-invite.html');
const shellStart=artistPage.indexOf('<main class="access-shell">'),shellEnd=artistPage.indexOf('</main>',shellStart);
if(shellStart<0||shellEnd<0)throw Error('Missing canonical enrollment shell');
const shell=artistPage.slice(shellStart,shellEnd+7).replace('<main class="access-shell">','<div class="access-shell">').replace('</main>','</div>');
const accessModal='<dialog id="access-enrol-dialog" aria-label="Studio verbinden"><button type="button" class="access-modal-close" aria-label="Schliessen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>'+shell+'</dialog>';
live=replace(live,'</head>','<link rel="stylesheet" href="/studio/access.css"></head>','V1 access style');
live=replace(live,'</body>',accessModal+'</body>','V1 in-page enrollment');await write('dist/index.html',live);
await write('dist/gallery.css',await read('gallery-v2/gallery.css')+await read('gallery-v2/public-events.css'));
await cp('gallery-v2/public-events.mjs','dist/public-events.mjs');
await mkdir('dist/preview/v1',{recursive:true});await mkdir('dist/studio',{recursive:true});
let v1=await read('gallery-v2/index.html');
v1=replace(v1,'<html lang="de">','<html lang="de" data-studio-version="V1">','V1 version');
v1=replace(v1,'href="/gallery.css"','href="/preview/v1/gallery.css"','V1 CSS');
v1=replace(v1,'src="/gallery.js"','src="/preview/v1/gallery.js"','V1 script');
v1=replace(v1,'<!-- INITIAL_GALLERY -->','','V1 no stale initial HTML');
v1=publicMarkup(v1);
v1=replace(v1,'</body>','<script type="module" src="/studio/local-preview-notice.mjs"></script></body>','local preview notice');
await write('dist/preview/v1/index.html',v1);
let js=await read('gallery-v2/gallery.js');
js="import {publicWorks,imageUrl} from '/studio/data.mjs';\n"+js;
js=replace(js,"const url=w=>'/'+w.path.split('/').map(encodeURIComponent).join('/');","const url=imageUrl;","V1 image resolution");
js=replace(js,"const r=await fetch('/works.json');if(!r.ok)throw Error('Gallery unavailable');all=await r.json();","all=await publicWorks();","V1 public projection");
js=replace(js,"[t('Maße','Dimensions'),w.dimensions]","[t('Maße','Dimensions'),w.dimensions],[t('Beschreibung','Description'),(lang==='en'&&w.description_en)||w.description_de]","V1 descriptions");
await write('dist/preview/v1/gallery.js',js);
let spatial=await read('gallery-v2/spatial-gallery.mjs');
spatial="import {imageUrl} from '/studio/data.mjs';\n"+spatial;
spatial=replace(spatial,"im.src='/'+work.path.split('/').map(encodeURIComponent).join('/');","im.src=imageUrl(work);","V1 spatial preview images");
await write('dist/preview/v1/spatial-gallery.mjs',spatial);
let core=await read('gallery-v2/gallery-core.mjs');
core=replace(core,"export const workKey=w=>w.category+'/'+w.file;","export const workKey=w=>w._studioId?.startsWith('assets/bilder/')?w._studioId.slice('assets/bilder/'.length):w._studioId||w.category+'/'+w.file;","V1 stable identity");
await write('dist/preview/v1/gallery-core.mjs',core);
await write('dist/preview/v1/gallery.css',await read('gallery-v2/gallery.css')+await read('gallery-v2/public-events.css'));

for(const f of ['catalog-core.mjs','data.mjs','app.mjs','style.css','pill-v9.mjs','motion.mjs','calendar-ui.mjs','design-tokens.css','design-motion.mjs','access.css','access-ui.mjs','access-nav.mjs','events-client.mjs','local-preview-notice.mjs'])await cp('studio/'+f,'dist/studio/'+f);
await mkdir('dist/studio/vendor',{recursive:true});
await cp('node_modules/fullcalendar/index.global.min.js','dist/studio/vendor/fullcalendar.js');
await cp('node_modules/@fullcalendar/core/locales/de.global.min.js','dist/studio/vendor/fullcalendar-de.js');
for(const [dir,file] of [['einladung','access-invite.html'],['zugang','access-owner.html']]){await mkdir('dist/'+dir,{recursive:true});await cp('studio/'+file,'dist/'+dir+'/index.html')}
await write('dist/preview/v1/robots.txt','User-agent: *\nDisallow: /\n');
for(const f of ['index.html','rooms.json','works.json','public-events.mjs','studio/app.mjs','einladung/index.html','zugang/index.html','preview/v1/index.html'])await access('dist/'+f);
console.log('V1 public gallery preserved; Studio entry, separate local work preview and central exhibition display ready.');
