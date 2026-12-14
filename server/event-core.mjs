// Strict input, date-only UTC validation; no client-supplied visibility or role.
export const EVENT_ID=/^(?:konstanz-2026-11|event-[a-z0-9-]{1,90}|source-[a-f0-9]{32})$/i;
export function dateOK(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||s>'2199-12-31')return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s}
export function eventInput(a){
 if(!a||typeof a!=='object'||!EVENT_ID.test(a.id||'')||!['saveEvent','cancelEvent','restoreEvent'].includes(a.type))throw Error('Ungültige Terminaktion.');
 const rev=a.expectedRevision;if(!Number.isInteger(rev)||rev<0||rev>2147483646)throw Error('Bitte Termin erneut öffnen.');
 if(a.type!=='saveEvent'){if(!rev)throw Error('Termin nicht gefunden.');return {type:a.type,id:a.id,expectedRevision:rev}}
 const e=a.event||{},title=typeof e.title==='string'?e.title.trim():'',venue=typeof e.venue==='string'?e.venue.trim():'';
 if(!title||!venue||title.length>200||venue.length>200||!dateOK(e.startDate)||!dateOK(e.endDate)||e.endDate<e.startDate)throw Error('Bitte Titel, Ort und gültige Daten eingeben.');
 const sourceKey=e.sourceKey||null,sourceDescription=typeof e.sourceDescription==='string'?e.sourceDescription.slice(0,1200):null;
 if(sourceKey!==null&&(!/^[a-f0-9]{32}$/.test(sourceKey)||a.id!=='source-'+sourceKey))throw Error('Ungültige Quelle.');
 return {type:a.type,id:a.id,expectedRevision:rev,event:{title,venue,startDate:e.startDate,endDate:e.endDate,sourceKey,sourceDescription}}
}
export function toEvent(r,privateView=false){
 const e={id:r.id,title:r.title,venue:r.venue,startDate:String(r.start_date).slice(0,10),endDate:String(r.end_date).slice(0,10),cancelled:r.cancelled===true};
 if(privateView){e.visible=r.visible===true;e.revision=r.revision;if(r.source_key){e.sourceKey=r.source_key;e.sourceDescription=r.source_description||''}}
 return e
}

// Shared exhibition writes remain owner-only until explicit gallery capabilities exist.
export function mayWriteSharedExhibition(session){return session?.role==='owner'}

// Private exhibition metadata is restricted to the platform owner.
export function mayReadPrivateExhibitions(session){return session?.role==='owner'}
