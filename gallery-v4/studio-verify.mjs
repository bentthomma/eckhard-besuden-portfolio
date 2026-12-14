import {spawnSync} from 'node:child_process';
for(const args of [
 ['--check','api/studio-access.js'],
 ['--check','api/image.js'],
 ['--check','server/access-service.mjs'],
 ['--check','server/device-access.mjs'],
 ['--check','server/event-core.mjs'],
 ['--check','server/image-api-core.mjs'],
 ['--check','gallery-v4/build.mjs'],
 ['--check','studio/v1-rooms.mjs'],
 ['--check','studio/access-ui.mjs'],
 ['--check','studio/app.mjs'],
 ['--test','gallery-v4/studio-access.test.mjs','server/access-core.test.mjs','server/event-core.test.mjs','studio/catalog-core.test.mjs','studio/category-calendar.test.mjs','studio/motion-runtime.test.mjs']
]){
 const r=spawnSync(process.execPath,args,{stdio:'inherit'});if(r.error||r.status!==0)process.exit(r.status||1)
}
