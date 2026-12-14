import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync('gallery-v4/index.html','utf8'),entry=readFileSync('gallery-v4/components/studio-entry.mjs','utf8'),api=readFileSync('api/studio-access.js','utf8');
import {studioEntryState} from './components/studio-entry-state.mjs';
test('active V1 exposes a native sign-in fallback and loads session navigation',()=>{
 const anchor=html.match(/<a id="pilot-studio-link"[^>]*>/)?.[0];
 assert.ok(anchor);
 assert.match(anchor,/href="\/zugang\/"/);
 assert.match(anchor,/data-de="Anmelden" data-en="Sign in"/);
 assert.doesNotMatch(anchor,/\bhidden\b/);
 assert.match(html,/src="\/components\/studio-entry.mjs"/);
 assert.match(entry,/link.dataset.de=state.de;link.dataset.en=state.en/);
 assert.match(entry,/const kind=studioEntryState\(session\).kind/);
 assert.match(entry,/if\(kind==='artist-unlock'\)\{e.preventDefault\(\);openEnrollment\('',true\)\}/);
});
test('new browser, failed session check and remembered owner have a reachable sign-in',()=>{
 for(const s of [null,{}, {authenticated:false,registered:false,ownerRemembered:false},{authenticated:false,ownerRemembered:true},{authenticated:false,registered:true,ownerRemembered:true},{role:'owner'}]){
  assert.deepEqual(studioEntryState(s),{kind:'sign-in',de:'Anmelden',en:'Sign in',href:'/zugang/'});
 }
});
test('only an authenticated owner sees Admin; artists retain Studio and device unlock',()=>{
 assert.deepEqual(studioEntryState({authenticated:true,role:'owner'}),{kind:'admin',de:'Admin',en:'Admin',href:'/atelier/'});
 assert.deepEqual(studioEntryState({authenticated:true,role:'artist'}),{kind:'studio',de:'Studio',en:'Studio',href:'/atelier/'});
 assert.deepEqual(studioEntryState({authenticated:false,registered:true}),{kind:'artist-unlock',de:'Anmelden',en:'Sign in',href:'/#studio-verbinden'});
 assert.equal(studioEntryState({authenticated:true,role:'unknown'}).kind,'sign-in');
});

test('V1 calls its own direct access service with local database and protected HTML',()=>{
 const service=readFileSync('server/access-service.mjs','utf8'),config=JSON.parse(readFileSync('vercel.json','utf8'));
 assert.match(api,/import\('\.\.\/server\/access-service\.mjs'\)/);
 assert.match(service,/neon\(process.env.STUDIO_ACCESS_DATABASE_URL\)/);
 assert.match(service,/approvedOrigin\(req.headers.host,origins\)/);
 assert.match(service,/originOK\(req.headers,origin\)/);
 assert.doesNotMatch(service,/trustedV1Proxy|STUDIO_V1_PROXY_SECRET|x-studio-proxy/);
 assert.doesNotMatch(api,/fetch\(/);
 assert.equal(config.functions['api/studio-access.js'].includeFiles,'studio/index.html');
});

test('actual gallery and complete event calendar use the same published events',async()=>{
 const {eventGroups}=await import('./components/exhibitions-live.mjs');
 const events=[{id:'a',startDate:'2026-12-01',endDate:'2026-12-12'},{id:'b',startDate:'2027-01-01',endDate:'2027-01-01'},{id:'c',startDate:'2026-11-01',endDate:'2026-11-01'},{id:'d',startDate:'2027-01-01',endDate:'2027-01-01',cancelled:true}];
 const g=eventGroups(events,'2026-12-07');assert.deepEqual([g.current[0].id,g.future[0].id,g.past[0].id,g.cancelled[0].id],['a','b','c','d']);
 assert.match(html,/id="public-exhibitions"/);
 assert.match(readFileSync('gallery-v4/components/world-modules.mjs','utf8'),/updateWorldCalendar\(calendar,lang\)/)
});
