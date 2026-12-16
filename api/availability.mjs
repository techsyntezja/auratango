export function createHandler({env=process.env,fetcher=fetch}={}){return async(req,res)=>{
 res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const send=(status,body)=>{res.statusCode=status;res.end(JSON.stringify(body));};
 if(req.method!=='GET')return send(405,{message:'Method not allowed'});
 const q=new URL(req.url,'https://local').searchParams,offer=q.get('offer'),studio=q.get('studio'),month=q.get('month');
 if(!['partnered','ladies'].includes(offer)||!['goclaw','solec'].includes(studio)||!/^\d{4}-\d{2}$/.test(month||''))return send(400,{message:'Invalid availability request'});
 if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY)return send(503,{message:'Availability is temporarily unavailable.'});
 try{const response=await fetcher(env.SUPABASE_URL+'/rest/v1/rpc/website_booking_availability',{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_offer:offer,p_studio:studio,p_month:month+'-01'}),signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error();return send(200,await response.json());}catch{return send(503,{message:'Availability is temporarily unavailable. Please retry.'});}
};}
export default createHandler();
