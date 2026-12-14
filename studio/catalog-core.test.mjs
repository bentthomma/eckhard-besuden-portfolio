import test from 'node:test';import assert from 'node:assert/strict';
import {emptyState,unionCatalog,idOf,entry,change,publicCatalog,roomProjection,placementIds,eventsFor,eventStatus,visibleEvents,initialEvent,captionFor} from './catalog-core.mjs';
const a={path:"assets/bilder/abstrakt/a.jpg",file:"a.jpg",title_de:"A",category:"abstrakt",width:600,height:400},b={path:"assets/bilder/tiere/b.jpg",file:"b.jpg",title_de:"B",category:"tiere",width:500,height:700},k={path:"assets/bilder/schluesselwerke/k.jpg",title_de:"K",category:"schluesselwerke",width:800,height:600,variants:[{edge:384,path:"textures/k.webp"}]};
const rooms=[[a,k,...Array(8).fill(null)],Array(10).fill(null),Array(10).fill(null)],base=unionCatalog([a,b],rooms),initial=()=>emptyState(),draft=(s,id,data)=>change(s,base,rooms,{type:"draft",id,data:{...data,_studioId:id},now:1}),publish=(s,id,opt={})=>change(s,base,rooms,{type:"publish",id,website:true,instagram:false,slot:null,...opt,now:2}),act=(s,type,id)=>change(s,base,rooms,{type,id,now:3});
test("room-only keyworks and no duplicate paths",()=>assert.equal(base.length,3));
test("initial catalog contains all public originals",()=>assert.equal(publicCatalog(initial(),base).length,3));
test("draft metadata never leaks",()=>assert.equal(publicCatalog(draft(initial(),a.path,{...a,title_de:"Draft"}),base).find(w=>idOf(w)===a.path).title_de,"A"));
test("publication applies title to both catalog and room",()=>{const s=publish(draft(initial(),a.path,{...a,title_de:"New"}),a.path,{slot:0});assert.equal(publicCatalog(s,base).find(w=>idOf(w)===a.path).title_de,"New");assert.equal(roomProjection(s,base,rooms)[0][0].title_de,"New")});
test("archive excludes both public views and leaves slot empty",()=>{const s=act(initial(),"hide",a.path);assert.ok(!publicCatalog(s,base).some(w=>idOf(w)===a.path));assert.equal(roomProjection(s,base,rooms)[0][0],null);assert.equal(roomProjection(s,base,rooms)[0][1].title_de,"K")});
test("restore last approved version without publishing draft",()=>{let s=act(draft(initial(),a.path,{...a,title_de:"Draft"}),"hide",a.path);s=act(s,"restore",a.path);assert.equal(publicCatalog(s,base).find(w=>idOf(w)===a.path).title_de,"A");assert.equal(entry(s,base,a.path).draft.title_de,"Draft")});
test("unpublished new work not visible",()=>{let s=draft(initial(),"new-1",{...a,path:"studio/new-1.jpg",title_de:"Test"});assert.equal(publicCatalog(s,base).length,3)});
test("new local image published and placed",()=>{const blob=new Blob(["image"],{type:"image/jpeg"});let s=draft(initial(),"new-1",{...a,path:"studio/new-1.jpg",title_de:"New",imageBlob:blob,imageKey:"blob-1"});s=publish(s,"new-1",{slot:12});assert.equal(publicCatalog(s,base).length,4);assert.equal(roomProjection(s,rooms.flat().filter(Boolean),rooms)[1][2].imageBlob,blob)});
test("replacing image clears old room texture variants",()=>{const blob=new Blob(["image"]);let s=publish(draft(initial(),k.path,{...k,imageBlob:blob,imageKey:"new"}),k.path,{slot:1});assert.deepEqual(roomProjection(s,base,rooms)[0][1].variants,[])});
test("unmodified room retains original texture variants",()=>assert.equal(roomProjection(initial(),base,rooms)[0][1].variants[0].path,"textures/k.webp"));
test("displacing a painting keeps it in the archive",()=>{const s=publish(draft(initial(),b.path,b),b.path,{slot:0});assert.equal(roomProjection(s,base,rooms)[0][0].path,b.path);assert.ok(publicCatalog(s,base).some(w=>idOf(w)===a.path))});
test("moving a work removes old slot",()=>{const s=publish(draft(initial(),a.path,a),a.path,{slot:10});assert.equal(placementIds(s,rooms)[0][0],null);assert.equal(placementIds(s,rooms)[1][0],a.path)});
test("invalid placement rejected",()=>assert.throws(()=>publish(draft(initial(),a.path,a),a.path,{slot:30})));
test("Instagram-only keeps website version unchanged",()=>{const s=publish(draft(initial(),a.path,{...a,title_de:"New"}),a.path,{website:false,instagram:true,caption:"New"});assert.equal(publicCatalog(s,base).find(w=>idOf(w)===a.path).title_de,"A");assert.equal(entry(s,base,a.path).ig.state,"simulated")});
test("repeat Instagram needs separate consent",()=>{const s=publish(draft(initial(),a.path,a),a.path,{instagram:true});assert.throws(()=>publish(s,a.path,{instagram:true}));assert.equal(publish(s,a.path,{instagram:true,repost:true}).items[a.path].ig.state,"simulated")});
test("invalid artwork cannot publish",()=>assert.throws(()=>publish(draft(initial(),"new-1",{path:"studio/x.jpg",title_de:"",category:"",width:0,height:0}),"new-1")));
test("no channel rejected",()=>assert.throws(()=>publish(initial(),a.path,{website:false,instagram:false})));
test("exhibition starts and ends inclusively",()=>{assert.equal(eventStatus(initialEvent,"2026-11-26"),"Demnächst");assert.equal(eventStatus(initialEvent,"2026-11-27"),"Aktuell");assert.equal(eventStatus(initialEvent,"2026-11-28"),"Aktuell");assert.equal(eventStatus(initialEvent,"2026-11-29"),"Vergangen")});
test("cancellation overrides calendar date",()=>assert.equal(eventStatus({...initialEvent,cancelled:true},"2026-11-27"),"Abgesagt"));
test("hidden exhibition not in public projection",()=>{const s=change(initial(),base,rooms,{type:"saveEvent",id:initialEvent.id,event:{...initialEvent,visible:false}});assert.equal(eventsFor(s).length,1);assert.equal(visibleEvents(s).length,0)});
test("invalid exhibition date rejected",()=>assert.throws(()=>change(initial(),base,rooms,{type:"saveEvent",id:"x",event:{title:"T",venue:"G",startDate:"2026-02-30",endDate:"2026-03-01"}})));
test("optional fields not invented in caption",()=>assert.equal(captionFor({title_de:"A",year:null}),"A"));

test("preview image replacement preserves the artwork identity and metadata while clearing old variants",()=>{
 const blob=new Blob([new Uint8Array([255,216,255,1])],{type:"image/jpeg"});
 const rooms=[[k]],state=change(initial(),base,rooms,{type:"replacePreviewImage",id:k.path,imageBlob:blob,width:900,height:700,expectedUpdated:0,now:4});
 const saved=entry(state,base,k.path).published;
 assert.equal(saved.path,k.path);assert.equal(saved.title_de,"K");assert.equal(saved.imageBlob,blob);
 assert.equal(saved.imageKey,k.path);assert.equal(saved.width,900);assert.equal(saved.height,700);assert.deepEqual(saved.variants,[]);
 assert.equal(publicCatalog(state,base).find(w=>idOf(w)===k.path).imageBlob,blob);
 assert.throws(()=>change(state,base,rooms,{type:"replacePreviewImage",id:k.path,imageBlob:blob,width:900,height:700,expectedUpdated:0}),/zwischenzeitlich/);
});
test("preview image replacement rejects unsupported image types and oversized files",()=>{
 const svg=new Blob(["<svg/>"],{type:"image/svg+xml"}),large=new Blob([new Uint8Array(15*1024*1024+1)],{type:"image/jpeg"});
 assert.throws(()=>change(initial(),base,rooms,{type:"replacePreviewImage",id:a.path,imageBlob:svg,width:10,height:10}));
 assert.throws(()=>change(initial(),base,rooms,{type:"replacePreviewImage",id:a.path,imageBlob:large,width:10,height:10}));
});

test("preview exhibition manager can create, edit, cancel, restore and hide a local event",()=>{
 const id="event-preview-1",event={title:"Atelierabend",venue:"Allensbach",startDate:"2027-02-10",endDate:"2027-02-11",visible:true,cancelled:false};
 let state=change(initial(),base,rooms,{type:"saveEvent",id,event,now:10});
 assert.equal(eventsFor(state).find(x=>x.id===id).title,"Atelierabend");
 const saved=eventsFor(state).find(x=>x.id===id);
 state=change(state,base,rooms,{type:"saveEvent",id,event:{...saved,title:"Offenes Atelier"},expectedEvent:saved,preserveStatus:true,now:11});
 assert.equal(eventsFor(state).find(x=>x.id===id).title,"Offenes Atelier");
 state=change(state,base,rooms,{type:"cancelEvent",id,now:12});
 assert.equal(eventsFor(state).find(x=>x.id===id).cancelled,true);
 state=change(state,base,rooms,{type:"restoreEvent",id,now:13});
 assert.equal(eventsFor(state).find(x=>x.id===id).cancelled,false);
 let current=eventsFor(state).find(x=>x.id===id);
 state=change(state,base,rooms,{type:"setEventVisibility",id,expectedEvent:current,visible:false,now:14});
 assert.equal(visibleEvents(state).some(x=>x.id===id),false);
 current=eventsFor(state).find(x=>x.id===id);
 state=change(state,base,rooms,{type:"setEventVisibility",id,expectedEvent:current,visible:true,now:15});
 assert.equal(visibleEvents(state).some(x=>x.id===id),true);
});
test("built-in base exhibition supports versioned hide/show and rejects stale status",()=>{
 let state=initial(),current=eventsFor(state).find(x=>x.id===initialEvent.id);
 const stale={...current};
 state=change(state,base,rooms,{type:"setEventVisibility",id:current.id,expectedEvent:current,visible:false,now:20});
 assert.equal(visibleEvents(state).some(x=>x.id===current.id),false);
 current=eventsFor(state).find(x=>x.id===initialEvent.id);
 assert.equal(current.cancelled,false);
 state=change(state,base,rooms,{type:"setEventVisibility",id:current.id,expectedEvent:current,visible:true,now:21});
 assert.equal(visibleEvents(state).some(x=>x.id===current.id),true);
 assert.throws(()=>change(state,base,rooms,{type:"setEventVisibility",id:current.id,expectedEvent:stale,visible:false}),/anderen Fenster/);
});
test("preview exhibition manager rejects stale edits and reversed date ranges",()=>{
 const id="event-preview-stale",event={title:"Ausstellung",venue:"Konstanz",startDate:"2027-03-01",endDate:"2027-03-02",visible:true,cancelled:false};
 const state=change(initial(),base,rooms,{type:"saveEvent",id,event,now:1});
 const saved=eventsFor(state).find(x=>x.id===id);
 assert.throws(()=>change(state,base,rooms,{type:"saveEvent",id,event:{...saved,title:"Parallel geändert"},expectedEvent:{...saved,title:"Veraltet"},preserveStatus:true}),/anderen Fenster/);
 assert.throws(()=>change(state,base,rooms,{type:"saveEvent",id:"bad-event",event:{...event,startDate:"2027-03-03",endDate:"2027-03-02"}}),/gültigen Zeitraum/);
});
