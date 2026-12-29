import {useEffect,useState} from 'react'
import {parseRewardsStatus,isRewardsUnconfigured} from '../lib/rewards'
import {TIERS,REWARDS_CATALOG,tierProgress,POINT_UNITS} from '../lib/rewards-tiers'
import './Rewards.css'
const formatPoints=n=>n.toLocaleString('es-VE')
const dateText=d=>new Date(d).toLocaleDateString('es-VE',{day:'numeric',month:'short',year:'numeric'})
async function rpc(name){
 const {supabase}=await import('../lib/supabaseClient')
 const {data,error}=await supabase.rpc(name)
 if(error)throw error
 return parseRewardsStatus(data)
}
export default function RewardsCard({session}){
 const [state,setState]=useState({kind:'loading'}),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState('')
 const id=session.user.id
 useEffect(()=>{
  let alive=true
  rpc('kiki_rewards_my_status').then(data=>{if(alive)setState({kind:'ready',data})}).catch(error=>{if(alive)setState({kind:isRewardsUnconfigured(error)?'planned':'error'})})
  return ()=>{alive=false}
 },[id,attempt])
 const data=state.data,member=data?.member
 async function join(){
  if(busy||!data?.enabled||member)return
  setBusy(true);setFeedback('')
  try{setState({kind:'ready',data:await rpc('kiki_rewards_join')});window.dispatchEvent(new Event('kiki-rewards-joined'))}catch{setFeedback('No pudimos activar tu membresía. Inténtalo de nuevo.')}finally{setBusy(false)}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(member.code);setFeedback('Código copiado.')}catch{setFeedback('Puedes seleccionar y copiar tu código.')}
 }
 const unavailable=state.kind==='planned'||state.kind==='ready'&&!data.enabled
 const tiered=data?.policyVersion===2
 const progress=tiered&&member?tierProgress(member.qualifyingCents):null
 const money=cents=>'$'+(cents/100).toLocaleString('es-VE',{maximumFractionDigits:2})
 return <section className="kfrw-section" id="rewards" aria-label="Kiki Rewards">
  <div className={'kfrw-card'+(progress?' kfrw-tier-'+progress.tier.id:'')}><div className="kfrw-brand"><img src="/logo vector letras.svg" alt="Kiki Fragancia"/><span>REWARDS</span></div>
   <div className="kfrw-main"><div><h2>{progress?'Kiki '+progress.tier.name:'Tu membresía'}</h2><p>{member?'Tus compras verificadas, en un solo lugar.':unavailable?'El club de fragancias está en preparación.':'Acumula puntos por compras verificadas.'}</p></div>
   {member?<div className="kfrw-balance"><strong>{formatPoints(member.balance)}</strong><span>Puntos disponibles</span>{tiered&&member.balanceUnits%POINT_UNITS>0&&<small className="kfrw-fraction">Más fracciones acumuladas</small>}</div>:<span className="kfrw-state">{state.kind==='loading'?'Consultando…':state.kind==='error'?'Sin conexión':unavailable?'Próximamente':'Membresía disponible'}</span>}</div>
   {progress&&<div className="kfrw-progress"><div><span>Compras de los últimos 12 meses</span><strong>{money(member.qualifyingCents)}</strong></div><progress value={progress.progress} max="100" aria-label="Progreso hacia el siguiente nivel"/>{progress.next?<p>Te faltan {money(progress.remainingCents)} para Kiki {progress.next.name}.</p>:<p>Has alcanzado el nivel Privé.</p>}<p>1 punto por cada {money(progress.tier.centsPerPoint)} en compras elegibles.</p></div>}
   {member?<div className="kfrw-code"><div><small>Código de membresía</small><strong>{member.code}</strong></div><button type="button" onClick={copy}>Copiar</button></div>:data?.enabled?<button className="kfrw-join" type="button" disabled={busy} onClick={join}>{busy?'Activando…':'Unirme a Rewards'}</button>:null}
   {feedback&&<p role="status" className="kfrw-feedback">{feedback}</p>}
  </div>
  {state.kind==='error'&&<p className="kfrw-info" role="status">No pudimos consultar Rewards. <button type="button" onClick={()=>{setState({kind:'loading'});setAttempt(n=>n+1)}}>Reintentar</button></p>}
  {unavailable&&<p className="kfrw-info">Todavía no se acreditan puntos ni se canjean recompensas.</p>}
  {data?.enabled&&!tiered&&<p className="kfrw-info">Por cada dólar equivalente de compra verificada: {data.pointsPerUsd} {data.pointsPerUsd===1?'punto':'puntos'}. Los puntos aún no tienen valor de canje.</p>}
  <div className="kfrw-plan"><h3>Niveles de membresía</h3>{unavailable&&<p>Propuesta del programa en preparación. Todavía no se activa ni se canjea.</p>}<ul className="kfrw-tier-list">{TIERS.map(t=><li key={t.id} className={'kfrw-tier-row kfrw-tier-'+t.id+(progress?.tier.id===t.id?' kfrw-tier-current':'')}><div><strong>Kiki {t.name}</strong><span>{t.thresholdCents?money(t.thresholdCents)+' en 12 meses':'Registro gratuito'}</span></div><span>1 punto / {money(t.centsPerPoint)}</span></li>)}</ul><h3>Recompensas previstas</h3><p>Catálogo de referencia. Canjes y regalos aún no habilitados.</p><ul className="kfrw-reward-list">{REWARDS_CATALOG.map(r=><li key={r.points}><strong>{r.label}</strong><span>{r.points} pts</span></li>)}</ul></div>
  {member&&<div className="kfrw-history"><header><h3>Movimientos recientes</h3><button type="button" onClick={()=>{setFeedback('');setAttempt(n=>n+1)}}>Actualizar</button></header>{!member.history.length?<p>Todavía no hay compras verificadas en tu membresía.</p>:<ul>{member.history.map(h=><li key={h.id}><div><strong>{h.channel==='store'?'Compra en tienda física':'Compra web'}</strong><small>{dateText(h.date)}{h.reversed?' (anulada)':''}</small></div><strong className={h.reversed?'kfrw-reversed':''}>{h.reversed?'':'+'}{tiered?(h.earnedUnits/POINT_UNITS).toLocaleString('es-VE',{maximumFractionDigits:3}):formatPoints(h.points)} pts</strong></li>)}</ul>}</div>}
 </section>
}
