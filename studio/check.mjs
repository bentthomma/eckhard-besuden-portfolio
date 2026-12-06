import {spawnSync} from 'node:child_process';
for(const args of [
 ['--check','studio/pill-v9.mjs'],['--check','studio/motion.mjs'],['--check','studio/app.mjs'],['--check','api/studio-access.js'],['--check','server/access-service.mjs'],['--check','server/device-access.mjs'],['--check','studio/access-ui.mjs'],['--check','studio/access-nav.mjs'],['--check','studio/calendar-ui.mjs'],['--check','studio/data.mjs'],['--check','studio/preview-bridge.mjs'],
 ['--test','studio/catalog-core.test.mjs','studio/category-calendar.test.mjs','server/access-core.test.mjs','server/event-core.test.mjs','studio/design-contract.test.mjs','studio/quick-flow.test.mjs','studio/exhibition-source.test.mjs','studio/motion-runtime.test.mjs','gallery-v2/gallery-core.test.mjs','walk-v2/walk-core.test.mjs'],
 ['admin-lab/publication-model.test.mjs'],['admin-lab/exhibition-dates.test.mjs'],['studio/build.mjs'],
 ['--check','dist/preview/v1/gallery.js'],['--check','dist/preview/v1/spatial-gallery.mjs'],['--check','dist/preview/v2/walk.mjs']
]){
 const r=spawnSync(process.execPath,args,{stdio:'inherit'});
 if(r.error)throw r.error;if(r.status!==0)process.exit(r.status||1);
}
console.log('Studio build and all automated checks passed.');
