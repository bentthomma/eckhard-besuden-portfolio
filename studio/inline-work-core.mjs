// Only metadata of existing works is edited. Asset identity, placement and drafts stay intact.
export const inlineFields=['title_de','year','technique_de','dimensions','description_de'];
export function inlineMetadata(values){
 const fields={};for(const key of inlineFields){const value=String(values[key]??'').trim();
 if(key==='year'){if(value&&!/^\d{4}$/.test(value))throw Error('Bitte ein vierstelliges Jahr eingeben.');fields[key]=value?Number(value):null;continue}
 const max=key==='description_de'?4000:key==='dimensions'?100:200;if(value.length>max)throw Error('Eingabe zu lang.');
 if(key==='title_de'&&!value)throw Error('Bitte einen Titel eingeben.');fields[key]=value;}
 return fields;
}
export function applyLocalMetadata(works,state){
 for(const w of works){const record=state.items?.[w._studioId||w.path];if(!record?.published)continue;
  if(record.inlineMetadata)for(const key of inlineFields)if(Object.hasOwn(record.published,key))w[key]=record.published[key];
  if(record.previewImageReplacement&&record.published.imageBlob instanceof Blob){for(const key of ['imageBlob','imageKey','width','height','variants','_previewImageReplacement'])w[key]=record.published[key];}
 }
 return works;
}

// The preview intake stores original bytes without resampling or editing the image.
export const MAX_UPLOAD_BYTES=15*1024*1024,MAX_UPLOAD_PIXELS=40_000_000;
const EXT=Object.freeze({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'});
export const isLocalWorkId=id=>typeof id==='string'&&/^local-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export function imageMime(bytes){
 const b=new Uint8Array(bytes);
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
 if(b.length>=12&&[82,73,70,70].every((v,i)=>b[i]===v)&&[87,69,66,80].every((v,i)=>b[8+i]===v))return 'image/webp';
 return '';
}
export function validateImageBounds(width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>MAX_UPLOAD_PIXELS)throw Error('Das Bild darf maximal 40 Megapixel haben.');
}
export function previewWork({id,imageBlob,width,height,category,fields}){
 if(!isLocalWorkId(id))throw Error('Ungültige Werk-ID.');
 if(!(imageBlob instanceof Blob)||!Object.hasOwn(EXT,imageBlob.type)||!imageBlob.size||imageBlob.size>MAX_UPLOAD_BYTES)throw Error('Bitte ein JPG-, PNG- oder WebP-Bild bis 15 MB wählen.');
 validateImageBounds(width,height);
 return {_studioId:id,file:id+'.'+EXT[imageBlob.type],category,...inlineMetadata(fields),width,height,imageBlob,imageKey:id,variants:[]};
}
export function localIntakeWorks(state){
 return Object.entries(state.items||{}).filter(([id,r])=>isLocalWorkId(id)&&r?.inlineIntake===true&&!r.hidden&&r.published?._studioId===id&&r.published.imageBlob instanceof Blob).sort((a,b)=>(a[1].created||0)-(b[1].created||0)||a[0].localeCompare(b[0])).map(([,r])=>r.published);
}
