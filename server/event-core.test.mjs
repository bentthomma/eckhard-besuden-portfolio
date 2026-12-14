import test from 'node:test';import assert from 'node:assert/strict';import {dateOK,eventInput,toEvent} from './event-core.mjs';
const a={type:'saveEvent',id:'event-abc',expectedRevision:0,event:{title:' A ',venue:'B',startDate:'2026-12-10',endDate:'2026-12-12',visible:false,cancelled:true}};
test('valid dates and restricted fields',()=>{assert.equal(dateOK('2026-02-29'),false);assert.equal(dateOK('2028-02-29'),true);const e=eventInput(a).event;assert.equal(e.title,'A');assert.equal(e.visible,undefined);assert.equal(e.cancelled,undefined)});
test('reject malformed IDs, revision and source',()=>{assert.throws(()=>eventInput({...a,id:'__proto__'}));assert.throws(()=>eventInput({...a,expectedRevision:undefined}));assert.throws(()=>eventInput({...a,event:{...a.event,sourceKey:'a'.repeat(32)}}))});
test('public view excludes private metadata',()=>{const e=toEvent({id:'event-a',title:'A',venue:'B',start_date:'2026-12-10',end_date:'2026-12-12',cancelled:true,visible:true,revision:1,source_key:'a'.repeat(32)});assert.equal(e.cancelled,true);assert.equal(e.revision,undefined);assert.equal(e.sourceKey,undefined)});

test('only owner sessions can write shared exhibitions',async()=>{
 const {mayWriteSharedExhibition}=await import('./event-core.mjs');
 assert.equal(mayWriteSharedExhibition({role:'owner'}),true);
 assert.equal(mayWriteSharedExhibition({role:'artist'}),false);
 assert.equal(mayWriteSharedExhibition(null),false);
 assert.equal(mayWriteSharedExhibition({role:'system_admin'}),false);
});

test('only owner sessions can read private exhibitions',async()=>{
 const {mayReadPrivateExhibitions}=await import('./event-core.mjs');
 assert.equal(mayReadPrivateExhibitions({role:'owner'}),true);
 assert.equal(mayReadPrivateExhibitions({role:'artist'}),false);
 assert.equal(mayReadPrivateExhibitions(null),false);
 assert.equal(mayReadPrivateExhibitions({role:'system_admin'}),false);
});
