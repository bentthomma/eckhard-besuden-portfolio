import test from 'node:test';import assert from 'node:assert/strict';
import {parseSource} from './exhibition-source.mjs';
import {emptyState,pendingSourceRows,importableHistory,acceptSourceRows,eventsFor} from './catalog-core.mjs';
const fixture='<table><tr><td>27.-28.11.2026</td><td>Bürgersaal Konstanz Einzelausstellung<br>Vernissage</td></tr><tr><td>16.12.25-17.01.26</td><td>Seefenster Allensbach</td></tr><tr><td>06.09.-12.01.2019</td><td>Galerie Katapult Basel CH</td></tr><tr><td>18.-22..01.2013</td><td>LA Art Show</td></tr><tr><td>04.08.2016</td><td>Label Artist Recognition</td></tr><tr><td>01.02.-03.02.2027</td><td>Testveranstaltung</td></tr></table>';
test('HTML extraction, exact dates and review flags',()=>{const rows=parseSource(fixture);assert.equal(rows.length,6);assert.equal(rows[0].venue,'Bürgersaal Konstanz');assert.equal(rows[1].startDate,'2025-12-16');assert.equal(rows[1].endDate,'2026-01-17');assert.ok(rows[2].review);assert.ok(rows[3].review);assert.ok(rows[4].review)});
test('broken layout fails closed rather than reporting no events',()=>assert.throws(()=>parseSource('<html><h1>maintenance</h1></html>')));
test('same source records yield stable keys, duplicate rows deduplicate',()=>{const r=parseSource(fixture);assert.deepEqual(r,parseSource(fixture+fixture))});
test('found records are not automatically published, initial event deduplicated',()=>{const s={...emptyState(),sourceScan:{rows:parseSource(fixture)}};assert.equal(eventsFor(s).length,1);assert.equal(pendingSourceRows(s).length,5);assert.equal(importableHistory(s,'2026-12-06').length,1)});
test('bulk import only past valid rows, idempotent and no future auto publish',()=>{const rooms=Array.from({length:3},()=>Array(10).fill(null)),s={...emptyState(),sourceScan:{rows:parseSource(fixture)}};const keys=pendingSourceRows(s).map(r=>r.sourceKey);const a=acceptSourceRows(s,[],rooms,keys,{historicalOnly:true,today:'2026-12-06'});assert.equal(eventsFor(a).length,2);assert.equal(pendingSourceRows(a).length,4);assert.equal(acceptSourceRows(a,[],rooms,keys,{historicalOnly:true,today:'2026-12-06'}),a)});

test("calendar review excludes historical and ambiguous source rows without losing them",async()=>{
 const {sourceReviewGroups,emptyState}=await import("./catalog-core.mjs");
 const state=emptyState();
 const past={sourceKey:"past",venue:"Archiv",startDate:"2020-01-01",endDate:"2020-01-02",review:false};
 const unclear={sourceKey:"unclear",venue:"Unklar",startDate:"2027-01-01",endDate:"2027-01-02",review:true};
 const upcoming={sourceKey:"upcoming",venue:"Künftig",startDate:"2027-01-01",endDate:"2027-01-02",review:false};
 const invalid={sourceKey:"invalid",venue:"Ungültig",startDate:"2027-02-30",endDate:"2027-02-30",review:false};
 state.sourceScan={rows:[past,unclear,upcoming,invalid]};
 const groups=sourceReviewGroups(state,"2026-12-06");
 assert.deepEqual(groups.history,[past]);
 assert.deepEqual(groups.review,[unclear,upcoming,invalid]);
 assert.deepEqual(groups.relevant,[upcoming]);
 assert.equal(state.sourceScan.rows.length,4);
});
test("empty and purely historical sources do not generate calendar actions",async()=>{
 const {sourceReviewGroups,emptyState}=await import("./catalog-core.mjs");
 const state=emptyState();assert.deepEqual(sourceReviewGroups(state,"2026-12-06"),{history:[],review:[],relevant:[]});
 state.sourceScan={rows:[{sourceKey:"x",venue:"Archiv",startDate:"2024-01-01",endDate:"2024-01-02",review:false}]};
 assert.equal(sourceReviewGroups(state,"2026-12-06").relevant.length,0);
 assert.equal(sourceReviewGroups(state,"2026-12-06").history.length,1);
});
