import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync('gallery-v4/index.html','utf8'),entry=readFileSync('gallery-v4/components/studio-entry.mjs','utf8'),api=readFileSync('api/studio-access.js','utf8');
test('active V1 keeps original menu and conditionally exposes Admin after verified session',()=>{
 assert.match(html,/<a id="pilot-studio-link" href="\/atelier\/" hidden/);
 assert.match(entry,/link.hidden=!\(data.authenticated\|\|data.registered\|\|data.ownerRemembered\)/);
 assert.match(entry,/owner\?'Admin':'Studio'/);
 assert.match(entry,/else if\(session\?\.ownerRemembered\)location.assign\('\/zugang\/'\)/);
 assert.match(html,/src="\/components\/studio-entry.mjs"/);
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
