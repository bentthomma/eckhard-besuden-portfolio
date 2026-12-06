// Authenticated Studio calendar only; the root design preview remains local.
export async function eventRequest(action){
 const opts={credentials:'same-origin',cache:'no-store'};
 if(action){opts.method='POST';opts.headers={'Content-Type':'application/json'};opts.body=JSON.stringify(action)}
 const res=await fetch('/api/studio-access?op='+(action?'event-write':'events-admin'),opts);
 let d;try{d=await res.json()}catch{throw Error('Kalender nicht erreichbar.')}
 if(!res.ok)throw Error(d.error||'Kalender nicht erreichbar.');
 return d
}
export function eventMap(rows){return Object.fromEntries(rows.map(e=>[e.id,e]))}
