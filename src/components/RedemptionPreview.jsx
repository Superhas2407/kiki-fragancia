import {useState} from 'react'
import {REDEMPTION_OPTIONS,redemptionPreview} from '../lib/rewards-redemption-preview'
import {currencyToCents} from '../lib/rewards'
import './Rewards.css'
const money=cents=>'$'+(cents/100).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2})
const fmt=n=>n.toLocaleString('es-VE')
const reasons={points:'El saldo de ejemplo no alcanza para esta recompensa.',minimum:'La compra de ejemplo no alcanza el mínimo propuesto.', 'other-offer':'No se combina con promociones, combos ni otros descuentos.', 'discount-cap':'El descuento supera el 10% del subtotal elegible.', 'gift-stock':'El regalo requiere comprobar disponibilidad.'}
export default function RedemptionPreview({reward,mode='customer'}){
 const first=REDEMPTION_OPTIONS.find(r=>r.points===reward?.points)??REDEMPTION_OPTIONS[1]
 const [choice,setChoice]=useState(first.points)
 const [balance,setBalance]=useState(String(first.points))
 const [subtotal,setSubtotal]=useState((first.minimumCents/100).toFixed(2))
 const [hasOtherOffer,setHasOtherOffer]=useState(false),[giftAvailable,setGiftAvailable]=useState(false)
 const picked=REDEMPTION_OPTIONS.find(r=>r.points===choice)??first
 const pointValue=/^\d{1,9}$/.test(balance)?Number(balance):null
 const cents=currencyToCents(subtotal)
 const result=pointValue!==null&&cents!==null?redemptionPreview({pointsRequired:picked.points,balance:pointValue,subtotalCents:cents,hasOtherOffer,giftAvailable}):null
 const staff=mode==='staff'
 function changeReward(points){
  const next=REDEMPTION_OPTIONS.find(r=>r.points===points)
  if(!next)return
  setChoice(points);setBalance(String(next.points));setSubtotal((next.minimumCents/100).toFixed(2));setGiftAvailable(false)
 }
 return <div className="kfrw-redemption-test">
  <div className="kfrw-redemption-heading">
   <div><h4>{staff?'Simulador de validación de canjes':picked.label}</h4><p>Simulación con datos ficticios. No modifica puntos, pedidos ni inventario.</p></div><span>Modo prueba</span>
  </div>
  {staff&&<label className="kfrw-redemption-reward-select">Recompensa<select value={choice} onChange={e=>changeReward(Number(e.target.value))}>{REDEMPTION_OPTIONS.map(r=><option key={r.points} value={r.points}>{r.label} ({r.points} pts)</option>)}</select></label>}
  <div className="kfrw-redemption-conditions">
   <div><small>Puntos requeridos</small><strong>{picked.points} pts</strong></div>
   <div><small>Compra mínima propuesta</small><strong>{money(picked.minimumCents)}</strong></div>
  </div>
  <p className="kfrw-redemption-rule">Una recompensa por compra elegible, sin acumular con otras promociones. {picked.kind==='gift'?'Regalo sujeto a disponibilidad.':'Descuento máximo propuesto del 10% del subtotal elegible.'}</p>
  <div className="kfrw-redemption-inputs">
   <label>Puntos de ejemplo<input inputMode="numeric" maxLength={9} value={balance} onChange={e=>setBalance(e.target.value)} autoComplete="off"/></label>
   <label>Subtotal de ejemplo en USD<input inputMode="decimal" maxLength={10} value={subtotal} onChange={e=>setSubtotal(e.target.value)} autoComplete="off"/></label>
  </div>
  <label className="kfrw-redemption-check"><input type="checkbox" checked={hasOtherOffer} onChange={e=>setHasOtherOffer(e.target.checked)}/> La compra tiene otra promoción o descuento</label>
  {picked.kind==='gift'&&<label className="kfrw-redemption-check"><input type="checkbox" checked={giftAvailable} onChange={e=>setGiftAvailable(e.target.checked)}/> Simular regalo disponible</label>}
  <div className={'kfrw-redemption-result'+(result?.eligible?' kfrw-redemption-pass':'')} aria-live="polite">
   {!result?<p>Introduce puntos enteros y un importe válido para calcular el ejemplo.</p>:<>
    <strong>{result.eligible?'El ejemplo cumple las reglas propuestas':'El ejemplo no cumple las reglas propuestas'}</strong>
    {!result.eligible&&<ul>{result.reasons.map(reason=><li key={reason}>{reasons[reason]}</li>)}</ul>}
    {result.eligible&&<dl><div><dt>Puntos restantes</dt><dd>{fmt(result.remainingPoints)}</dd></div><div><dt>{picked.kind==='gift'?'Regalo de ejemplo':'Descuento de ejemplo'}</dt><dd>{picked.kind==='gift'?picked.label:money(result.discountCents)}</dd></div><div><dt>Subtotal tras recompensa</dt><dd>{money(result.payableCents)}</dd></div></dl>}
   </>}
  </div>
  {staff&&<div className="kfrw-redemption-staff-check"><h5>Antes de autorizar un canje real</h5><ul><li>Verificar cliente, saldo vigente y condiciones en servidor.</li><li>Confirmar el subtotal de productos elegibles y el pago; para regalos, validar la disponibilidad.</li><li>Asociar una referencia única, reservar puntos y confirmar el canje una sola vez.</li></ul></div>}
  <p className="kfrw-redemption-note">Las condiciones son propuestas y aún requieren aprobación. No se emiten cupones ni códigos de canje.</p>
 </div>
}
