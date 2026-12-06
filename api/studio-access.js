// Public V1 only. Backend credentials remain in the production project.
module.exports=async function(req,res){
 const {V1_ORIGIN,BACKEND_ORIGIN,PROXY_GET,PROXY_POST,proxyCookies}=await import('../server/v1-proxy-core.mjs');
 const {isIP}=await import('node:net');
 const send=(status,error)=>res.status(status).json({error});
 res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');
 const secret=process.env.STUDIO_V1_PROXY_SECRET;
 if(req.headers.host!==new URL(V1_ORIGIN).host)return send(403,'Bitte die offizielle V1-Adresse verwenden.');
 if(typeof secret!=='string'||!/^[a-f0-9]{64}$/.test(secret))return send(503,'Studio noch nicht verfügbar.');
 const op=typeof req.query?.op==='string'?req.query.op:'',post=req.method==='POST';
 if(!(post?PROXY_POST:req.method==='GET'?PROXY_GET:new Set()).has(op))return send(404,'Unbekannte Aktion.');
 let body;
 if(post){
  if(req.headers.origin!==V1_ORIGIN||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')||!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))return send(403,'Unzulässige Anfrage.');
  if(Number(req.headers['content-length']||0)>4096)return send(400,'Anfrage zu gross.');
  try{const b=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!b||typeof b!=='object'||Array.isArray(b))return send(400,'Ungültige Anfrage.');body=JSON.stringify(b);if(Buffer.byteLength(body)>4096)return send(400,'Anfrage zu gross.')}catch{return send(400,'Ungültige Anfrage.')}
 }
 const headers={'x-studio-proxy-origin':V1_ORIGIN,'x-studio-proxy-secret':secret,'user-agent':String(req.headers['user-agent']||'').slice(0,512)};
 const ip=req.headers['x-vercel-forwarded-for'];if(typeof ip==='string'&&isIP(ip))headers['x-studio-proxy-client-ip']=ip;
 const cookies=proxyCookies(req.headers.cookie);if(cookies)headers.cookie=cookies;
 if(post)Object.assign(headers,{'content-type':'application/json',origin:V1_ORIGIN,'sec-fetch-site':'same-origin'});
 try{
  const upstream=await fetch(BACKEND_ORIGIN+'/api/studio-access?op='+encodeURIComponent(op),{method:post?'POST':'GET',headers,...(post?{body}:{}),redirect:'manual',signal:AbortSignal.timeout(15000),cache:'no-store'});
  const set=upstream.headers.getSetCookie();if(set.length)res.setHeader('Set-Cookie',set);
  for(const name of ['content-type','retry-after','content-security-policy','x-frame-options']){const value=upstream.headers.get(name);if(value)res.setHeader(name,value)}
  const location=upstream.headers.get('location');if(location){if(!/^\/(?!\/)/.test(location))return send(502,'Ungültige Weiterleitung.');res.setHeader('Location',location)}
  const payload=Buffer.from(await upstream.arrayBuffer());return res.status(upstream.status).send(payload);
 }catch{console.error('V1 studio proxy unavailable',op);return send(503,'Studio vorübergehend nicht erreichbar. Bitte erneut versuchen.')}
};
