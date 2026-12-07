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
 for(const w of works){const record=state.items?.[w._studioId||w.path];if(!record?.inlineMetadata||!record.published)continue;
  for(const key of inlineFields)if(Object.hasOwn(record.published,key))w[key]=record.published[key];
 }
 return works;
}
