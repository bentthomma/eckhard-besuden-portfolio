import {emptyState,unionCatalog,publicCatalog,roomProjection,eventsFor,visibleEvents,idOf} from './catalog-core.mjs';
const DB=(document.documentElement.dataset.studioPreview==="true"||document.documentElement.dataset.accessPreview==="true")?"besuden-studio-preview-202612":"besuden-studio-design-202612", STORE="catalog", KEY="state";
let opening,basePromise,roomPromise;
const urls=new Map();
function database(){
 if(!opening)opening=new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(Error("Lokaler Speicher ist nicht verfügbar."));return}
 const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};
 req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)};
 req.onerror=()=>reject(req.error||Error("Lokaler Speicher ist nicht verfügbar."));req.onblocked=()=>reject(Error("Bitte andere Studio-Fenster schliessen."));
 }).catch(e=>{opening=null;throw e});return opening;
}
export async function readState(){const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly"),req=tx.objectStore(STORE).get(KEY);req.onsuccess=()=>resolve(req.result||emptyState());req.onerror=()=>reject(req.error)})}
export async function mutate(transform){
 const db=await database();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE),req=store.get(KEY);let result,err;
 req.onsuccess=()=>{try{result=transform(req.result||emptyState());store.put(result,KEY)}catch(e){err=e;tx.abort()}};
 tx.oncomplete=()=>{notify();resolve(result)};tx.onabort=()=>reject(err||tx.error||Error("Nicht gespeichert. Deine Eingabe bleibt geöffnet."));tx.onerror=()=>{};});
}
export function reset(){return mutate(()=>emptyState())}
function notify(){try{localStorage.setItem(DB+"-change",String(Date.now())+Math.random())}catch{}}
export function onChange(fn){window.addEventListener("storage",e=>{if(e.key===DB+"-change")fn()})}
async function json(path){const r=await fetch(path);if(!r.ok)throw Error("Werkbestand konnte nicht geladen werden.");return r.json()}
function roomData(){if(!roomPromise)roomPromise=json("/rooms.json").catch(e=>{roomPromise=null;throw e});return roomPromise}
export function baseData(){if(!basePromise)basePromise=Promise.all([json("/works.json"),roomData()]).then(([works,rooms])=>({works:unionCatalog(works,rooms),rooms})).catch(e=>{basePromise=null;throw e});return basePromise}
export function imageUrl(w){
 if(!w)return "";if(w.imageBlob instanceof Blob){const key=w.imageKey||idOf(w);if(!urls.has(key))urls.set(key,URL.createObjectURL(w.imageBlob));return urls.get(key)}
 if(w._studioUrl)return w._studioUrl;
 return "/"+String(w.path||"").split("/").map(encodeURIComponent).join("/");
}
export function replaceImageUrl(w){
 if(!w||!(w.imageBlob instanceof Blob))throw Error("Lokales Bild fehlt.");
 const key=w.imageKey||idOf(w),previous=urls.get(key);if(previous)URL.revokeObjectURL(previous);
 const next=URL.createObjectURL(w.imageBlob);urls.set(key,next);return next;
}
export function projectImage(w){if(!w)return null;const {_studioUrl,imageBlob,...rest}=w;if(imageBlob instanceof Blob){const url=imageUrl(w);return {...rest,_studioUrl:url,variants:[]}}return rest}
export async function publicWorks(){const [s,b]=await Promise.all([readState(),baseData()]);return publicCatalog(s,b.works).map(projectImage)}
export async function publicRooms(){const [s,rooms]=await Promise.all([readState(),roomData()]);return roomProjection(s,rooms.flat().filter(Boolean),rooms).map(room=>room.map(projectImage))}
export async function publicEvents(){return visibleEvents(await readState())}
window.addEventListener("pagehide",e=>{if(!e.persisted){for(const u of urls.values())URL.revokeObjectURL(u);urls.clear()}});
