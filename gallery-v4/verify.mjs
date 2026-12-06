import {readdir} from 'node:fs/promises';import {spawnSync} from 'node:child_process';import path from 'node:path';
const root='gallery-v4';
const dir=await readdir(path.join(root,'components'));
const files=[path.join(root,'gallery.js'),path.join(root,'gallery-core.mjs'),...dir.filter(x=>x.endsWith('.mjs')).map(x=>path.join(root,'components',x))];
function run(args){const r=spawnSync(process.execPath,args,{stdio:'inherit'});if(r.error||r.status!==0)process.exit(r.status||1);}
for(const file of files)run(['--check',file]);
const tests=(await readdir(root)).filter(x=>x.endsWith('.test.mjs')).sort().map(x=>path.join(root,x));run(['--test',...tests]);
