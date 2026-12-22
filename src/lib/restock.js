export const RESTOCK_KEY = 'kiki_restock_v1'
export const RESTOCK_LIMIT = 30
const validId = id => Number.isSafeInteger(id) && id > 0
export function cleanRestock(value) {
  return Array.isArray(value) ? [...new Set(value.filter(validId))].slice(0, RESTOCK_LIMIT) : []
}
export function changeRestock(value,id,enabled) {
  const ids=cleanRestock(value)
  if(!validId(id)) throw Error('Producto no válido')
  if(!enabled)return ids.filter(x=>x!==id)
  if(ids.includes(id))return ids
  if(ids.length>=RESTOCK_LIMIT)throw Error('Puedes seguir hasta 30 perfumes.')
  return [...ids,id]
}
// A missing/duplicate document or an undefined stock field cannot confirm availability.
export function restockStates(ids,rows) {
  return cleanRestock(ids).map(id=>{
    const matches=Array.isArray(rows)?rows.filter(r=>r?.id===id):[]
    const flag=matches.length===1?matches[0].agotado:null
    return {id,state:flag===false?'available':flag===true?'waiting':'unknown'}
  })
}
