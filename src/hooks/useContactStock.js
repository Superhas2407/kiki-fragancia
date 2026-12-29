import {useEffect,useState} from 'react'
import {fetchCatalogStock,stockIds} from '../lib/catalog-stock'
// Do not treat the bundled catalogue as proof of today's price or availability.
export function useContactStock(ids,enabled=true){
 const key=enabled?stockIds(ids.map(Number)).sort((a,b)=>a-b).join(','):''
 const [result,setResult]=useState(null)
 useEffect(()=>{
  if(!key){setResult(null);return}
  let live=true,seq=0
  const refresh=()=>{const n=++seq;fetchCatalogStock(key.split(',').map(Number)).then(rows=>{if(live&&n===seq)setResult({key,rows})}).catch(()=>{if(live&&n===seq)setResult({key,rows:null})})}
  refresh()
  const timer=setInterval(refresh,60000)
  window.addEventListener('focus',refresh)
  return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[key])
 return result?.key===key?result.rows:null
}
