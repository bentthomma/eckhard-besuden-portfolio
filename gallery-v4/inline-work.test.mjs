import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {inlineMetadata,applyLocalMetadata} from '../studio/inline-work-core.mjs';
import {change,emptyState,entry} from '../studio/catalog-core.mjs';
import {gallerySource,detailSource} from './components/image-loader.mjs';
const work={path:'assets/bilder/abstrakt/a.jpg',file:'a.jpg',category:'abstrakt',title_de:'Vorher',width:100,height:120,year:2020};
test('metadata edits preserve asset identity, dimensions, placement and unpublished draft',()=>{
 const id=work.path,rooms=[[work]],state=change(emptyState(),[work],rooms,{type:'draft',id,data:{...work,title_de:'Entwurf'},now:1});
 const next=change(state,[work],rooms,{type:'editPublishedMetadata',id,data:{title_de:'Neu',year:'2026',dimensions:'10 × 20 cm'},expectedUpdated:1,now:2});
 const record=entry(next,[work],id);assert.equal(record.published.title_de,'Neu');assert.equal(record.published.year,2026);assert.equal(record.published.path,id);assert.equal(record.published.width,100);assert.equal(record.draft.title_de,'Entwurf');assert.equal(next.placements,state.placements);
 const copy={...work};const list=[copy];assert.equal(applyLocalMetadata(list,next),list);assert.equal(list[0],copy);assert.equal(copy.title_de,'Neu');assert.equal(copy.path,id);
 assert.throws(()=>change(next,[work],rooms,{type:'editPublishedMetadata',id,data:{title_de:'Alt'},expectedUpdated:1}),/zwischenzeitlich/);
});
test('invalid metadata is rejected, and supplied asset fields cannot replace images',()=>{
 assert.throws(()=>inlineMetadata({title_de:' '}));assert.throws(()=>inlineMetadata({title_de:'A',year:'20'}));
 assert.equal(inlineMetadata({title_de:'A',path:'/unsafe',width:999}).path,undefined);
});
test('preview editing stays in the gallery and access modal, with production guard',()=>{
 const nav=readFileSync('gallery-v4/components/studio-entry.mjs','utf8'),html=readFileSync('gallery-v4/index.html','utf8'),editor=readFileSync('gallery-v4/components/inline-work-editor.mjs','utf8'),ui=readFileSync('studio/access-ui.mjs','utf8');
 assert.match(nav,/if\(preview&&kind==='admin'\)\{e.preventDefault\(\);openOwner\(\)\}/);
 assert.match(nav,/setEditing\(true\);closeAccess\(\)/);assert.match(nav,/preview&&verified\(session\)/);assert.match(ui,/if\(studio\)studio.remove\(\)/);
 assert.match(html,/id="inline-edit-form" hidden/);assert.match(editor,/dataset.accessPreview==='true'/);assert.doesNotMatch(editor,/fetch\(|\/api\//);
});

test('integrated login can finish without rendering the owner management panel first',()=>{
 const ui=readFileSync('studio/access-ui.mjs','utf8'),nav=readFileSync('gallery-v4/components/studio-entry.mjs','utf8');
 assert.match(ui,/if\(!await onSessionChange\?\.\('login'\)\)await loadOwner\(\)/);
 assert.match(nav,/setEditing\(true\);closeAccess\(\);return true/);
});

test('local image replacement is projected into the gallery without changing its source identity',()=>{
 const id=work.path,blob=new Blob([new Uint8Array([255,216,255,1])],{type:'image/jpeg'});
 const state=change(emptyState(),[work],[[work]],{type:'replacePreviewImage',id,imageBlob:blob,width:200,height:240,now:5});
 const copy={...work};applyLocalMetadata([copy],state);
 assert.equal(copy.path,id);assert.equal(copy.imageBlob,blob);assert.equal(copy._previewImageReplacement,true);
 const projected={...copy,_studioUrl:'blob:https://preview.example/image'};
 assert.equal(gallerySource(projected,300),projected._studioUrl);assert.equal(detailSource(projected),projected._studioUrl);
});
test('gallery UI exposes preview-only hide, restore and image replacement actions',()=>{
 const html=readFileSync('gallery-v4/index.html','utf8'),gallery=readFileSync('gallery-v4/gallery.js','utf8'),editor=readFileSync('gallery-v4/components/inline-work-editor.mjs','utf8'),css=readFileSync('gallery-v4/components/studio-entry.css','utf8');
 assert.match(html,/id="inline-replace-image"/);assert.match(html,/id="inline-hide-work"/);assert.match(html,/id="pilot-manage-hidden"/);assert.match(html,/id="hidden-works-dialog"/);
 assert.match(editor,/type:'replacePreviewImage'/);assert.match(editor,/type:'hide'/);assert.match(editor,/MAX_UPLOAD_BYTES/);
 assert.match(gallery,/type:'restore'/);assert.match(gallery,/hiddenIds=new Set/);assert.match(gallery,/onImageReplaced/);
 assert.match(css,/#hidden-works-dialog/);
});

test('per-artwork change history is scoped to the selected work and preview editor',()=>{
 const editor=readFileSync('gallery-v4/components/inline-work-editor.mjs','utf8'),html=readFileSync('gallery-v4/index.html','utf8');
 assert.match(editor,/state\.history\|\|\[\]/);assert.match(editor,/item\.id===id/);assert.match(editor,/inline-work-history-list/);
 assert.match(html,/id="inline-history-open"/);assert.match(html,/data-en="Artwork history"/);
});
