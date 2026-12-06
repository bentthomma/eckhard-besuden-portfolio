import {parse} from 'parse5';
import {createHash} from 'node:crypto';
import {parseExhibitionDate} from '../admin-lab/exhibition-dates.mjs';
export const SOURCE='https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch';
const clean=s=>s.replace(/\s+/g,' ').trim();
function content(n,root=true){
 if(n.nodeName==='#text')return n.value||'';
 if(['script','style','noscript','svg'].includes(n.nodeName)||(!root&&n.nodeName==='table'))return '';
 if(n.nodeName==='br')return ' ';
 return (n.childNodes||[]).map(x=>content(x,false)).join(' ');
}
function walk(n,fn){fn(n);for(const x of n.childNodes||[])walk(x,fn)}
const dateCell=s=>s.length<=100&&/^\d[\d.\s–—-]+$/.test(s)&&s.includes('.');
export function parseSource(html){
 if(typeof html!=='string'||html.length>1500000)throw Error('Quellformat ungültig.');
 const doc=parse(html),found=new Map();
 walk(doc,n=>{
  if(n.nodeName!=='tr')return;
  const cells=(n.childNodes||[]).filter(x=>x.nodeName==='td'||x.nodeName==='th').map(x=>clean(content(x))).filter(Boolean);
  let raw='',description='';
  const i=cells.findIndex(dateCell);
  if(i>=0){raw=cells[i];description=clean(cells.slice(i+1).join(' '))}
  else for(const cell of cells){
   const m=/^(\d[\d.\s–—-]*\d{2,4})\s+(\D.+)$/.exec(cell);
   if(m&&m[1].includes('.')&&m[1].length<=100){raw=clean(m[1]);description=clean(m[2]);break}
  }
  if(!raw||!description||description.length>1200)return;
  const dates=parseExhibitionDate(raw),milestone=/\b(label|artist recognition|auszeichnung|preisverleihung|burda apero)\b/i.test(description);
  const key=createHash('sha256').update(raw.normalize('NFKC').replace(/\s+/g,'')+'\n'+description.normalize('NFKC').toLocaleLowerCase('de')).digest('hex').slice(0,32);
  const known=/^Bürgersaal Konstanz Einzelausstellung\b/i.test(description);
  found.set(key,{sourceKey:key,rawDate:raw,description,title:known?'Einzelausstellung':'Ausstellung',venue:known?'Bürgersaal Konstanz':description,startDate:dates.ok?dates.startDate:null,endDate:dates.ok?dates.endDate:null,review:!dates.ok||dates.requiresReview===true||milestone,reason:milestone?'Kein eindeutiger Ausstellungstermin':!dates.ok?'Datum prüfen':dates.requiresReview?'Jahreswechsel prüfen':null,source:SOURCE});
 });
 if(found.size<3||found.size>250)throw Error('Terminstruktur der Quelle nicht sicher erkannt.');
 return [...found.values()];
}
export async function fetchExhibitionSource(){
 const signal=AbortSignal.timeout(9000);
 const response=await fetch(SOURCE,{signal,redirect:'error',headers:{'Accept':'text/html','User-Agent':'BesudenStudio/1.0 (public exhibition calendar)'}});
 if(!response.ok||!/^text\/html\b/i.test(response.headers.get('content-type')||''))throw Error('Quelle ist nicht erreichbar.');
 const reader=response.body.getReader();const parts=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>1500000)throw Error('Quelle ist zu gross.');parts.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 const buffer=Buffer.concat(parts),header=response.headers.get('content-type')||'',hint=buffer.subarray(0,2048).toString('latin1'),latin=/charset\s*=\s*["']?(?:iso-8859-1|windows-1252)/i.test(header+' '+hint);
 let page;try{page=new TextDecoder(latin?'windows-1252':'utf-8',{fatal:true}).decode(buffer)}catch{page=new TextDecoder('windows-1252').decode(buffer)}
 return {source:SOURCE,fetchedAt:new Date().toISOString(),rows:parseSource(page)};
}
