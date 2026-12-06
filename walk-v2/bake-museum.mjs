import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {ROOMS,clamp} from './walk-core.mjs';
import {FACES,LIGHT_RANGE,atlasLayout,solveRoom,sampleBakedIrradiance,materialSample,exhibitProbes,featureFields,DIRECT_STEP,DISPLAY_KNEE,DISPLAY_LIMIT,panelPowers,compactLightLayout,encodeLight12,LIGHT_DETAIL_ENCODING} from './museum-light.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex').slice(0,20),byte=v=>Math.round(clamp(v,0,1)*255);
export async function bakeMuseum(out='dist'){
 await mkdir(out+'/architecture',{recursive:true});const layout=atlasLayout(),{width,height,tiles}=layout,raw=Buffer.alloc(width*height*3),ranges=[];
 const solutions=Array.from({length:ROOMS},(_,room)=>solveRoom(room));
 for(let room=0;room<ROOMS;room++){const s=solutions[room];let lo=Infinity,hi=0;
 for(const face of FACES){const t=tiles[room+':'+face];for(let j=-t.pad;j<t.h+t.pad;j++)for(let i=-t.pad;i<t.w+t.pad;i++){const u=clamp(i/(t.w-1),0,1),v=1-clamp(j/(t.h-1),0,1),e=sampleBakedIrradiance(solutions,room,face,u,v),k=((t.y+j)*width+t.x+i)*3;lo=Math.min(lo,e);hi=Math.max(hi,e);raw[k]=byte(e/LIGHT_RANGE);raw[k+1]=raw[k];raw[k+2]=raw[k]}}ranges.push({room,patches:s.patches.length,panelPowers:panelPowers(room),bounces:s.bounces,min:lo,max:hi,transport:s.transport,featurePatches:s.patches.filter(p=>p.face.startsWith('feature:')).length,probes:exhibitProbes(s),directSamples:Object.values(s.directGrids).reduce((n,g)=>n+g.values.length,0),featureFields:featureFields(s)})}
 const light=await sharp(raw,{raw:{width,height,channels:3}}).png({compressionLevel:9}).toBuffer(),lightPath='architecture/irradiance-'+hash(light)+'.png';await writeFile(out+'/'+lightPath,light);
 // Retain the old lightPath/layout for older consumers, but the current
 // loader prefers the smaller, higher-precision atlas. Only one is fetched.
 const detailLayout=compactLightLayout(),detailRaw=Buffer.alloc(detailLayout.width*detailLayout.height*3);
 for(let room=0;room<ROOMS;room++)for(const face of FACES){const t=detailLayout.tiles[room+':'+face];for(let j=-t.pad;j<t.h+t.pad;j++)for(let i=-t.pad;i<t.w+t.pad;i++){
  const e=sampleBakedIrradiance(solutions,room,face,clamp(i/(t.w-1),0,1),1-clamp(j/(t.h-1),0,1)),k=((t.y+j)*detailLayout.width+t.x+i)*3;
  const [r,g]=encodeLight12(e);detailRaw[k]=r;detailRaw[k+1]=g;
 }}
 const detailLight=await sharp(detailRaw,{raw:{width:detailLayout.width,height:detailLayout.height,channels:3}}).png({compressionLevel:9}).toBuffer(),detailPath='architecture/irradiance-rg12-'+hash(detailLight)+'.png';await writeFile(out+'/'+detailPath,detailLight);
 const materials={};for(const kind of ['plaster','stone']){const size=768,albedo=Buffer.alloc(size*size*3),normal=Buffer.alloc(size*size*3),roughness=Buffer.alloc(size*size*3),detail=Buffer.alloc(size*size*3),eps=1/size,tileMeters=kind==='stone'?2.5:1.2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=(x+.5)/size,v=(y+.5)/size,s=materialSample(kind,u,v),k=(y*size+x)*3;for(let c=0;c<3;c++)albedo[k+c]=byte(s.rgb[c]);const dx=clamp((materialSample(kind,u+eps,v).height-materialSample(kind,u-eps,v).height)/(2*eps*tileMeters),-.35,.35),dy=clamp((materialSample(kind,u,v+eps).height-materialSample(kind,u,v-eps).height)/(2*eps*tileMeters),-.35,.35),m=Math.hypot(dx,dy,1);normal[k]=byte(.5-dx/(2*m));normal[k+1]=byte(.5+dy/(2*m));normal[k+2]=byte(.5+1/(2*m));roughness[k]=roughness[k+1]=roughness[k+2]=byte(s.roughness);detail[k]=normal[k];detail[k+1]=normal[k+1];detail[k+2]=roughness[k]}
 for(const [name,data] of [['albedo',albedo],['normal',normal],['roughness',roughness],['detail',detail]]){const image=await sharp(data,{raw:{width:size,height:size,channels:3}}).png({compressionLevel:8}).toBuffer(),path='architecture/'+kind+'-'+name+'-'+hash(image)+'.png';await writeFile(out+'/'+path,image);(materials[kind]??={})[name]=path}}
 const manifest={version:2,method:'V4.4 neutral recess-clipped area quadrature + visibility-tested reciprocal diffuse exchange (4 bounces) + first-order portal proxy + .24 m direct receiver grid + opening-aware floor contact + matched threshold irradiance + indirect-weighted exposure',directStep:DIRECT_STEP,architectureDisplay:{curve:'neutral rational shoulder',knee:DISPLAY_KNEE,limit:DISPLAY_LIMIT},range:LIGHT_RANGE,lightPath,layout,lightDetail:{path:detailPath,encoding:LIGHT_DETAIL_ENCODING,layout:detailLayout},materialDetailEncoding:'normal-xy-roughness-b',materials,ranges};
 await writeFile(out+'/architecture.json',JSON.stringify(manifest));console.log('Museum light bake: '+JSON.stringify({rooms:ranges,atlas:[width,height],atlasBytes:light.length,detailAtlas:[detailLayout.width,detailLayout.height],detailAtlasBytes:detailLight.length,materials:Object.keys(materials)}));return manifest;
}
