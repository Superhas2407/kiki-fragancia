import {useEffect,useState} from 'react'
import {receiptRef} from '../lib/rewards'
import {POINT_UNITS} from '../lib/rewards-tiers'
import {useAuth} from '../context/AuthContext'
import {validatePurchase,purchaseItem} from '../lib/purchases'
import {useIndexProducts} from '../context/SanityProductsContext'
import {normalizeDiscovery} from '../lib/discovery'
import RedemptionPreview from './RedemptionPreview'
import './Rewards.css'
import './PurchaseHistory.css'
const initial={code:'',receipt:'',channel:'store',amount:'',verified:false}
async function rpc(name,args){const {supabase}=await import('../lib/supabaseClient');const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
export default function RewardsDesk(){
 const {session}=useAuth()
 return session?.user?.id?<StaffPanel key={session.user.id} id={session.user.id}/>:null
}
function StaffPanel({id}){
 const [access,setAccess]=useState(null),[input,setInput]=useState(initial),[rev,setRev]=useState({receipt:'',reason:'',confirmed:false}),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 useEffect(()=>{let live=true;rpc('kiki_rewards_staff_status').then(r=>{if(live)setAccess(r?.authorized===true?r:null)}).catch(()=>{if(live)setAccess(null)});return()=>{live=false}},[id])
 const products=useIndexProducts(),[lines,setLines]=useState([]),[query,setQuery]=useState('')
 const active=access?.authorized===true&&access?.purchaseEnabled===true
 const tokens=normalizeDiscovery(query).split(' ').filter(Boolean)
 const results=query.trim().length>=2?products.filter(p=>purchaseItem(p)&&!lines.some(l=>l.productId===Number(p.id))&&tokens.every(t=>normalizeDiscovery([p.house,p.name,p.ml].join(' ')).includes(t))).slice(0,8):[]
 function choose(p){const item=purchaseItem(p);if(item)setLines(old=>old.length<30&&!old.some(l=>l.productId===item.productId)?[...old,item]:old);setQuery('')}
 function quantity(id,n){setLines(old=>old.map(l=>l.productId===id?{...l,quantity:n}:l))}

 function field(k,v){setInput(old=>({...old,[k]:v}))}
 async function record(e){
  e.preventDefault();const payload=validatePurchase(input,lines);if(!active||busy||!payload)return
  setBusy(true);setMessage('')
  try{const result=await rpc('kiki_purchase_record_sale',payload);if(typeof result?.recorded!=='boolean'||!Number.isSafeInteger(result.points)||result.points<0)throw Error('Respuesta inválida');setMessage(result.recorded?'Compra registrada'+(Number.isSafeInteger(result.earnedUnits)?' · '+(result.earnedUnits/POINT_UNITS).toLocaleString('es-VE',{maximumFractionDigits:3})+' puntos generados.':result.points?' · '+result.points+' puntos.':'.'):'Esta compra ya estaba registrada. No se duplicaron puntos.');setInput(initial);setLines([]);setQuery('')}catch{setMessage('No se registró la compra. Comprueba el código, la referencia y los permisos.')}finally{setBusy(false)}
 }
 async function reverse(e){
  e.preventDefault();const receipt=receiptRef(rev.receipt),reason=rev.reason.trim()
  if(!access?.authorized||busy||!receipt||reason.length<3||reason.length>180||!rev.confirmed)return
  setBusy(true);setMessage('')
  try{const result=await rpc('kiki_rewards_reverse_sale',{p_receipt:receipt,p_reason:reason});if(typeof result!=='boolean')throw Error('Respuesta inválida');setMessage(result?'Compra anulada. Se descontaron sus puntos.':'No se encontró una compra pendiente de anulación.');setRev({receipt:'',reason:'',confirmed:false})}catch{setMessage('No se pudo anular la compra.')}finally{setBusy(false)}
 }
 // Never show privileged data or controls based on route access or user metadata.
 return <section className="kd-module kfrw-desk" id="kd-rewards"><h2>Compras verificadas y Rewards</h2>{!access?.authorized?<p>La gestión de membresías requiere habilitar el módulo y asignar permisos específicos.</p>:<>
 {access.policyVersion===2&&<p>Classic: $20/pt · Gold: $15/pt · Black: $12/pt · Privé: $10/pt. El servidor determina el nivel y conserva las fracciones. Canjes desactivados.</p>}
 <p>{active?'Registra únicamente compras pagadas y verificadas en el sistema de ventas.':'Registro de compras desactivado. No se pueden registrar compras nuevas.'}</p>
 {active&&<form className="kfrw-form" onSubmit={record}><label>Código de cliente<input required value={input.code} onChange={e=>field('code',e.target.value)} placeholder="KF-…" autoComplete="off"/></label><label>Referencia única de factura o pedido<input required maxLength={80} value={input.receipt} onChange={e=>field('receipt',e.target.value)} placeholder="Identificador del comprobante" autoComplete="off"/></label><label>Canal<select value={input.channel} onChange={e=>field('channel',e.target.value)}><option value="store">Tienda física</option><option value="web">Pedido web</option></select></label><label>Monto equivalente en USD<input required inputMode="decimal" value={input.amount} onChange={e=>field('amount',e.target.value)} placeholder="0,00"/></label><div className="kfph-desk-lines"><label>Fragancias del comprobante<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nombre, marca o volumen" maxLength={100}/></label>{query.trim().length>=2&&<div className="kfph-desk-results">{results.length?results.map(p=><button type="button" key={p.id} disabled={busy||lines.length>=30} onClick={()=>choose(p)}>{p.house} · {p.name}{p.ml?' · '+p.ml+' ml':''} +</button>):<p>Sin coincidencias nuevas.</p>}</div>}{lines.map(l=><div className="kfph-desk-item" key={l.productId}><strong>{l.name} <small>{l.house}{l.ml?' · '+l.ml+' ml':''}</small></strong><label>Cantidad<input type="number" min="1" max="50" required value={Number.isFinite(l.quantity)?l.quantity:''} onChange={e=>quantity(l.productId,Number(e.target.value))}/></label><button type="button" disabled={busy} onClick={()=>setLines(old=>old.filter(x=>x.productId!==l.productId))}>Quitar</button></div>)}</div><label className="kfrw-check"><input type="checkbox" checked={input.verified} onChange={e=>field('verified',e.target.checked)}/>Confirmo que comprobé el pago, el importe, los artículos y la pertenencia del código al cliente.</label><button type="submit" disabled={busy||!validatePurchase(input,lines)}>Registrar compra verificada</button></form>}
 <details className="kfrw-reverse"><summary>Anular compra completa</summary><form className="kfrw-form" onSubmit={reverse}><label>Referencia de la compra<input required maxLength={80} value={rev.receipt} onChange={e=>setRev(x=>({...x,receipt:e.target.value}))}/></label><label>Motivo de anulación<input required maxLength={180} value={rev.reason} onChange={e=>setRev(x=>({...x,reason:e.target.value}))}/></label><label className="kfrw-check"><input type="checkbox" checked={rev.confirmed} onChange={e=>setRev(x=>({...x,confirmed:e.target.checked}))}/>Confirmo que se anuló o reembolsó por completo la compra.</label><button type="submit" disabled={busy||!rev.confirmed||!receiptRef(rev.receipt)||rev.reason.trim().length<3}>Anular compra</button></form></details>
 {message&&<p role="status">{message}</p>}</>}<details className="kfrw-redemption-desk"><summary>Canjes de Rewards (prueba)</summary><RedemptionPreview mode="staff"/></details></section>
}
