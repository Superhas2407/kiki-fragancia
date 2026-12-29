export const STOCK_BATCH=100
export function stockIds(values){
 return [...new Set((Array.isArray(values)?values:[]).filter(id=>Number.isSafeInteger(id)&&id>0))]
}
export function verifiedAvailableIds(ids,rows){
 const requested=new Set(stockIds(ids)),seen=new Map()
 for(const row of Array.isArray(rows)?rows:[]){
  if(!requested.has(row?.id))continue
  const previous=seen.get(row.id)
  seen.set(row.id,{count:(previous?.count||0)+1,flag:row.agotado})
 }
 return [...requested].filter(id=>seen.get(id)?.count===1&&seen.get(id)?.flag===false)
}
export async function fetchCatalogStock(ids){
 const clean=stockIds(ids),batches=[]
 for(let i=0;i<clean.length;i+=STOCK_BATCH)batches.push(clean.slice(i,i+STOCK_BATCH))
 const results=await Promise.all(batches.map(async batch=>{
  if(import.meta.env.DEV){
   const {sanityClient}=await import('./sanityClient')
   return sanityClient.withConfig({useCdn:false,perspective:'published'}).fetch('*[_type == "product" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && id in $ids]{id,agotado,precioUSD}',{ids:batch})
  }
  const res=await fetch('/api/catalog-stock?ids='+batch.join(','),{cache:'no-store',headers:{Accept:'application/json'}})
  if(!res.ok)throw Error('Stock no verificado')
  const rows=await res.json()
  if(!Array.isArray(rows))throw Error('Respuesta de stock no válida')
  return rows
 }))
 return results.flat()
}
