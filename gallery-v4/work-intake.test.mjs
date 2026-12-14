import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {imageMime,validateImageBounds,previewWork,localIntakeWorks,MAX_UPLOAD_BYTES} from '../studio/inline-work-core.mjs';
import {change,emptyState,entry} from '../studio/catalog-core.mjs';
import {workKey,routeHash,workHash} from './gallery-core.mjs';
import {gallerySource,detailSource,zoomGallerySource} from './components/image-loader.mjs';
const id='local-12345678-1234-1234-1234-123456789abc',blob=new Blob([new Uint8Array([255,216,255,1])],{type:'image/jpeg'}),data={imageBlob:blob,width:120,height:100,category:'abstrakt',title_de:'Test',year:'2026'};
test('intake accepts only supported image signatures and bounded decoded size',()=>{
 assert.equal(imageMime(new Uint8Array([255,216,255])),'image/jpeg');assert.equal(imageMime(new Uint8Array([137,80,78,71,13,10,26,10])),'image/png');assert.equal(imageMime(new TextEncoder().encode('RIFF0000WEBP')),'image/webp');assert.equal(imageMime(new TextEncoder().encode('<svg/>')),'');
 assert.throws(()=>validateImageBounds(10000,10000));assert.throws(()=>validateImageBounds(0,100));assert.doesNotThrow(()=>validateImageBounds(6000,6000));assert.throws(()=>previewWork({id,...data,fields:data,imageBlob:new Blob(['x'],{type:'image/svg+xml'})}));assert.equal(MAX_UPLOAD_BYTES,15*1024*1024);
});
test('new work is an atomic local record, preserves the base and placement, rejects duplicate IDs',()=>{
 const original={path:'assets/bilder/abstrakt/a.jpg',title_de:'Original'},state=emptyState(),rooms=[[original]];
 const next=change(state,[original],rooms,{type:'createPreviewWork',id,data,now:123});
 assert.equal(next.revision,1);assert.equal(next.placements,state.placements);assert.equal(Object.keys(state.items).length,0);assert.equal(entry(next,[original],id).published.imageBlob,blob);assert.equal(localIntakeWorks(next).length,1);
 assert.equal(entry(next,[original],original.path).published.title_de,'Original');assert.throws(()=>change(next,[original],rooms,{type:'createPreviewWork',id,data}));assert.throws(()=>change(state,[original],rooms,{type:'createPreviewWork',id,data:{...data,category:'unknown'}}));
 const hidden=change(next,[original],rooms,{type:'hide',id});assert.equal(localIntakeWorks(hidden).length,0);assert.equal(localIntakeWorks(state).length,0);
});
test('local artwork has a stable deep link and the same blob image in every gallery view',()=>{
 const w={...previewWork({id,...data,fields:data}),_studioUrl:'blob:https://example.test/123'};
 assert.equal(workKey(w),id);assert.equal(workKey({...w,category:'blumen'}),id);assert.equal(routeHash(workHash(w)).key,id);
 assert.equal(gallerySource(w,200),w._studioUrl);assert.equal(detailSource(w),w._studioUrl);assert.equal(zoomGallerySource(w,1000),w._studioUrl);
 assert.equal(detailSource({path:'assets/bilder/a.jpg',_studioUrl:'blob:https://example.test/123'}),'/assets/bilder/a.jpg');
});
test('intake stays local, requires edit mode, and appends without routing into Studio',()=>{
 const ui=readFileSync('gallery-v4/components/work-intake.mjs','utf8'),gallery=readFileSync('gallery-v4/gallery.js','utf8'),html=readFileSync('gallery-v4/index.html','utf8');
 assert.match(ui,/dataset.editMode==='true'&&document.documentElement.dataset.accessPreview==='true'/);assert.match(ui,/mutate\(current=>/);assert.doesNotMatch(ui,/fetch\(|location\.assign|\/api\//);assert.match(gallery,/preserveCamera:true/);assert.match(gallery,/localIntakeWorks\(state\).map\(storage.projectImage\)/);assert.match(html,/id="intake-dialog"/);
});

test('intake waits for categories and does not report a completed transaction as unsaved',()=>{
 const ui=readFileSync('gallery-v4/components/work-intake.mjs','utf8'),html=readFileSync('gallery-v4/index.html','utf8');
 assert.match(ui,/file.disabled=!ready\|\|busy/);assert.match(ui,/ready=true;pending.textContent='';sync\(\)/);
 assert.match(ui,/Local artwork saved; gallery refresh needed/);assert.match(html,/<details id="intake-optional">/);
});
