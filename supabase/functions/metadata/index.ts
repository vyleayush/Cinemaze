// Deploy with JWT verification enabled. Only the TMDB server token belongs here.
const cache = new Map<string,{expires:number;data:unknown}>();
Deno.serve(async (req:Request) => {
  const origin = Deno.env.get('ALLOWED_ORIGIN');
  const headers = { 'Access-Control-Allow-Origin': origin || 'http://localhost:3001', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Content-Type':'application/json', 'Vary':'Origin' };
  const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(req.headers.get('origin') && req.headers.get('origin') !== origin) return response({error:'Origin not allowed'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return response({error:'Method not allowed'},405);
  const token=Deno.env.get('TMDB_READ_TOKEN');if(!token)return response({error:'Metadata is not configured'},503);
  try {
    const text=await req.text();if(text.length>2048)return response({error:'Request too large'},413);
    const body=JSON.parse(text);const path=String(body.path||'');const query=String(body.query||'').trim().slice(0,100);
    if(!/^(search\/multi|trending\/all\/week|(?:movie|tv)\/popular|(?:movie|tv)\/\d+|tv\/\d+\/season\/\d+)$/.test(path))return response({error:'Unsupported request'},400);
    const key=path+':'+query;const cached=cache.get(key);if(cached&&cached.expires>Date.now())return response(cached.data);
    const url=new URL(`https://api.themoviedb.org/3/${path}`);url.searchParams.set('include_adult','false');if(path==='search/multi')url.searchParams.set('query',query);if(/^(movie|tv)\/\d+$/.test(path))url.searchParams.set('append_to_response','credits,videos');
    const upstream=await fetch(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(8000)});
    if(!upstream.ok)return response({error:'Metadata provider unavailable'},upstream.status===429?429:502);
    const data=await upstream.json();if(cache.size>=200)cache.delete(cache.keys().next().value!);cache.set(key,{data,expires:Date.now()+300000});return response(data);
  }catch{return response({error:'Unable to load metadata'},502);}
});
