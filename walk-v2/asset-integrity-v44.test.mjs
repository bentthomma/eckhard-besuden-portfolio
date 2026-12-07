import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,symlink,rm,readFile,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {hanging} from './islands.mjs';

const repo=resolve(fileURLToPath(new URL('../',import.meta.url)));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function under(root,path){
 assert(typeof path==='string'&&path.length>0&&!path.includes('\\')&&!path.split('/').includes('..'),'Unsafe asset path: '+path);
 const full=resolve(root,path);assert(full.startsWith(root+sep),'Path escapes root: '+path);return full;
}
function unique(items, label){assert.equal(new Set(items).size,items.length,label)}
function inside(r,w,h){return Number.isInteger(r.x)&&Number.isInteger(r.y)&&Number.isInteger(r.width)&&Number.isInteger(r.height)&&r.x>=0&&r.y>=0&&r.width>0&&r.height>0&&r.x+r.width<=w&&r.y+r.height<=h}
function overlap(a,b){return a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height}
function aspectOK(w,h,sw,sh){return Math.min(Math.abs(w-h*sw/sh),Math.abs(h-w*sh/sw))<=1.01}
async function imageSize(path){const m=await sharp(path).metadata();assert(m.width>0&&m.height>0,'Invalid image: '+path);return m}
test('ASSET-P01: independent complete built archive bytes and generated artwork texture geometry',{timeout:180000},async()=>{
 const temp=await mkdtemp(join(tmpdir(),'besuden-asset-audit-'));
 try{
  for(const name of ['assets','walk-v2','gallery-v2','node_modules','bilder-metadaten.json']){
   await symlink(join(repo,name),join(temp,name),name.endsWith('.json')?'file':'junction');
  }
  await promisify(execFile)(process.execPath,[join(repo,'walk-v2/build.mjs')],{cwd:temp,timeout:120000,maxBuffer:8*1024*1024});
  const dist=resolve(temp,'dist'),json=async path=>JSON.parse(await readFile(join(dist,path),'utf8'));
  const source=JSON.parse(await readFile(join(repo,'bilder-metadaten.json'),'utf8'));
  const archive=await json('works.json'),rooms=await json('rooms.json'),quality=await json('artwork-quality.json');
  assert.equal(archive.length,source.length);assert.equal(archive.length,758,'ASSET-P01 baseline source count');
  unique(source.map(w=>w.path),'Source paths');unique(archive.map(w=>w.path),'Built archive paths');
  unique(archive.map(w=>w.category+'/'+w.file),'Built archive record keys');
  const sourceByPath=new Map(source.map(w=>[w.path,w]));
  assert.deepEqual([...archive.map(w=>w.path)].sort(),[...sourceByPath.keys()].sort());
  let bytes=0;const hashes=new Map();
  for(const w of archive){
   const original=sourceByPath.get(w.path);
   for(const [key,value] of Object.entries(original))assert.deepEqual(w[key],value,'Archive metadata '+w.path+' '+key);
   assert(w.path.startsWith('assets/bilder/'));
   const raw=await readFile(under(repo,w.path)),built=await readFile(under(dist,w.path));
   const sha=digest(raw);assert.equal(digest(built),sha,'Original bytes changed: '+w.path);
   const m=await imageSize(under(dist,w.path));assert.equal(m.width,w.width,'Archive width '+w.path);assert.equal(m.height,w.height,'Archive height '+w.path);
   bytes+=raw.length;const group=hashes.get(sha)||[];group.push(w.path);hashes.set(sha,group);
  }
  assert.equal(rooms.length,3);assert.equal(rooms.flat().length,30);unique(rooms.flat().map(w=>w.path),'Room record paths');
  const displayed=hanging(rooms);assert.equal(displayed.length,24);unique(displayed.map(w=>w.path),'Displayed original paths');
  const atlas=quality.baseAtlas;assert.equal(atlas.count,24);
  const atlasFile=under(dist,atlas.path),atlasBytes=await readFile(atlasFile),atlasImage=await imageSize(atlasFile);
  assert.equal(atlas.path,'textures/base-'+digest(atlasBytes).slice(0,20)+'.webp');
  assert.equal(atlas.bytes,atlasBytes.length);assert.equal(atlasImage.width,atlas.width);assert.equal(atlasImage.height,atlas.height);
  const rectangles=[],generated=new Set();let variantCount=0;
  for(const w of displayed){
   const sourceBytes=await readFile(under(repo,w.path));
   assert.equal(digest(await readFile(under(dist,w.path))),digest(sourceBytes),'Exhibited original mismatch '+w.path);
   const m=await imageSize(under(repo,w.path)),sw=m.orientation>=5&&m.orientation<=8?m.height:m.width,sh=m.orientation>=5&&m.orientation<=8?m.width:m.height;
   assert.equal(w.width,sw);assert.equal(w.height,sh);const longest=Math.max(sw,sh);
   const base=w.base;assert.equal(base.atlas,atlas.path);assert(inside(base,atlas.width,atlas.height),'Atlas bounds '+w.path);
   assert.equal(base.edge,Math.max(base.width,base.height));assert(base.width<=sw&&base.height<=sh);assert(aspectOK(base.width,base.height,sw,sh),'Atlas aspect '+w.path);
   assert(rectangles.every(r=>!overlap(r,base)),'Overlapping atlas tile '+w.path);rectangles.push(base);
   const expected=quality.works.find(q=>q.path===w.path);assert(expected,'Missing quality record '+w.path);assert.equal(expected.width,sw);assert.equal(expected.height,sh);
   assert(Array.isArray(w.variants));let previous=base.edge;
   for(const v of w.variants){
    const variantPath=under(dist,v.path),vm=await imageSize(variantPath),size=await stat(variantPath);
    assert.equal(vm.width,v.width);assert.equal(vm.height,v.height);assert.equal(size.size,v.bytes);
    assert.equal(v.edge,Math.max(v.width,v.height));assert(v.edge>previous&&v.edge<=longest,'Non-increasing or enlarged variant '+w.path);
    assert(v.width<=sw&&v.height<=sh&&aspectOK(v.width,v.height,sw,sh),'Variant ratio or enlargement '+w.path);
    if(v.path!==w.path){assert(v.path.startsWith('textures/'));assert.equal(vm.format,'webp');generated.add(v.path)}
    previous=v.edge;variantCount++;
   }
  }
  assert.equal(quality.works.length,24);unique(quality.works.map(w=>w.path),'Quality paths');
  const duplicateGroups=[...hashes.entries()].filter(([,paths])=>paths.length>1).map(([sha256,paths])=>({sha256,paths}));
  console.log('ASSET_INTEGRITY:'+JSON.stringify({archive:archive.length,uniquePaths:archive.length,originalBytes:bytes,distinctImageHashes:hashes.size,duplicateGroups,displayed:displayed.length,atlas:{path:atlas.path,width:atlas.width,height:atlas.height,nonOverlappingTiles:rectangles.length},variantCount,generatedFiles:generated.size}));
 }finally{await rm(temp,{recursive:true,force:true})}
});
