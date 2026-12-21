/**
 * Store-configured bolivar reference. Fetch same-origin to avoid browser CORS
 * and keep a bounded cache; no guessed/obsolete external rate is shown.
 */
import { useEffect, useState } from 'react'
import { sanityClient } from '../lib/sanityClient'
const SANITY_CACHE='kiki_tasa_sanity'
const TTL=5*60*1000
let pending=null
let current=null
let lastAttempt=0
let interval=null
const subscribers=new Set()

const valid=value => Number.isFinite(Number(value)) && Number(value)>0
function cached() {
  try {
    const c=JSON.parse(localStorage.getItem(SANITY_CACHE)||'null')
    return c && valid(c.rate) && Date.now()-c.ts<TTL ? {rate:Number(c.rate),ts:c.ts} : null
  } catch { return null }
}
function publish(rate) {
  current=valid(rate)?{rate:Number(rate),ts:Date.now()}:null
  try {
    if(current) localStorage.setItem(SANITY_CACHE,JSON.stringify(current))
    else localStorage.removeItem(SANITY_CACHE)
  } catch {}
  subscribers.forEach(fn=>fn(current?.rate??null))
}
function snapshot() {
  const value=current && Date.now()-current.ts<TTL?current:cached()
  return value?.rate??null
}
async function refresh(force=false) {
  if(pending) return pending
  if(!force && Date.now()-lastAttempt < 15000) return snapshot()
  if(!force && snapshot()!=null) return snapshot()
  lastAttempt=Date.now()
  pending=(async()=>{
    try {
      const res=await fetch('/api/retail-rate',{cache:'no-store',signal:AbortSignal.timeout(7000)})
      if(!res.ok) throw Error('rate endpoint unavailable')
      const body=await res.json()
      publish(body?.rate)
    } catch {
      // Local development and older deployments can still read the very same
      // published Sanity document; do not use a different exchange-rate basis.
      try {
        const doc=await sanityClient.withConfig({useCdn:false}).fetch('*[_id == "kiki-ajustes"][0]{ tasaManual }')
        publish(doc?.tasaManual)
      } catch { if(snapshot()===null) publish(null) }
    }
    return snapshot()
  })()
  try { return await pending } finally { pending=null }
}
function wake(){ void refresh(true) }

export async function setTasaSanity(rate) {
  const { sanityWriteClient }=await import('../lib/sanityClient')
  if(!valid(rate)) return
  await sanityWriteClient.createIfNotExists({_id:'kiki-ajustes',_type:'ajustes'})
  await sanityWriteClient.patch('kiki-ajustes').set({tasaManual:Number(rate),updatedAt:new Date().toISOString()}).commit()
  publish(rate)
}
export async function clearTasaSanity() {
  const { sanityWriteClient }=await import('../lib/sanityClient')
  await sanityWriteClient.patch('kiki-ajustes').unset(['tasaManual']).commit()
  publish(null)
}
export function getTasaSanityCache() {
  try { return JSON.parse(localStorage.getItem(SANITY_CACHE)||'null') } catch { return null }
}
export function useTasaCambio() {
  const [rate,setRate]=useState(snapshot)
  useEffect(()=>{
    subscribers.add(setRate)
    setRate(snapshot())
    void refresh()
    if(interval===null) {
      interval=setInterval(()=>void refresh(true),TTL)
      window.addEventListener('focus',wake)
    }
    return ()=>{
      subscribers.delete(setRate)
      if(!subscribers.size && interval!==null) {
        clearInterval(interval)
        interval=null
        window.removeEventListener('focus',wake)
      }
    }
  },[])
  return rate
}
