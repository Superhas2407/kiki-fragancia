import {createContext,useContext,useEffect,useMemo,useState} from 'react'
import {sanityClient} from '../lib/sanityClient'
import {sanitizePromotions} from '../data/store-promotions'

// Only published, explicitly enabled campaigns. Missing or unavailable
// Sanity data must never cause a historical promotion to reappear.
export const PROMOTIONS_QUERY=String.raw`*[_type == "promotion" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && active == true] {
  _id, name, "id": slug.current, count, priceUSD, active, startsAt, endsAt, conditions,
  "productIds": eligibleProducts[]->id
}`
const PromotionsContext=createContext([])
const PromotionsStatusContext=createContext('loading')
export function PromotionsProvider({children}){
  const [records,setRecords]=useState([])
  const [status,setStatus]=useState('loading')
  const [time,setTime]=useState(Date.now())
  useEffect(()=>{
    let alive=true
    const load=()=>{
      // Always bypass CDN for campaign switching and price changes.
      // Hosted previews and the public store use a same-origin, read-only API.
      // Direct browser requests may be rejected by Sanity's origin allowlist.
      const request = import.meta.env.DEV
        ? sanityClient.withConfig({useCdn:false}).fetch(PROMOTIONS_QUERY)
        : fetch('/api/promotions',{cache:'no-store',headers:{Accept:'application/json'}}).then(async response=>{
            if(!response.ok) throw new Error('Promotions HTTP '+response.status)
            const data=await response.json()
            if(!Array.isArray(data))throw new Error('Invalid promotions response')
            return data
          })
      request
        .then(data=>{if(alive){setRecords(Array.isArray(data)?data:[]);setStatus(Array.isArray(data)?'ready':'error')}})
        .catch(error=>{
          console.error('[Sanity] promociones no verificadas',error)
          if(alive){setRecords([]);setStatus('error')}
        })
    }
    load()
    const refresh=setInterval(load,60000)
    const clock=setInterval(()=>setTime(Date.now()),30000)
    return ()=>{alive=false;clearInterval(refresh);clearInterval(clock)}
  },[])
  const active=useMemo(()=>sanitizePromotions(records,new Date(time)),[records,time])
  return <PromotionsStatusContext.Provider value={status}><PromotionsContext.Provider value={active}>{children}</PromotionsContext.Provider></PromotionsStatusContext.Provider>
}
export function usePromotions(){return useContext(PromotionsContext)}

export function usePromotionsStatus(){return useContext(PromotionsStatusContext)}
