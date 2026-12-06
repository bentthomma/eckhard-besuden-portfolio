// Legacy German date parser and confirmed exhibition calendar classification. No AI, I/O or attendance inference.
export function parseExhibitionDate(raw){
 const review=(reason)=>({ok:false,raw,reason});
 if(typeof raw!=="string"||raw.length>100)return review("invalid_input");
 const parts=raw.trim().replace(/\s+/g,"").split(/[-–—]/);
 if(parts.length<1||parts.length>2)return review("invalid_range");
 const parse=(p)=>{
  const m=/^(\d{1,2})(?:\.(\d{1,2})(?:\.(\d{4}|\d{2}))?)?\.?$/.exec(p);
  if(!m)return null;
  let y=m[3]?Number(m[3]):null;
  if(m[3]?.length===2){if(y>49)return null;y+=2000}
  return {d:Number(m[1]),m:m[2]?Number(m[2]):null,y};
 };
 const end=parse(parts.at(-1));
 if(!end||end.y===null||end.m===null)return review("end_date_incomplete");
 const iso=(x)=>{
  if(!Number.isInteger(x.y)||x.y<1900||x.y>2099||x.m<1||x.m>12||x.d<1||x.d>31)return null;
  const d=new Date(Date.UTC(x.y,x.m-1,x.d));
  if(d.getUTCFullYear()!==x.y||d.getUTCMonth()!==x.m-1||d.getUTCDate()!==x.d)return null;
  return d.toISOString().slice(0,10);
 };
 const endDate=iso(end);if(!endDate)return review("invalid_end_date");
 if(parts.length===1)return {ok:true,raw,startDate:endDate,endDate,requiresReview:false,notes:[]};
 const start=parse(parts[0]);if(!start)return review("invalid_start_date");
 const notes=[];
 if(start.m===null)start.m=end.m;
 if(start.y===null){
  if(start.m>end.m){start.y=end.y-1;notes.push("start_year_inferred_across_year_boundary")}
  else start.y=end.y;
 }
 const startDate=iso(start);if(!startDate)return review("invalid_start_date");
 if(startDate>endDate)return review("reversed_or_ambiguous_range");
 return {ok:true,raw,startDate,endDate,requiresReview:notes.length>0,notes};
}

export function exhibitionStatus(event,today){
 if(!event||typeof event!=="object")throw Error("INVALID_EVENT");
 if(event.confirmation==="cancelled")return "cancelled";
 if(event.confirmation!=="confirmed")return "unconfirmed";
 if(event.startDate===null||event.endDate===null||event.requiresReview===true)return "date_review";
 const isDate=x=>{if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x};
 if(!isDate(today)||!isDate(event.startDate)||!isDate(event.endDate)||event.startDate>event.endDate)throw Error("INVALID_DATES");
 if(today<event.startDate)return "upcoming";
 if(today>event.endDate)return "past";
 return "ongoing";
}
