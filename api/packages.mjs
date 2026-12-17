export function createHandler({env=process.env,fetcher=fetch}={}){return async(req,res)=>{
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,body)=>{res.statusCode=status;res.end(JSON.stringify(body));};
 if(!['GET','POST'].includes(req.method))return send(405,{message:'Method not allowed'});
 if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return send(503,{message:'Packages are temporarily unavailable. Please retry.'});
 try{
  let name='website_package_catalog',payload={};
  if(req.method==='POST'){
   if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host)return send(403,{message:'Same-origin request required'});
   let input=req.body;if(!input){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>2000)return send(413,{message:'Request too large'});}input=JSON.parse(raw||'{}');}if(typeof input==='string')input=JSON.parse(input);
   if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(input.id||'')||!['partnered','ladies'].includes(input.offer)||!['solo','couple'].includes(input.party)||String(input.code||'').length>40)return send(400,{message:'Invalid package quote'});
   name='website_package_discount';payload={p_id:input.id,p_code:input.code||'',p_offer:input.offer,p_party:input.party};
  }
  const response=await fetcher(env.SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error();return send(200,await response.json());
 }catch{return send(503,{message:'Packages are temporarily unavailable. Please retry.'});}
};}
export default createHandler();
