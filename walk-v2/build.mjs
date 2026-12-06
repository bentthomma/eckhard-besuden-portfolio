import {cp,rm,readFile,writeFile,access,mkdir,stat} from 'node:fs/promises';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {islandAt,hanging} from './islands.mjs';
import {BASE_EDGE,gpuBytes} from './streaming.mjs';
import {bakeMuseum} from './bake-museum.mjs';
import {latestSelection,omittedAt,eligible,NEW_ROOM,NEW_SLOTS,RANDOM_ROOM,RANDOM_SLOT,ART_COUNT} from './wall-model.mjs';
if(process.env.VERCEL_GIT_COMMIT_REF&&process.env.VERCEL_GIT_COMMIT_REF!=='website-v3')throw Error('Wrong branch for the V3 gallery build');
await import('../gallery-v2/build.mjs');
const works=JSON.parse(await readFile('dist/works.json','utf8'));
if(!Array.isArray(works)||!works.length)throw Error('No artwork archive');
function jpegSize(b){if(b[0]!==255||b[1]!==216)return null;let p=2;while(p+3<b.length){while(b[p]===255)p++;const mark=b[p++];if(mark===217||mark===218)break;if(mark===1||(mark>=208&&mark<=215))continue;const length=b.readUInt16BE(p);if(length<2||p+length>b.length)break;if([192,193,194,195,196,197,198,199,201,202,203,205,206,207].includes(mark)&&length>=7)return {height:b.readUInt16BE(p+3),width:b.readUInt16BE(p+5)};p+=length;}return null;}
const keyworks=[{title_de:'Seehas ultramarinblau',year:2020,path:'assets/bilder/schluesselwerke/Bild2-2020Seehasgrossultramarinblau.jpg'},{title_de:'Leningrader Variante',year:2017,path:'assets/bilder/schluesselwerke/Bild4-2017LeningraderVariante.jpg'}];
for(const w of keyworks){const existing=works.find(x=>x.path===w.path);if(existing)Object.assign(w,existing);else{const size=jpegSize(await readFile(w.path));if(!size)throw Error('Invalid keywork '+w.path);Object.assign(w,size,{category:'schluesselwerke',category_de:'Schlüsselwerke'});}}
const used=new Set(keyworks.map(x=>x.path)),latest=latestSelection(works,3,used),valid=eligible;
if(latest.works.length!==3)throw Error('Not enough works for New Images');for(const w of latest.works)used.add(w.path);
function pick(pool,n){const out=[];for(const w of pool){if(out.length>=n)break;if(!valid(w)||used.has(w.path))continue;used.add(w.path);out.push(w);}if(out.length!==n)throw Error('Not enough eligible artwork');return out;}
const abstract=works.filter(w=>w.category==='abstrakt'),figurative=works.filter(w=>['seebilder','frauen','blumen','tiere','sonstige'].includes(w.category));
const first=[...latest.works,keyworks[0],...pick(works,1),keyworks[1],...pick(works,4)],second=pick(abstract,10),third=pick(figurative,10);
const rooms=[first,second,third];if(rooms.flat().length!==30||new Set(rooms.flat().map(w=>w.path)).size!==30)throw Error('Exhibition count/uniqueness failed');
await mkdir('dist/textures',{recursive:true});
let variantCount=0,sourceBytes=0,initialBytes=0,smallCount=0;const quality=[],baseTiles=[];let baseGpu=0;
for(const [i,room] of rooms.entries())for(const [j,w] of room.entries()){
 if(islandAt(i,j)||omittedAt(i,j))continue;
 const m=await sharp(w.path).metadata();const swapped=m.orientation>=5&&m.orientation<=8;
 w.width=swapped?m.height:m.width;w.height=swapped?m.width:m.height;
 if(!w.width||!w.height)throw Error('Missing image dimensions '+w.path);
 const longest=Math.max(w.width,w.height);w.variants=[];if(longest<768)smallCount++;const hash=createHash('sha256').update(await readFile(w.path)).digest('hex').slice(0,18);quality.push({title:w.title_de,path:w.path,width:w.width,height:w.height,sourceLongest:longest});
 const {data:tile,info:tileInfo}=await sharp(w.path).autoOrient().resize({width:BASE_EDGE,height:BASE_EDGE,fit:'inside',withoutEnlargement:true}).toColourspace('srgb').removeAlpha().png().toBuffer({resolveWithObject:true});
 const n=baseTiles.length,left=(n%5)*BASE_EDGE+Math.floor((BASE_EDGE-tileInfo.width)/2),top=Math.floor(n/5)*BASE_EDGE+Math.floor((BASE_EDGE-tileInfo.height)/2);
 w.base={x:left,y:top,width:tileInfo.width,height:tileInfo.height,edge:Math.max(tileInfo.width,tileInfo.height)};baseGpu+=gpuBytes(tileInfo.width,tileInfo.height);baseTiles.push({input:tile,left,top});
 const levels=[...new Set([384,768,1536,2048].map(v=>Math.min(v,longest)))].filter(v=>v>w.base.edge).sort((a,b)=>a-b);
 sourceBytes+=(await stat(w.path)).size;
 for(const edge of levels){if(edge===longest&&m.space==='srgb'&&(!m.orientation||m.orientation===1)&&!m.icc){const bytes=(await stat(w.path)).size;w.variants.push({edge,path:w.path,bytes,width:w.width,height:w.height});variantCount++;if(edge===levels[0])initialBytes+=bytes;continue}const path='textures/'+hash+'-v33-'+edge+'.webp';const info=await sharp(w.path).autoOrient().resize({width:edge,height:edge,fit:'inside',withoutEnlargement:true}).toColourspace('srgb').webp({quality:edge===longest?96:88,effort:4,lossless:edge===longest}).toFile('dist/'+path);const actual=Math.max(info.width,info.height);if(actual>longest||actual>edge)throw Error('Unexpected image enlargement');w.variants.push({edge:actual,path,bytes:info.size,width:info.width,height:info.height});variantCount++;if(edge===levels[0])initialBytes+=info.size;}
}
const atlasWidth=5*BASE_EDGE,atlasHeight=Math.ceil(baseTiles.length/5)*BASE_EDGE;
if(baseTiles.length!==ART_COUNT||baseTiles.length!==hanging(rooms).length)throw Error('Base atlas coverage mismatch');
const atlas=await sharp({create:{width:atlasWidth,height:atlasHeight,channels:3,background:'#eeeae2'}}).composite(baseTiles).webp({quality:90,effort:5}).toBuffer();
const atlasPath='textures/base-'+createHash('sha256').update(atlas).digest('hex').slice(0,20)+'.webp';await writeFile('dist/'+atlasPath,atlas);
for(const w of hanging(rooms))w.base.atlas=atlasPath;
console.log('V3.5 base atlas: '+baseTiles.length+' works; '+atlas.length+' bytes transferred; '+baseGpu+' estimated GPU bytes including mipmaps. '+atlasWidth+'x'+atlasHeight+' source atlas.');
console.log('V3 textures: '+variantCount+' variants; first-tier total '+initialBytes+' bytes versus '+sourceBytes+' source bytes for all '+hanging(rooms).length+' exhibited works (not a page load).');
await writeFile('dist/rooms.json',JSON.stringify(rooms));
await writeFile('dist/exhibitions.json',JSON.stringify({latest:{basis:latest.basis,room:NEW_ROOM,slots:NEW_SLOTS,paths:latest.works.map(w=>w.path)},random:{room:RANDOM_ROOM,slot:RANDOM_SLOT,eligible:works.filter(eligible).length}}));
console.log('Exhibition walls: New Creations '+latest.basis+' '+latest.works.map(w=>w.title_de+' ('+w.year+')').join(' / ')+'; random archive pool '+works.filter(eligible).length);await writeFile('dist/artwork-quality.json',JSON.stringify({below768:smallCount,works:quality,baseAtlas:{path:atlasPath,bytes:atlas.length,estimatedGpuBytes:baseGpu,count:baseTiles.length,width:atlasWidth,height:atlasHeight}},null,2));console.log('Artwork quality: '+smallCount+' of '+hanging(rooms).length+' exhibited sources have longest edge below 768 px. No upscaling.');
await bakeMuseum();
// Decode the checked-in reproducible voice assets; no TTS dependency at deploy time.
const voice=JSON.parse(await readFile('walk-v2/audio/voice-assets.json','utf8'));
await mkdir('dist/audio',{recursive:true});
for(const name of ['initializing','construct','ready']){const clip=voice.clips?.[name];if(!clip||typeof clip.base64!=='string')throw Error('Voice clip missing: '+name);const bytes=Buffer.from(clip.base64,'base64');if(bytes.length!==clip.bytes||createHash('sha256').update(bytes).digest('hex')!==clip.sha256)throw Error('Voice clip integrity failure: '+name);await writeFile('dist/audio/'+name+'.mp3',bytes)}
console.log('Signal: three verified original voice clips.');
await writeFile('dist/robots.txt','User-agent: *\nDisallow: /\n');
for(const f of ['gallery.css','gallery.js','gallery-core.mjs','spatial-gallery.mjs'])await rm('dist/'+f,{force:true});
for(const f of ['index.html','walk.css','walk.mjs','walk-core.mjs','gallery-nav.css','gallery-nav.mjs','islands.mjs','gallery-intro.mjs','intro-clock.mjs','streaming.mjs','gallery-textures.mjs','museum-light.mjs','museum-materials.mjs','wall-model.mjs','random-wall.mjs','atrium.mjs','collection-cycle.mjs','simulation-audio.mjs','manual-motion.mjs','simulation-compass.mjs','identity-v44.css','compass-v44.css','view-v44.mjs','guide-v44.css','guide-v44.mjs','feature-light-v44.mjs','mouse-look-v44.mjs'])await cp('walk-v2/'+f,'dist/'+f);
const guide=await readFile('walk-v2/guide-v44.html','utf8'),html=await readFile('dist/index.html','utf8');if(!html.includes('<!-- GUIDE_V44 -->'))throw Error('Guide insertion point missing');await writeFile('dist/index.html',html.replace('<!-- GUIDE_V44 -->',()=>guide));
await cp('walk-v2/intro-linen.svg','dist/assets/intro-linen.svg');
await cp('walk-v2/identity-assets','dist/identity-assets',{recursive:true,filter:src=>!src.endsWith('README.md')});
await access('dist/assets/fonts/collletttivo/OrticaLinear-Light.woff2');
await mkdir('dist/vendor',{recursive:true});
for(const f of ['three.module.min.js','three.core.min.js'])await cp('node_modules/three/build/'+f,'dist/vendor/'+f);
await cp('node_modules/three/LICENSE','dist/vendor/THREE-LICENSE.txt');
await access('dist/assets/fonts/collletttivo/ApfelGrotezk-Regular.woff2');
console.log('LIVE GALLERY: '+hanging(rooms).length+' exhibited works + 5 editorial islands in '+rooms.length+' rooms; '+works.length+' archive works validated.');
