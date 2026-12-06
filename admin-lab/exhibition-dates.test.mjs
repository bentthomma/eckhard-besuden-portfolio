import {parseExhibitionDate,exhibitionStatus} from './exhibition-dates.mjs';
function tests(parseExhibitionDate,exhibitionStatus){
 const results=[];const check=(name,fn)=>{try{if(!fn())throw Error("assertion failed");results.push({name,ok:true})}catch(e){results.push({name,ok:false,error:e.message})}};
 const cases=[
 ["27.-28.11.2026","2026-11-27","2026-11-28",false],
 ["16.12.25-17.01.26","2025-12-16","2026-01-17",false],
 ["02.05.-31.05.2025","2025-05-02","2025-05-31",false],
 ["05.11.24-31.03.2025","2024-11-05","2025-03-31",false],
 ["17.11.23-30.06.25","2023-11-17","2025-06-30",false],
 ["06.04-13.04.2023","2023-04-06","2023-04-13",false],
 ["06.09.-12.01.2019","2018-09-06","2019-01-12",true],
 ["19.11.17-14.01.18","2017-11-19","2018-01-14",false],
 ["13-17.05.2015","2015-05-13","2015-05-17",false],
 ["06.10.2015","2015-10-06","2015-10-06",false],
 ["02.10-11.10.2010","2010-10-02","2010-10-11",false],
 ["29.02.2024","2024-02-29","2024-02-29",false],
 [" 1. – 3. 6. 2027 ","2027-06-01","2027-06-03",false]
 ];
 for(const [raw,start,end,review] of cases)check("parse "+raw,()=>{const x=parseExhibitionDate(raw);return x.ok&&x.startDate===start&&x.endDate===end&&x.requiresReview===review});
 for(const raw of ["18.-22..01.2013","31.02.2026","29.02.2025","2025","27.-28.11.","29.-01.06.2027","31.12.2027-01.01.2027","01.13.2026","01.01.99","31.04.-01.05.2026","","01.01.2025-01.02.2025-01.03.2025"])check("review invalid "+raw,()=>!parseExhibitionDate(raw).ok);
 const event={confirmation:"confirmed",startDate:"2026-11-27",endDate:"2026-11-28",requiresReview:false};
 for(const [day,expected] of [["2026-11-26","upcoming"],["2026-11-27","ongoing"],["2026-11-28","ongoing"],["2026-11-29","past"],["2026-12-06","past"]])check("status "+day,()=>exhibitionStatus(event,day)===expected);
 check("cancelled overrides date",()=>exhibitionStatus({...event,confirmation:"cancelled"},"2026-11-27")==="cancelled");
 check("unconfirmed never displayed as ongoing",()=>exhibitionStatus({...event,confirmation:"candidate"},"2026-11-27")==="unconfirmed");
 check("ambiguous dates require review",()=>exhibitionStatus({...event,requiresReview:true},"2026-11-27")==="date_review");
 check("missing date requires review",()=>exhibitionStatus({...event,startDate:null},"2026-11-27")==="date_review");
 check("invalid normalized dates rejected",()=>{try{exhibitionStatus(event,"2026-02-30");return false}catch(e){return e.message==="INVALID_DATES"}});
 return results;
}
const results=tests(parseExhibitionDate,exhibitionStatus);for(const r of results)console.log((r.ok?'PASS ':'FAIL ')+r.name+(r.error?' — '+r.error:''));console.log(`${results.filter(x=>x.ok).length}/${results.length} passed`);if(results.some(x=>!x.ok))process.exitCode=1;
