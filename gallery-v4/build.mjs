import {readFile,writeFile,mkdir,cp,rm,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {geometry,catalogue,cellAt,tileBox,screenBox,intersects,windowCells,LIMITS} from './components/world-layout.mjs';
import {packWorld,packedWindow,visibleArtArea,openingEdgeDistances,editorialClearance} from './components/packed-world.mjs';
const root=process.cwd(), out=path.join(root,'dist');
const {BOARD_ASSETS,ROOM_ART}=await import('./components/editorial-data.mjs');
const rawSource=JSON.parse(await readFile('bilder-metadaten.json','utf8'));
if(!Array.isArray(rawSource)||!rawSource.length)throw new Error('No artwork metadata');
// Exact public catalogue exclusions confirmed by the user. Keep source archive intact.
const excludedNotices=new Set(['assets/bilder/frauen/2022-hadiissharifi.jpg','assets/bilder/tiere/2025-beppo-testbild.jpg','assets/bilder/frauen/2025-sixtinische-madonna.jpg','assets/bilder/sonstige/2009-4artists.jpg']);
const source=rawSource.filter(w=>!excludedNotices.has(w.path));
for(const [id,asset] of Object.entries(BOARD_ASSETS)){if(excludedNotices.has(asset))throw Error('Excluded editorial asset '+id);await readFile(asset);if(id==='partner'&&!source.some(w=>w.path===asset))throw Error('Unknown artwork key visual '+id);}
for(const art of ROOM_ART){if(excludedNotices.has(art.path)||!source.some(w=>w.path===art.path))throw Error('Unapproved room artwork '+art.path);await readFile(art.path);}
console.log('Editorial placeholder exclusions: '+(rawSource.length-source.length));
if(!source.length)throw new Error('No artwork after exclusions');
if(source.some(w=>excludedNotices.has(w.path)))throw Error('Excluded preview image in public catalogue');
function jpegSize(b){if(b[0]!==255||b[1]!==216)return null;let p=2;while(p+3<b.length){while(b[p]===255)p++;const mark=b[p++];if(mark===217||mark===218)break;if(mark===1||(mark>=208&&mark<=215))continue;const length=b.readUInt16BE(p);if(length<2||p+length>b.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(mark)&&length>=7)return {height:b.readUInt16BE(p+3),width:b.readUInt16BE(p+5)};p+=length;}return null;}
const records=[];const errors=[];const keys=new Set();
for(const w of source){if(typeof w.path!=='string'||!w.path.startsWith('assets/bilder/')||w.path.split('/').includes('..'))throw new Error('Invalid artwork path');if(keys.has(w.category+'/'+w.file))throw new Error('Duplicate artwork '+w.file);keys.add(w.category+'/'+w.file);try{const size=jpegSize(await readFile(w.path));if(!size||!size.width||!size.height)throw new Error('Unknown image dimensions');records.push({...w,...size});}catch(e){errors.push(w.path+': '+e.message);}}
if(errors.length)console.warn('Excluded inaccessible images:',errors.join('\n'));
if(records.length!==source.length)throw new Error('Artwork assets missing or invalid');
const cats=['abstrakt','seebilder','frauen','blumen','sonstige','tiere'];
const pools=cats.map(c=>records.filter(w=>w.category===c).sort((a,b)=>(Number(b.year)||0)-(Number(a.year)||0)||a.file.localeCompare(b.file)));
const used=new Set(),featured=[];
for(let round=0;round<5;round++)for(const i of [0,0,1,2,3,0,5,4]){const pool=pools[i];const w=pool.find(x=>!used.has(x.path)&&!/(zertifikat|flanell|schirm|testbild|tragebeutel)/i.test(x.file));if(w){featured.push(w);used.add(w.path);}}
const ordered=[...featured,...records.filter(w=>!used.has(w.path)).sort((a,b)=>(Number(b.year)||0)-(Number(a.year)||0)||a.file.localeCompare(b.file))];
if(ordered.length!==records.length)throw new Error('Artwork ordering mismatch');
// Validate the actual first-ring JPEGs, not only synthetic ratio fixtures.
const world=catalogue(ordered),viewports=[[320,568],[390,844],[768,1024],[844,390],[1440,900],[2560,1080]];
const checks=[];
for(const [w,h] of viewports){
 const g=geometry(w,h),camera={x:0,y:0};
 const center=screenBox(tileBox(cellAt(world,0,0),0,0,g,world),camera,g);
 if(center.x<0||center.y<0||center.x+center.width>w+1e-7||center.y+center.height>h+1e-7)throw Error('Identity outside viewport '+w+'x'+h);
 const ring=[];
 for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
  if(!col&&!row)continue;const c=cellAt(world,col,row);if(c?.kind!=='work')throw Error('Missing art ring cell');
  const r=screenBox(tileBox(c,col,row,g,world),camera,g);
  if(!intersects(r,w,h))throw Error('Artwork outside opening viewport '+w+'x'+h+': '+c.work.path);
  const visibleWidth=Math.max(0,Math.min(w,r.x+r.width)-Math.max(0,r.x)),visibleHeight=Math.max(0,Math.min(h,r.y+r.height)-Math.max(0,r.y));
  ring.push({path:c.work.path,width:c.work.width,height:c.work.height,visibleWidth:Math.round(visibleWidth*10)/10,visibleHeight:Math.round(visibleHeight*10)/10});
 }
 const near=windowCells(world,camera,g,LIMITS.margin,LIMITS.maxNodes),lite=windowCells(world,camera,g,LIMITS.lowMargin,LIMITS.lowMaxNodes);
 if(near.length>LIMITS.maxNodes||lite.length>LIMITS.lowMaxNodes)throw Error('Initial virtual window overflow');
 const packed=packWorld(ordered,g),packedItems=packedWindow(packed,camera,LIMITS.margin,LIMITS.maxNodes),packedLite=packedWindow(packed,camera,LIMITS.lowMargin,LIMITS.lowMaxNodes);
 const central=packedItems.find(i=>i.cell.id==='intro'&&i.visible);
 if(!central||Math.abs(central.box.x+central.box.width/2)>1e-7||Math.abs(central.box.y+central.box.height/2)>1e-7)throw Error('Packed identity not centred '+w+'x'+h);
 const boxes=packedItems.filter(i=>i.visible&&i.cell.kind==='work').map(i=>screenBox(i.box,camera,g));
 const titleRect=screenBox(central.box,camera,g);
 if(boxes.some(b=>Math.min(b.x+b.width,titleRect.x+titleRect.width)-Math.max(b.x,titleRect.x)>1e-7&&Math.min(b.y+b.height,titleRect.y+titleRect.height)-Math.max(b.y,titleRect.y)>1e-7))throw Error('Artwork underneath reserved wordmark '+w+'x'+h);
 if(packed.items.filter(i=>i.cell.kind==='work').length!==ordered.length)throw Error('Reserved wordmark lost a catalogue work');
 const openingEditorial=packedItems.filter(i=>i.visible&&i.cell.kind==='module'&&i.cell.id!=='intro');
 if(openingEditorial.length)throw Error('Editorial island in initial artwork zone '+w+'x'+h);
 for(const id of ['about','exhibitions','partner','contact'])if(!packed.anchors.has(id))throw Error('Missing editorial anchor '+id+' '+w+'x'+h);
 const contacts=packed.items.filter(i=>i.cell.id==='contact');
 if(contacts.length!==1)throw Error('Expected exactly one contact island');
 const cb=contacts[0].box,contactClearance=Math.min(...[-packed.periodY,0,packed.periodY].map(y=>Math.max(0,cb.y+y,-(cb.y+cb.height+y))));
 if(contactClearance<h*editorialClearance('contact')-1e-6)throw Error('Contact too close to opening '+w+'x'+h);
 for(const item of packed.items.filter(i=>i.cell.kind==='module'&&i.cell.id!=='intro')){const b=item.box;const clearance=Math.min(...[-packed.periodY,0,packed.periodY].map(y=>Math.max(0,b.y+y,-(b.y+b.height+y))));if(clearance<h*editorialClearance(item.cell.id)-1e-6)throw Error('Editorial island too close: '+item.cell.id+' '+w+'x'+h);}
 const edgeDistances=openingEdgeDistances(packedItems,g,camera);
 if(!boxes.length||Object.values(edgeDistances).some(d=>d>packed.gap+1e-6))throw Error('Packed opening leaves more than one designed gutter at '+w+'x'+h+': '+JSON.stringify(edgeDistances));
 checks.push({viewport:[w,h],ring,normalNodes:near.length,liteNodes:lite.length,packed:{edgeDistances,identity: titleRect,identityArtworkOverlap:0,openingEditorial:openingEditorial.length,contactClearance,visibleWorks:boxes.length,normalNodes:packedItems.length,liteNodes:packedLite.length,coverage:Math.round(visibleArtArea(packedItems,g,camera)*1000)/10,previousCoverage:Math.round(visibleArtArea(near,g,camera)*1000)/10}});
}
console.log('Real opening geometry: '+checks.length+'/'+viewports.length+' viewports; packed art within one designed gutter of all four edges.');
console.log('Packed coverage: '+JSON.stringify(checks.map(x=>({viewport:x.viewport,...x.packed}))));

const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const first=ordered.slice(0,0).map((w,i)=>{const title=esc(w.title_de||w.file),key=esc(w.category+'/'+w.file),url='/'+w.path.split('/').map(encodeURIComponent).join('/');return '<button type="button" class="art" data-key="'+key+'" aria-label="'+title+'"><img src="'+esc(url)+'" alt="'+title+'" width="'+w.width+'" height="'+w.height+'" loading="'+(i<4?'eager':'lazy')+'" decoding="async"><span class="art-label">'+title+'</span></button>';}).join('');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});await mkdir(path.join(out,'lab'),{recursive:true});await writeFile(path.join(out,'lab/opening-geometry.json'),JSON.stringify({count:ordered.length,checks},null,2));
const html=await readFile('gallery-v4/index.html','utf8');
if(!html.includes('<!-- INITIAL_GALLERY -->'))throw new Error('Missing initial gallery marker');
await writeFile(path.join(out,'index.html'),html.replace('<!-- INITIAL_GALLERY -->','<div class="wall">'+first+'</div>'));
const digest=async p=>createHash('sha256').update(await readFile(p)).digest('hex');
let variants={};
try{variants=JSON.parse(await readFile('assets/derived/manifest.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
for(const w of ordered){const entry=variants[w.path];if(!entry)continue;if(entry.source_sha256!==await digest(w.path))throw Error('Derivative source checksum mismatch '+w.path);const approved=[];
 for(const v of entry.variants||[]){if(!['gallery','approved-detail'].includes(v.kind)||typeof v.path!=='string'||!v.path.startsWith('assets/derived/')||v.path.split('/').includes('..')||!Number.isFinite(v.width)||!Number.isFinite(v.height)||v.width<=0||v.height<=0||!v.sha256)throw Error('Invalid derivative manifest '+w.path);
 if(v.kind==='approved-detail'&&(!v.reviewer||!v.candidate_sha256||!v.model))throw Error('Unreviewed AI detail '+w.path);
 if(v.sha256!==await digest(v.path))throw Error('Derivative checksum mismatch '+v.path);approved.push(v);}
 w.variants=approved;
}
if(Object.keys(variants).length)await cp('assets/derived',path.join(out,'assets/derived'),{recursive:true});
console.log('Reviewed AI detail variants: '+ordered.filter(w=>w.variants?.some(v=>v.kind==='approved-detail')).length);
await writeFile(path.join(out,'works.json'),JSON.stringify(ordered));
await cp('gallery-v4/gallery.css',path.join(out,'gallery.css'));await cp('gallery-v4/gallery.js',path.join(out,'gallery.js'));await cp('gallery-v4/gallery-core.mjs',path.join(out,'gallery-core.mjs'));await cp('gallery-v4/components',path.join(out,'components'),{recursive:true});await cp('gallery-v4/lab',path.join(out,'lab'),{recursive:true});await cp('docs/references/wordmark-selected.png',path.join(out,'lab/wordmark-selected.png'));
await mkdir(path.join(out,'assets'),{recursive:true});await cp('assets/gallery-bg.webp',path.join(out,'assets/gallery-bg.webp'));
await cp('assets/bilder',path.join(out,'assets/bilder'),{recursive:true,filter:p=>!excludedNotices.has(path.relative(root,path.resolve(p)).split(path.sep).join('/'))});await cp('assets/fonts',path.join(out,'assets/fonts'),{recursive:true,filter:s=>!s.endsWith('.ttf')});
console.log('Gallery built: '+ordered.length+' / '+source.length+' artwork records; '+errors.length+' missing or invalid images.');
