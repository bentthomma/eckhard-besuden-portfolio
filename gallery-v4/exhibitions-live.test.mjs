import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {eventGroups} from './components/exhibitions-live.mjs';

test('public exhibition projection separates current, future, past and cancelled events',()=>{
 const events=[
  {id:'current',title:'Now',venue:'A',startDate:'2026-12-10',endDate:'2026-12-20',cancelled:false},
  {id:'future',title:'Next',venue:'B',startDate:'2027-01-02',endDate:'2027-01-03',cancelled:false},
  {id:'past',title:'Old',venue:'C',startDate:'2026-01-01',endDate:'2026-01-02',cancelled:false},
  {id:'cancelled',title:'No',venue:'D',startDate:'2027-02-01',endDate:'2027-02-02',cancelled:true}
 ];
 const groups=eventGroups(events,'2026-12-14');
 assert.deepEqual(groups.current.map(x=>x.id),['current']);
 assert.deepEqual(groups.future.map(x=>x.id),['future']);
 assert.deepEqual(groups.past.map(x=>x.id),['past']);
 assert.deepEqual(groups.cancelled.map(x=>x.id),['cancelled']);
});

test('preview event list reads the local catalogue and does not call the production events endpoint',()=>{
 const live=readFileSync('gallery-v4/components/exhibitions-live.mjs','utf8');
 const manager=readFileSync('gallery-v4/components/preview-exhibitions.mjs','utf8');
 const gallery=readFileSync('gallery-v4/gallery.js','utf8');
 assert.match(live,/if\(previewMode\).*publicEvents\(\)/s);
 assert.match(live,/else\{const r=await fetch\('\/api\/studio-access\?op=events'/);
 assert.match(manager,/type:'saveEvent'/);
 assert.match(manager,/type:event\.cancelled\?'restoreEvent':'cancelEvent'/);
 assert.match(manager,/preserveStatus:true/);
 assert.match(manager,/eventsFor/);
 assert.match(gallery,/mountPreviewExhibitions/);
 assert.match(gallery,/refreshPublicEvents/);
 assert.match(gallery,/startPublicEvents\(\{preview:document\.documentElement\.dataset\.accessPreview==='true'\}\)/);
});

test('exhibition management is offered only in preview edit mode',()=>{
 const html=readFileSync('gallery-v4/index.html','utf8');
 const nav=readFileSync('gallery-v4/components/studio-entry.mjs','utf8');
 const build=readFileSync('gallery-v4/build.mjs','utf8');
 assert.match(html,/id="pilot-manage-exhibitions"/);
 assert.match(html,/id="preview-events-dialog"/);
 assert.match(nav,/manageExhibitions\.hidden=!authenticated\|\|!editing/);
 assert.match(build,/cp\('gallery-v4\/components'/);
});
