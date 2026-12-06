module.exports=async function(req,res){
 try{const {handle}=await import('../server/access-service.mjs');return await handle(req,res)}
 catch{res.setHeader('Cache-Control','no-store');return res.status(503).json({error:'Zugang derzeit nicht verfügbar.'})}
};
