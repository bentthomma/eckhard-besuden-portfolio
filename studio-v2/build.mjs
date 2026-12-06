import {cp,rm,readFile,writeFile,access,mkdir} from 'node:fs/promises';
await import('../gallery-v2/build.mjs');
const works=JSON.parse(await readFile('dist/works.json','utf8'));
if(!Array.isArray(works)||!works.length)throw new Error('Missing artwork archive');
for(const p of ['assets/bilder/schluesselwerke/Bild2-2020Seehasgrossultramarinblau.jpg','assets/bilder/schluesselwerke/Bild4-2017LeningraderVariante.jpg','assets/bilder/portrait/Eckhard20201210.jpg','assets/fonts/inter-400.woff2'])await access('dist/'+p);
for(const p of ['gallery.css','gallery.js','gallery-core.mjs','spatial-gallery.mjs'])await rm('dist/'+p,{force:true});
await cp('studio-v2/index.html','dist/index.html');
await cp('studio-v2/studio.css','dist/studio.css');
await cp('studio-v2/studio.js','dist/studio.js');
await cp('studio-v2/atelier.mjs','dist/atelier.mjs');
await cp('studio-v2/scene-core.mjs','dist/scene-core.mjs');
await mkdir('dist/vendor',{recursive:true});
for(const f of ['three.module.min.js','three.core.min.js'])await cp('node_modules/three/build/'+f,'dist/vendor/'+f);
await cp('node_modules/three/LICENSE','dist/vendor/THREE-LICENSE.txt');
// Inter is the neutral interim typeface; no dependency on the rejected display font.
await writeFile('dist/robots.txt','User-agent: *\nDisallow: /\n');
console.log('Studio V2: '+works.length+' artworks; existing asset validation passed.');
