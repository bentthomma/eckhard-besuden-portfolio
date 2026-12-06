import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync('studio/index.html','utf8'),js=readFileSync('studio/app.mjs','utf8'),css=readFileSync('studio/style.css','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]),idSet=new Set(ids);
test('unique DOM identifiers',()=>assert.equal(ids.length,idSet.size));
test('literal app by()/text() targets exist',()=>{for(const m of js.matchAll(/\b(?:by|text)\("([^"]+)"/g))assert.ok(idSet.has(m[1]),'missing '+m[1])});
test('label and accessible control references exist',()=>{for(const m of html.matchAll(/\b(?:for|aria-controls|aria-labelledby)="([^"]+)"/g))for(const id of m[1].split(/\s+/))assert.ok(idSet.has(id),'missing '+id)});
test('real controls exist for both separate channels and previews',()=>{for(const id of ['channel-web','channel-ig','preview-web-tab','preview-ig-tab','review-image','review-ig-image','caption','publish','result-channels'])assert.ok(idSet.has(id))});
test('local test disclosure remains explicit',()=>{assert.match(html,/Testansicht · lokal/);assert.match(html,/Nur in diesem Browser\. Kein echter Beitrag\./);assert.match(html,/Simulation/)});
test('native motion preference and stable work overview',()=>{assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(css,/\.screen\{[^}]*animation:/)});
test('no external publishing network request from studio UI',()=>assert.doesNotMatch(js,/graph\.instagram|graph\.facebook|https:\/\/api\.instagram/));

test('V9 port uses exact capsule and spring timing; tap alternative present',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.match(p,/enter:220,stagger:45,exit:200,ring:260/);assert.match(p,/capsuleWidth=180/);assert.match(p,/function integrate\(/);assert.match(p,/function tapMenu\(/);assert.match(p,/studio:pill-action/);assert.match(html,/id="pill-center"/);assert.match(html,/data-version="v9"/)});
test('motion module provides cancellable crossfade and image flight',()=>{const p=readFileSync('studio/motion.mjs','utf8');assert.match(p,/tab:200,dialogOpen:250,dialogClose:170/);assert.match(p,/settleScene\(/);assert.match(p,/cleanupFlight\(/);assert.match(p,/visibilitychange/);assert.match(css,/overlay 170ms allow-discrete/)});
test('module targets are unique and direct',()=>{const keys=[...html.matchAll(/data-action="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(keys,['termine','website','verlauf','optionen','werke','neu']);assert.match(js,/studio:pill-action/)});

test('quick capture starts with camera/file choices and progressive details',()=>{for(const id of ['quick-intake','quick-more','optional-fields','quick-publish','quick-review','quick-actions','image-source-dialog'])assert.ok(idSet.has(id));assert.match(js,/by\("work-form"\)\.hidden=quickMode&&!ready/);assert.match(js,/if\(!quickMode\)review\(e\)/)});
test('quick path uses same guarded publication, keeps optional full preview',()=>{assert.match(js,/await preparePublication\(\{preview:false\}\)/);assert.match(js,/publish\(\{direct:true\}\)/);assert.match(js,/quickWorkDefaults\(readForm\(\)\)/);assert.match(html,/Testansicht · keine echten Beiträge/)});
