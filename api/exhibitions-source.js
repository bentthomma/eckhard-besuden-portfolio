module.exports=async function(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'})}
 try{
  const {fetchExhibitionSource}=await import('../studio/exhibition-source.mjs');
  const data=await fetchExhibitionSource();
  res.setHeader('Cache-Control','public, s-maxage=21600');
  return res.status(200).json(data);
 }catch(e){
  console.warn('Exhibition source unavailable:',e.message);
  res.setHeader('Cache-Control','no-store');
  return res.status(502).json({error:'Terminquelle konnte nicht sicher gelesen werden.'});
 }
};
