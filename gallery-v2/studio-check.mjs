import {spawnSync} from 'node:child_process';
for(const args of [
 ['--check','gallery-v2/gallery.js'],['--check','gallery-v2/spatial-gallery.mjs'],['--check','gallery-v2/public-events.mjs'],['--check','studio/app.mjs'],['--check','studio/access-ui.mjs'],['--check','studio/access-nav.mjs'],['--check','server/access-service.mjs'],['--check','server/device-access.mjs'],['--check','server/event-service.mjs'],['--check','studio/events-client.mjs'],
 ['--test','gallery-v2/gallery-core.test.mjs','studio/catalog-core.test.mjs','studio/category-calendar.test.mjs','studio/quick-flow.test.mjs','studio/exhibition-source.test.mjs','studio/motion-runtime.test.mjs','server/access-core.test.mjs','server/event-core.test.mjs','studio/design-contract.test.mjs'],
 ['gallery-v2/studio-integrated-build.mjs'],['--check','dist/preview/v1/gallery.js'],['--check','dist/preview/v1/spatial-gallery.mjs']
]){const r=spawnSync(process.execPath,args,{stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1)}
console.log('V1 and Studio automated checks passed.');
