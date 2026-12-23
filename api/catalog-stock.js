import {createClient} from '@sanity/client'
const client=createClient({projectId:process.env.VITE_SANITY_PROJECT_ID||'7j25mwk7',dataset:process.env.VITE_SANITY_DATASET||'production',apiVersion:'2024-01-01',useCdn:false,perspective:'published'})
const QUERY='*[_type == "product" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && id in $ids]{id,agotado,precioUSD}'
const headers={'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff'}
export default {async fetch(request){
 if(request.method!=='GET')return Response.json({error:'Method not allowed'},{status:405,headers:{...headers,Allow:'GET'}})
 const raw=new URL(request.url).searchParams.get('ids')||''
 if(!/^\d+(,\d+){0,99}$/.test(raw)||raw.length>1800)return Response.json({error:'Invalid IDs'},{status:400,headers})
 const ids=[...new Set(raw.split(',').map(Number))]
 if(ids.some(id=>!Number.isSafeInteger(id)||id<=0))return Response.json({error:'Invalid IDs'},{status:400,headers})
 try{const rows=await client.fetch(QUERY,{ids});if(!Array.isArray(rows))throw Error('Invalid rows');return Response.json(rows,{headers})}
 catch(e){console.error('[catalog-stock] read failed',e?.statusCode||e?.name);return Response.json({error:'Stock unavailable'},{status:503,headers})}
}}
