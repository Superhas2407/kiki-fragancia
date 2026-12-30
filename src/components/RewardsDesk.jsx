import {useEffect,useState} from 'react'
import {receiptRef,memberCode} from '../lib/rewards'
import {POINT_UNITS,TIERS} from '../lib/rewards-tiers'
import {parseStaffMember,staffSaleEstimate,lookupMatches,verifiedFieldChange} from '../lib/rewards-desk'
import {useAuth} from '../context/AuthContext'
import {validatePurchase,purchaseItem} from '../lib/purchases'
import {useIndexProducts} from '../context/SanityProductsContext'
import {normalizeDiscovery} from '../lib/discovery'
import RedemptionPreview from './RedemptionPreview'
import StaffRedemptionFields from './StaffRedemptionFields'
import {redemptionCode,parseStaffRedemption,staffRedemptionPayload,parseStaffRedemptionResult} from '../lib/rewards-staff-redemption'
import './Rewards.css'
import './PurchaseHistory.css'
const emptyRedemption={enabled:false,code:'',subtotal:'',noOtherOffer:false,giftAvailable:false}
const initial={code:'',receipt:'',channel:'store',amount:'',verified:false}
async function rpc(name,args){const {supabase}=await import('../lib/supabaseClient');const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
export default function RewardsDesk(){
 const {session}=useAuth()
 return session?.user?.id?<StaffPanel key={session.user.id} id={session.user.id}/>:null
}
function StaffPanel({id}){
 const [redemptionDraft,setRedemptionDraft]=useState(emptyRedemption),[reservation,setReservation]=useState(null),[redemptionError,setRedemptionError]=useState('')
 const [member,setMember]=useState(null),[lookupMessage,setLookupMessage]=useState('')
 const [access,setAccess]=useState(null),[input,setInput]=useState(initial),[rev,setRev]=useState({receipt:'',reason:'',confirmed:false}),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 useEffect(()=>{let live=true;rpc('kiki_rewards_staff_status').then(r=>{if(live)setAccess(r?.authorized===true?r:null)}).catch(()=>{if(live)setAccess(null)});return()=>{live=false}},[id])
 const products=useIndexProducts(),[lines,setLines]=useState([]),[query,setQuery]=useState('')
 const active=access?.authorized===true&&access?.purchaseEnabled===true
 const needsLookup=access?.policyVersion===2&&access?.enabled===true
 const memberReady=!needsLookup||lookupMatches(member,input.code)
 const estimate=staffSaleEstimate(member,input)
 const redemptionEnabled=active&&needsLookup&&access?.redemptionEnabled===true
 const canLookupRedemption=redemptionEnabled&&memberReady&&member?.optedIn===true&&!member.reviewHold&&input.channel==='store'
 const salePayload=validatePurchase(input,lines)
 const redemptionPayload=redemptionEnabled&&memberReady?staffRedemptionPayload(salePayload,reservation,redemptionDraft):null
 const fmt=n=>n.toLocaleString('es-VE',{maximumFractionDigits:3})
 const tokens=normalizeDiscovery(query).split(' ').filter(Boolean)
 const results=query.trim().length>=2?products.filter(p=>purchaseItem(p)&&!lines.some(l=>l.productId===Number(p.id))&&tokens.every(t=>normalizeDiscovery([p.house,p.name,p.ml].join(' ')).includes(t))).slice(0,8):[]
 function invalidateRewardChecks(){setRedemptionDraft(old=>({...old,noOtherOffer:false,giftAvailable:false}))}
 function resetReservation(keepMode=false){setReservation(null);setRedemptionError('');setRedemptionDraft(old=>({...emptyRedemption,enabled:keepMode&&old.enabled}))}
 function changeRedemption(k,v){
  setInput(old=>({...old,verified:false}))
  if(k==='enabled'){resetReservation();setRedemptionDraft({...emptyRedemption,enabled:v});return}
  if(k==='code'){setReservation(null);setRedemptionError('')}
  setRedemptionDraft(old=>({...old,[k]:v,...(['code','subtotal'].includes(k)?{noOtherOffer:false,giftAvailable:false}:{})}))
 }
 async function lookupRedemption(){
  const code=redemptionCode(redemptionDraft.code),customer=memberCode(input.code)
  if(!canLookupRedemption||busy||!code||!customer)return
  setBusy(true);setReservation(null);setRedemptionError('');invalidateRewardChecks();setInput(old=>({...old,verified:false}))
  try{setReservation(parseStaffRedemption(await rpc('kiki_rewards_staff_redemption',{p_member_code:customer,p_redemption_code:code}),customer,code))}
  catch{setRedemptionError('No se pudo verificar el canje. Comprueba ambos códigos y la habilitación del módulo.')}
  finally{setBusy(false)}
 }
 function choose(p){const item=purchaseItem(p);if(item)setLines(old=>old.length<30&&!old.some(l=>l.productId===item.productId)?[...old,item]:old);setQuery('');setInput(old=>({...old,verified:false}));invalidateRewardChecks()}
 function quantity(id,n){setLines(old=>old.map(l=>l.productId===id?{...l,quantity:n}:l));setInput(old=>({...old,verified:false}));invalidateRewardChecks()}

 function field(k,v){setInput(old=>verifiedFieldChange(old,k,v));if(k==='code'){setMember(null);setLookupMessage('');resetReservation(true)}if(k==='channel')invalidateRewardChecks()}
 async function lookup(){
  const code=memberCode(input.code)
  if(!active||!needsLookup||busy||!code)return
  setBusy(true);setMember(null);setLookupMessage('');resetReservation(true);setInput(old=>({...old,verified:false}))
  try{const result=parseStaffMember(await rpc('kiki_rewards_staff_member',{p_code:code}),code);setMember(result)}
  catch{setLookupMessage('No se pudo consultar la membresía. Verifica el código o la habilitación del módulo.')}
  finally{setBusy(false)}
 }
 async function record(e){
  e.preventDefault()
  if(!active||busy||!salePayload||!memberReady||(redemptionDraft.enabled&&!redemptionPayload))return
  setBusy(true);setMessage('')
  try{
   const usingReward=redemptionDraft.enabled
   const raw=await rpc(usingReward?'kiki_rewards_staff_record_redemption':'kiki_purchase_record_sale',usingReward?redemptionPayload:salePayload)
   const result=usingReward?parseStaffRedemptionResult(raw,reservation):raw
   if(typeof result?.recorded!=='boolean'||!Number.isSafeInteger(result.points)||result.points<0)throw Error('Respuesta inválida')
   setMessage(result.recorded?(usingReward?'Compra y canje registrados':'Compra registrada')+(Number.isSafeInteger(result.earnedUnits)?' · '+fmt(result.earnedUnits/POINT_UNITS)+' puntos generados.':result.points?' · '+result.points+' puntos.':'.'):(usingReward?'Esta compra y su canje ya estaban registrados. No se duplicaron puntos.':'Esta compra ya estaba registrada. No se duplicaron puntos.'))
   setInput(initial);setLines([]);setQuery('');setMember(null);setLookupMessage('');resetReservation()
  }catch{setMessage(redemptionDraft.enabled?'No se pudo confirmar el resultado del canje. Consulta el código o reintenta con los mismos datos; no cobres de nuevo.':'No se pudo confirmar el registro. Comprueba los datos o reintenta con la misma referencia.')}
  finally{setBusy(false)}
 }
 async function reverse(e){
  e.preventDefault();const receipt=receiptRef(rev.receipt),reason=rev.reason.trim()
  if(!access?.authorized||busy||!receipt||reason.length<3||reason.length>180||!rev.confirmed)return
  setBusy(true);setMessage('')
  try{const result=await rpc('kiki_rewards_reverse_sale',{p_receipt:receipt,p_reason:reason});if(typeof result!=='boolean')throw Error('Respuesta inválida');setMessage(result?'Compra anulada. El saldo se recalculó.':'No se encontró una compra pendiente de anulación.');setRev({receipt:'',reason:'',confirmed:false});setMember(null);resetReservation(true);setInput(old=>({...old,verified:false}))}catch{setMessage('No se pudo anular la compra.')}finally{setBusy(false)}
 }
 // Never show privileged data or controls based on route access or user metadata.
 return <section className="kd-module kfrw-desk" id="kd-rewards"><h2>Compras verificadas y Rewards</h2>{!access?.authorized?<p>La gestión de membresías requiere habilitar el módulo y asignar permisos específicos.</p>:<>
 {access.policyVersion===2&&<p>Classic: $20/pt · Gold: $15/pt · Black: $12/pt · Privé: $10/pt. El servidor determina el nivel y conserva las fracciones. {redemptionEnabled?' Canjes en tienda habilitados.':' Canjes desactivados.'}</p>}
 <p>{active?'Registra únicamente compras pagadas y verificadas en el sistema de ventas.':'Registro de compras desactivado. No se pueden registrar compras nuevas.'}</p>
 {active&&<form className="kfrw-form" onSubmit={record}><fieldset className="kfrw-desk-fields" disabled={busy}><label>Código de cliente<input required value={input.code} onChange={e=>field('code',e.target.value)} placeholder="KF-…" maxLength={19} autoComplete="off"/></label>{needsLookup&&<div className="kfrw-staff-lookup">
 <button type="button" onClick={lookup} disabled={busy||!memberCode(input.code)}>Consultar cliente</button>
 {lookupMessage&&<p role="status">{lookupMessage}</p>}
 {lookupMatches(member,input.code)&&<div className="kfrw-staff-summary" role="status">
 {member.optedIn?<><div><small>Nivel vigente</small><strong>{TIERS.find(t=>t.id===member.tier)?.name}</strong></div><div><small>Puntos disponibles</small><strong>{fmt(member.balance)}</strong></div><div><small>Compras válidas (12 meses)</small><strong>${fmt(member.qualifyingCents/100)}</strong></div>{member.reviewHold&&<p>Canjes en revisión. Registrar una compra no elimina la revisión.</p>}</>:<p>Cliente registrado, sin membresía Rewards activa. Esta compra no genera puntos.</p>}
 </div>}
 </div>}<label>Referencia única de factura o pedido<input required maxLength={80} value={input.receipt} onChange={e=>field('receipt',e.target.value)} placeholder="Identificador del comprobante" autoComplete="off"/></label><label>Canal<select value={input.channel} onChange={e=>field('channel',e.target.value)}><option value="store">Tienda física</option><option value="web">Pedido web / remoto</option></select></label>{redemptionEnabled&&<StaffRedemptionFields input={input} draft={redemptionDraft} snapshot={reservation} onField={changeRedemption} onLookup={lookupRedemption} busy={busy} canLookup={canLookupRedemption} error={redemptionError}/>}
 {redemptionDraft.enabled&&input.channel!=='store'&&<p role="status">Por ahora el canje solo está disponible para compras en tienda física.</p>}
 <label>Monto efectivamente pagado (equivalente en USD)<input required inputMode="decimal" value={input.amount} onChange={e=>field('amount',e.target.value)} placeholder="0,00"/></label>{estimate&&<p className="kfrw-staff-estimate">Estimación: +{fmt(estimate.points)} puntos con el nivel vigente.{estimate.projected.tier.id!==estimate.current.tier.id?' Esta compra podría ascender al cliente a '+estimate.projected.tier.name+'.':''} El servidor recalcula al registrar.</p>}<div className="kfph-desk-lines"><label>Fragancias del comprobante<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nombre, marca o volumen" maxLength={100}/></label>{query.trim().length>=2&&<div className="kfph-desk-results">{results.length?results.map(p=><button type="button" key={p.id} disabled={busy||lines.length>=30} onClick={()=>choose(p)}>{p.house} · {p.name}{p.ml?' · '+p.ml+' ml':''} +</button>):<p>Sin coincidencias nuevas.</p>}</div>}{lines.map(l=><div className="kfph-desk-item" key={l.productId}><strong>{l.name} <small>{l.house}{l.ml?' · '+l.ml+' ml':''}</small></strong><label>Cantidad<input type="number" min="1" max="50" required value={Number.isFinite(l.quantity)?l.quantity:''} onChange={e=>quantity(l.productId,Number(e.target.value))}/></label><button type="button" disabled={busy} onClick={()=>{setLines(old=>old.filter(x=>x.productId!==l.productId));setInput(old=>({...old,verified:false}));invalidateRewardChecks()}}>Quitar</button></div>)}</div><label className="kfrw-check"><input type="checkbox" checked={input.verified} onChange={e=>field('verified',e.target.checked)}/>Confirmo que comprobé el pago, el importe, los artículos y la pertenencia del código al cliente.</label><button type="submit" disabled={busy||!memberReady||!salePayload||(redemptionDraft.enabled&&!redemptionPayload)}>{redemptionDraft.enabled?'Registrar compra y canje':'Registrar compra verificada'}</button></fieldset></form>}
 <details className="kfrw-reverse"><summary>Anular compra completa</summary><form className="kfrw-form" onSubmit={reverse}><label>Referencia de la compra<input required maxLength={80} value={rev.receipt} onChange={e=>setRev(x=>({...x,receipt:e.target.value}))}/></label><label>Motivo de anulación<input required maxLength={180} value={rev.reason} onChange={e=>setRev(x=>({...x,reason:e.target.value}))}/></label><label className="kfrw-check"><input type="checkbox" checked={rev.confirmed} onChange={e=>setRev(x=>({...x,confirmed:e.target.checked}))}/>Confirmo que se anuló o reembolsó por completo la compra.</label><button type="submit" disabled={busy||!rev.confirmed||!receiptRef(rev.receipt)||rev.reason.trim().length<3}>Anular compra</button></form></details>
 {message&&<p role="status">{message}</p>}</>}<details className="kfrw-redemption-desk"><summary>Canjes de Rewards (prueba)</summary><RedemptionPreview mode="staff"/></details></section>
}
