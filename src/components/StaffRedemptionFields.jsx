import {redemptionCode,staffRedemptionQuote} from '../lib/rewards-staff-redemption'
import {memberCode} from '../lib/rewards'
const money=cents=>'$'+(cents/100).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2})
const statuses={reserved:'Reserva vigente según consulta',expired:'Reserva vencida',cancelled:'Reserva cancelada',consumed:'Canje ya registrado',refunded:'Canje reembolsado'}

export default function StaffRedemptionFields({input,draft,snapshot,onField,onLookup,busy,canLookup,error}){
 const quote=staffRedemptionQuote(snapshot,input,draft)
 return <div className="kfrw-staff-redemption">
  <label className="kfrw-check"><input type="checkbox" checked={draft.enabled} onChange={e=>onField('enabled',e.target.checked)}/>Registrar esta compra con un canje Rewards</label>
  {draft.enabled&&<>
   <p>Utiliza el código KFR de una reserva del cliente. No cobres ni entregues el regalo sin comprobar las condiciones.</p>
   <label>Código de canje<input required value={draft.code} maxLength={36} placeholder="KFR-…" autoComplete="off" onChange={e=>onField('code',e.target.value)}/></label>
   <button type="button" disabled={busy||!canLookup||!memberCode(input.code)||!redemptionCode(draft.code)} onClick={onLookup}>Consultar canje</button>
   {error&&<p role="status">{error}</p>}
   {snapshot&&<div className="kfrw-staff-summary" role="status">
    <div><small>Recompensa reservada</small><strong>{snapshot.label}</strong></div><div><small>Puntos reservados</small><strong>{snapshot.points}</strong></div><div><small>Compra mínima</small><strong>{money(snapshot.minimumCents)}</strong></div>
    <p>{statuses[snapshot.status]}. Vencimiento: {new Date(snapshot.expiresAt).toLocaleString('es-VE',{timeZone:'America/Caracas'})}.</p>
    {snapshot.receipt&&<p>Comprobante asociado: {snapshot.receipt}. No repitas el cobro.</p>}
    {snapshot.reviewHold&&<p>Canjes en revisión. No se puede confirmar.</p>}
   </div>}
   {snapshot?.status==='reserved'&&!snapshot.reviewHold&&<>
    <label>Subtotal elegible antes del canje (USD)<input required inputMode="decimal" value={draft.subtotal} placeholder="0,00" onChange={e=>onField('subtotal',e.target.value)}/></label>
    {quote&&<div className="kfrw-staff-summary"><div><small>Descuento</small><strong>{money(snapshot.discountCents)}</strong></div><div><small>Neto esperado</small><strong>{money(quote.netCents)}</strong></div>{!quote.eligible&&<p>El subtotal no cumple las condiciones.</p>}</div>}
    <label className="kfrw-check"><input type="checkbox" checked={draft.noOtherOffer} onChange={e=>onField('noOtherOffer',e.target.checked)}/>Confirmo que todos los artículos son elegibles y no hay otras promociones ni descuentos.</label>
    {snapshot.kind==='gift'&&<label className="kfrw-check"><input type="checkbox" checked={draft.giftAvailable} onChange={e=>onField('giftAvailable',e.target.checked)}/>Confirmo que el regalo está disponible y apartado para este pedido.</label>}
    <p>Ingresa el importe realmente pagado en el campo de compra. La confirmación final vuelve a validar la reserva y registra compra y canje juntos. Entrega el regalo solo tras confirmar.</p>
   </>}
  </>}
 </div>
}
