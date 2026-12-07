import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const build=await readFile(new URL('./build.mjs',import.meta.url),'utf8');
test('Sixtinische Madonna is excluded from the public artwork data and copied originals, while the archive is retained',()=>{
 assert.ok(build.includes("'assets/bilder/frauen/2025-sixtinische-madonna.jpg'"));
 assert.match(build,/rawSource\.filter\(w=>!excludedNotices\.has\(w\.path\)\)/);
 assert.match(build,/filter:p=>!excludedNotices\.has\(path\.relative\(root,path\.resolve\(p\)\)\.split\(path\.sep\)\.join\('\/'\)\)/);
});

test('4artists market chart is excluded from the public catalogue and copied artwork assets',()=>{
 assert.ok(build.includes("'assets/bilder/sonstige/2009-4artists.jpg'"));
 assert.match(build,/rawSource\.filter\(w=>!excludedNotices\.has\(w\.path\)\)/);
 assert.match(build,/await cp\('assets\/bilder'[^\n]*filter:p=>!excludedNotices\.has/);
});
