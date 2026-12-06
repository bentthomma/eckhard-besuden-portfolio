// Reference reducer only: not a server, persistence layer or provider integration.
export function initial(){
 return {draft:null,website:{revision:null,lastApproved:null,epoch:0,verification:"hidden"},intents:{}};
}

export function transition(state,event){
 const s=JSON.parse(JSON.stringify(state)),e=event;
 const require=(c,code)=>{if(!c)throw Error(code)};
 const nonempty=x=>typeof x==="string"&&x.trim().length>0;
 const id=e.id;
 const p=s.intents[id];
 const get=()=>{require(p,"INTENT_NOT_FOUND");return p};
 const current=()=>{const q=get();require(e.attempt===q.ig.attempt,"STALE_ATTEMPT");return q};
 switch(e.type){
  case "save_draft":{
   require(e.baseRevision===(s.draft?.revision??0),"REVISION_CONFLICT");
   require(e.data&&typeof e.data==="object","INVALID_DRAFT");
   s.draft={revision:e.baseRevision+1,data:e.data};break;
  }
  case "submit":{
   require(nonempty(id)&&/^[A-Za-z0-9_-]{1,100}$/.test(id)&&!["__proto__","constructor","prototype"].includes(id),"INVALID_ID");
   require(typeof e.website==="boolean"&&typeof e.instagram==="boolean"&&(e.website||e.instagram),"CHANNEL_REQUIRED");
   const payload={revision:e.revision,website:e.website,instagram:e.instagram,account:e.instagram?e.account:null,repost:e.repost===true};
   if(Object.hasOwn(s.intents,id)){
     require(JSON.stringify(s.intents[id].payload)===JSON.stringify(payload),"IDEMPOTENCY_CONFLICT");return state;
   }
   require(s.draft?.revision===e.revision,"PREVIEW_STALE");
   const d=s.draft.data;
   require(nonempty(d.assetId)&&d.assetReady===true&&nonempty(d.title)&&nonempty(d.category),"DRAFT_NOT_READY");
   if(e.instagram){
    require(nonempty(e.account)&&e.connectedAccount===e.account,"ACCOUNT_NOT_CONNECTED");
    require(nonempty(d.instagramAssetId)&&d.instagramReady===true&&typeof d.caption==="string","INSTAGRAM_PREVIEW_NOT_READY");
    const existing=Object.values(s.intents).filter(x=>x.payload.instagram&&x.payload.account===e.account);
    const active=existing.some(x=>["queued","container_created","ready","sending","unknown","action_required","failed_safe"].includes(x.ig.status));
    require(!active,"INSTAGRAM_INTENT_EXISTS");
    require(!existing.some(x=>x.ig.status==="published")||e.repost===true,"EXPLICIT_REPOST_REQUIRED");
   }
   let epoch=null;
   if(e.website){
    epoch=++s.website.epoch;
    for(const x of Object.values(s.intents))if(x.web.status==="queued"||x.web.status==="committed")x.web.status="superseded";
   }
   s.intents[id]={payload,snapshot:JSON.parse(JSON.stringify(d)),web:{epoch,status:e.website?"queued":"not_requested"},ig:{status:e.instagram?"queued":"not_requested",attempt:1,containerId:null,mediaId:null}};
   break;
  }
  case "website_commit":{
   const q=get();require(q.web.status==="queued"&&q.web.epoch===s.website.epoch,"WEBSITE_SUPERSEDED");
   s.website.revision=q.payload.revision;s.website.lastApproved=q.payload.revision;s.website.verification="pending";q.web.status="committed";break;
  }
  case "website_verify":{
   const q=get();require(q.web.status==="committed"&&q.web.epoch===s.website.epoch&&e.observedRevision===s.website.revision&&e.observedRevision===q.payload.revision,"WEBSITE_NOT_VERIFIED");
   q.web.status="verified";s.website.verification="online";break;
  }
  case "archive":{
   require(e.expectedEpoch===s.website.epoch,"WEBSITE_CONFLICT");
   ++s.website.epoch;s.website.revision=null;s.website.verification="hide_pending";
   for(const x of Object.values(s.intents))if(x.web.status==="queued"||x.web.status==="committed")x.web.status="superseded";
   break;
  }
  case "verify_hidden":{
   require(e.epoch===s.website.epoch&&s.website.revision===null&&e.observedHidden===true,"HIDE_NOT_VERIFIED");s.website.verification="hidden";break;
  }
  case "restore":{
   require(e.expectedEpoch===s.website.epoch&&s.website.revision===null&&s.website.lastApproved!==null,"RESTORE_NOT_AVAILABLE");
   ++s.website.epoch;s.website.revision=s.website.lastApproved;s.website.verification="pending";break;
  }
  case "verify_restored":{
   require(e.epoch===s.website.epoch&&s.website.revision!==null&&e.observedRevision===s.website.revision,"RESTORE_NOT_VERIFIED");s.website.verification="online";break;
  }
  case "ig_container":{
   const q=current();require(q.ig.status==="queued"&&nonempty(e.containerId),"INVALID_CONTAINER");q.ig.containerId=e.containerId;q.ig.status="container_created";break;
  }
  case "ig_ready":{
   const q=current();require(q.ig.status==="container_created"&&e.containerId===q.ig.containerId,"INVALID_READY");q.ig.status="ready";break;
  }
  case "ig_begin_send":{
   const q=current();require(q.ig.status==="ready"&&e.connectedAccount===q.payload.account,"SEND_NOT_ALLOWED");
   q.ig.status="sending";break;
  }
  case "ig_unknown":{
   const q=current();require(q.ig.status==="sending","INVALID_UNKNOWN");q.ig.status="unknown";break;
  }
  case "ig_confirm":{
   const q=current();require(["sending","unknown"].includes(q.ig.status)&&nonempty(e.mediaId)&&e.containerId===q.ig.containerId&&e.account===q.payload.account,"PUBLICATION_NOT_CONFIRMED");
   q.ig.status="published";q.ig.mediaId=e.mediaId;break;
  }
  case "ig_safe_failure":{
   const q=current();
   require(["queued","container_created","ready","sending","unknown"].includes(q.ig.status),"INVALID_FAILURE");
   require(!["sending","unknown"].includes(q.ig.status)||e.authoritativeNotPublished===true,"OUTCOME_UNCERTAIN");
   require(nonempty(e.evidence),"EVIDENCE_REQUIRED");q.ig.status="failed_safe";q.ig.evidence=e.evidence;break;
  }
  case "ig_reconnect_required":{
   const q=current();require(["queued","container_created","ready"].includes(q.ig.status),"SEND_ALREADY_POSSIBLE");q.ig.status="action_required";break;
  }
  case "ig_retry":{
   const q=current();require(["failed_safe","action_required"].includes(q.ig.status)&&e.explicit===true&&e.connectedAccount===q.payload.account,"RETRY_NOT_ALLOWED");
   q.ig={status:"queued",attempt:q.ig.attempt+1,containerId:null,mediaId:null};break;
  }
  case "ig_cancel":{
   const q=current();require(["queued","container_created","ready","failed_safe","action_required"].includes(q.ig.status),"CANNOT_GUARANTEE_CANCEL");q.ig.status="cancelled";break;
  }
  default:throw Error("UNKNOWN_EVENT");
 }
 return JSON.parse(JSON.stringify(s));
}
