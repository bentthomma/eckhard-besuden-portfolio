import {eventInput,toEvent} from './event-core.mjs';
const fields="id,title,venue,start_date::text,end_date::text,visible,cancelled,source_key,source_description,revision";
export async function readExhibitions(sql,privateView){
 const rows=await sql.query("SELECT "+fields+" FROM studio_access.exhibitions"+(privateView?"":" WHERE visible=true")+" ORDER BY start_date DESC,id LIMIT 1000");
 return rows.map(r=>toEvent(r,privateView))
}
export async function writeExhibition(sql,hash,sessionCondition,raw){
 let a;try{a=eventInput(raw)}catch(e){return {status:400,error:e.message}}
 const actor="SELECT id FROM studio_access.sessions WHERE token_hash=$1 AND role='owner' AND "+sessionCondition+" FOR UPDATE";
 let statement,params,kind;
 if(a.type==='saveEvent'&&a.expectedRevision===0){
  const e=a.event;statement="INSERT INTO studio_access.exhibitions(id,title,venue,start_date,end_date,source_key,source_description) SELECT $2,$3,$4,$5::date,$6::date,$7,$8 FROM actor ON CONFLICT DO NOTHING";params=[hash,a.id,e.title,e.venue,e.startDate,e.endDate,e.sourceKey,e.sourceDescription];kind='exhibition_created'
 }else if(a.type==='saveEvent'){
  const e=a.event;statement="UPDATE studio_access.exhibitions SET title=$4,venue=$5,start_date=$6::date,end_date=$7::date,revision=revision+1,updated_at=now() WHERE id=$2 AND revision=$3 AND EXISTS(SELECT 1 FROM actor)";params=[hash,a.id,a.expectedRevision,e.title,e.venue,e.startDate,e.endDate];kind='exhibition_edited'
 }else{
  statement="UPDATE studio_access.exhibitions SET cancelled=$4,revision=revision+1,updated_at=now() WHERE id=$2 AND revision=$3 AND EXISTS(SELECT 1 FROM actor)";params=[hash,a.id,a.expectedRevision,a.type==='cancelEvent'];kind=a.type==='cancelEvent'?'exhibition_cancelled':'exhibition_restored'
 }
 // The actor must still be active when the atomic write executes.
 const query="WITH actor AS MATERIALIZED ("+actor+"), changed AS ("+statement+" RETURNING "+fields+"), audit AS (INSERT INTO studio_access.audit(event,actor_session) SELECT '"+kind+"',id FROM actor WHERE EXISTS(SELECT 1 FROM changed)) SELECT * FROM changed";
 const rows=await sql.query(query,params);
 if(rows.length)return {status:200,event:toEvent(rows[0],true)};
 return {status:409,error:'Termin oder Zugang wurde geändert. Bitte erneut öffnen.'}
}
