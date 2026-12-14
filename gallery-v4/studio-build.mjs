import {readFile,writeFile,mkdir,cp,access} from 'node:fs/promises';
import {accessPreviewEnabled} from './access-preview-build.mjs';
const preview=accessPreviewEnabled(process.env);
const read=p=>readFile(p,'utf8'),write=(p,s)=>writeFile(p,s);
function replace(s,a,b,label){if(!s.includes(a))throw Error('Adapter mismatch: '+label);return s.replace(a,b)}
await import('./build.mjs');
await import('../studio/v1-rooms.mjs');
const artist=await read('studio/access-invite.html'),start=artist.indexOf('<main class="access-shell">'),end=artist.indexOf('</main>',start);
if(start<0||end<0)throw Error('Missing enrollment shell');
const shell=artist.slice(start,end+7).replace('<main class="access-shell">','<div class="access-shell">').replace('</main>','</div>');
const modal='<dialog id="access-enrol-dialog" aria-label="Studio verbinden"><button class="access-modal-close" type="button" aria-label="Schliessen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m6 6 12 12M18 6 6 18"/></svg></button>'+shell+'</dialog>';
const owner=await read('studio/access-owner.html'),ownerStart=owner.indexOf('<main class="access-shell">'),ownerEnd=owner.indexOf('</main>',ownerStart);
if(ownerStart<0||ownerEnd<0)throw Error('Missing owner shell');
const ownerShell=owner.slice(ownerStart,ownerEnd+7).replace('<main class="access-shell">','<div class="access-shell">').replace('</main>','</div>');
let gallery=replace(await read('dist/index.html'),'</body>',modal+'<template id="owner-access-template">'+ownerShell+'</template></body>','V1 enrollment and sign-in');
if(preview){
 gallery=replace(gallery,'<html lang="de">','<html lang="de" data-access-preview="true">','preview gallery');
 gallery=replace(gallery,'id="pilot-studio-link" href="/zugang/"','id="pilot-studio-link" href="/preview/access/"','preview login');
}
await write('dist/index.html',gallery);
await mkdir('dist/studio/vendor',{recursive:true});await mkdir('dist/preview/v1',{recursive:true});
let v1=await read('gallery-v2/index.html');
v1=replace(v1,'<html lang="de">','<html lang="de" data-studio-version="V1">','V1 version');
v1=replace(v1,'href="/gallery.css"','href="/preview/v1/gallery.css"','V1 CSS');
v1=replace(v1,'src="/gallery.js"','src="/preview/v1/gallery.js"','V1 script');
v1=replace(v1,'<!-- INITIAL_GALLERY -->','','V1 no stale initial HTML');
v1=replace(v1,'</body>','<script type="module" src="/studio/local-preview-notice.mjs"></script></body>','local preview');
if(preview)v1=replace(v1,'data-studio-version="V1"','data-studio-version="V1" data-studio-preview="true"','preview storage');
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
await write('dist/preview/v1/gallery.css',await read('gallery-v2/gallery.css'));


for(const f of ['catalog-core.mjs','inline-work-core.mjs','data.mjs','app.mjs','style.css','pill-v9.mjs','motion.mjs','calendar-ui.mjs','design-tokens.css','design-motion.mjs','access.css','access-ui.mjs','access-nav.mjs','events-client.mjs','local-preview-notice.mjs'])await cp('studio/'+f,'dist/studio/'+f);
await cp('node_modules/fullcalendar/index.global.min.js','dist/studio/vendor/fullcalendar.js');
await cp('node_modules/@fullcalendar/core/locales/de.global.min.js','dist/studio/vendor/fullcalendar-de.js');
for(const [dir,file] of [['einladung','access-invite.html'],['zugang','access-owner.html']]){await mkdir('dist/'+dir,{recursive:true});await cp('studio/'+file,'dist/'+dir+'/index.html')}
for(const p of ['index.html','works.json','rooms.json','studio/app.mjs','studio/design-motion.mjs','zugang/index.html','einladung/index.html','preview/v1/index.html'])await access('dist/'+p);
if(preview){
 await mkdir('dist/preview/access',{recursive:true});await mkdir('dist/preview/invite',{recursive:true});await mkdir('dist/preview/studio',{recursive:true});
 let accessPage=replace(owner,'data-access-role="owner"','data-access-preview="true"','demo owner');
 accessPage=replace(accessPage,'src="/studio/access-ui.mjs"','src="/preview/access/main.mjs"','isolated transport');
 await write('dist/preview/access/index.html',accessPage);
 await write('dist/zugang/index.html',accessPage);
 await cp('studio/access-preview-core.mjs','dist/preview/access/core.mjs');
 await cp('studio/access-preview-main.mjs','dist/preview/access/main.mjs');\n let invitePage=replace(artist,'src="/studio/access-ui.mjs"','src="/preview/invite/main.mjs"','isolated artist invitation');\n await write('dist/preview/invite/index.html',invitePage);\n await cp('studio/access-preview-invite-main.mjs','dist/preview/invite/main.mjs');
 let studioPage=replace(await read('studio/index.html'),'<html lang="de">','<html lang="de" data-studio-preview="true">','preview studio');
 studioPage=replace(studioPage,'<body>','<body><div class="studio-demo-notice" role="status">Design-Test · Änderungen bleiben auf diesem Browser</div>','demo notice');
 studioPage=replace(studioPage,'Ausstellungstermine werden auf der öffentlichen V1 angezeigt.','Ausstellungstermine bleiben in dieser Vorschau.','demo event note');
 await write('dist/preview/studio/index.html',studioPage);
 console.log('Isolated development PIN preview built: /preview/access/, /preview/invite/ and /preview/studio/');
}else console.log('Development PIN preview excluded from this build.');
console.log('Active V1 Studio routes, protected menu and local work preview built.');
