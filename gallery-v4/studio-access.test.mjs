import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync('gallery-v4/index.html','utf8'),entry=readFileSync('gallery-v4/components/studio-entry.mjs','utf8'),api=readFileSync('api/studio-access.js','utf8');
test('active V1 keeps original menu and conditionally exposes Admin after verified session',()=>{
 assert.match(html,/<a id="pilot-studio-link" href="\/atelier\/" hidden/);
 assert.match(entry,/link.hidden=!\(data.authenticated\|\|data.registered\|\|data.ownerRemembered\)/);
 assert.match(entry,/owner\?'Admin':'Studio'/);
 assert.match(entry,/else if\(session\?\.ownerRemembered\)location.assign\('\/zugang\/'\)/);
 assert.match(html,/src="\/components\/studio-entry.mjs"/);
});
test('V1 API is a bounded same-origin server proxy with fixed backend and no redirect following',()=>{
 assert.match(api,/req.headers.host!==new URL\(V1_ORIGIN\).host/);
 assert.match(api,/req.headers.origin!==V1_ORIGIN/);
 assert.match(api,/PROXY_POST/);assert.match(api,/redirect:'manual'/);assert.match(api,/proxyCookies\(req.headers.cookie\)/);assert.match(api,/STUDIO_V1_PROXY_SECRET/);
 assert.doesNotMatch(api,/STUDIO_ACCESS_DATABASE_URL|STUDIO_PIN_PEPPER|STUDIO_INVITATION_SECRET/);
});
