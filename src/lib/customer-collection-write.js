import {cleanCollection} from './customer-collection'
import {updateCustomerMetadata} from './customer-metadata'
// Serialize collection edits on this device and re-read the latest server state.
const pending=new Map()
export function mutateCustomerCollection(userId,transform){
 const previous=pending.get(userId)||Promise.resolve()
 const next=previous.catch(()=>{}).then(async()=>{
  const {supabase}=await import('./supabaseClient')
  const {data,error}=await supabase.auth.getUser()
  if(error||data?.user?.id!==userId)throw Error('La sesión cambió')
  const current=cleanCollection(data.user.user_metadata?.kiki_collection_v1)
  const updated=cleanCollection(transform(current))
  if(JSON.stringify(current)===JSON.stringify(updated))return {changed:false}
  await updateCustomerMetadata(userId,{kiki_collection_v1:updated})
  return {changed:true}
 })
 pending.set(userId,next)
 next.then(()=>{if(pending.get(userId)===next)pending.delete(userId)},()=>{if(pending.get(userId)===next)pending.delete(userId)})
 return next
}
