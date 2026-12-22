import {useEffect,useState} from 'react'
import {parseRewardsStatus,isRewardsUnconfigured} from '../lib/rewards'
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
 return <section className="kfrw-section" id="rewards" aria-label="Kiki Rewards">
  <div className="kfrw-card"><div className="kfrw-brand"><img src="/logo vector letras.svg" alt="Kiki Fragancia"/><span>REWARDS</span></div>
   <div className="kfrw-main"><div><h2>Tu membresía</h2><p>{member?'Tus compras verificadas, en un solo lugar.':unavailable?'El club de fragancias está en preparación.':'Acumula puntos por compras verificadas.'}</p></div>
   {member?<div className="kfrw-balance"><strong>{formatPoints(member.balance)}</strong><span>Puntos acumulados</span></div>:<span className="kfrw-state">{state.kind==='loading'?'Consultando…':state.kind==='error'?'Sin conexión':unavailable?'Próximamente':'Membresía disponible'}</span>}</div>
   {member?<div className="kfrw-code"><div><small>Código de membresía</small><strong>{member.code}</strong></div><button type="button" onClick={copy}>Copiar</button></div>:data?.enabled?<button className="kfrw-join" type="button" disabled={busy} onClick={join}>{busy?'Activando…':'Unirme a Rewards'}</button>:null}
   {feedback&&<p role="status" className="kfrw-feedback">{feedback}</p>}
  </div>
  {state.kind==='error'&&<p className="kfrw-info" role="status">No pudimos consultar Rewards. <button type="button" onClick={()=>{setState({kind:'loading'});setAttempt(n=>n+1)}}>Reintentar</button></p>}
  {unavailable&&<p className="kfrw-info">Todavía no se acreditan puntos ni se canjean recompensas.</p>}
  {data?.enabled&&<p className="kfrw-info">Por cada dólar equivalente de compra verificada: {data.pointsPerUsd} {data.pointsPerUsd===1?'punto':'puntos'}. Los puntos aún no tienen valor de canje.</p>}
  {member&&<div className="kfrw-history"><header><h3>Movimientos recientes</h3><button type="button" onClick={()=>{setFeedback('');setAttempt(n=>n+1)}}>Actualizar</button></header>{!member.history.length?<p>Todavía no hay compras verificadas en tu membresía.</p>:<ul>{member.history.map(h=><li key={h.id}><div><strong>{h.channel==='store'?'Compra en tienda física':'Compra web'}</strong><small>{dateText(h.date)}{h.reversed?' · Anulada':''}</small></div><strong className={h.reversed?'kfrw-reversed':''}>{h.reversed?'':'+'}{formatPoints(h.points)} pts</strong></li>)}</ul>}</div>}
 </section>
}
