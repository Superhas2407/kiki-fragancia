import {useEffect,useState,useRef} from 'react'
import {parseRewardsStatus,isRewardsUnconfigured} from '../lib/rewards'
import {TIERS,REWARDS_CATALOG,tierProgress,POINT_UNITS,rewardProgress,tierPrivileges} from '../lib/rewards-tiers'
import RedemptionPreview from './RedemptionPreview'
import './Rewards.css'

const formatPoints=n=>n.toLocaleString('es-VE')
const money=cents=>'$'+(cents/100).toLocaleString('es-VE',{maximumFractionDigits:2})
const dateText=d=>new Date(d).toLocaleDateString('es-VE',{day:'numeric',month:'short',year:'numeric'})

async function rpc(name){
 const {supabase}=await import('../lib/supabaseClient')
 const {data,error}=await supabase.rpc(name)
 if(error)throw error
 return parseRewardsStatus(data)
}

function MemberCard({member,progress,tiered,state,unavailable,enabled,busy,join,copy,feedback}){
 const tier=progress?.tier
 return <div className={'kfrw-card kfrw-club-card kfrw-tier-'+(tier?.id??'intro')}>
  <span className="kfrw-tier-art" aria-hidden="true"/>
  <div className="kfrw-brand"><img src="/logo vector letras.svg" alt="Kiki Fragancia"/><span>REWARDS</span></div>
  <div className="kfrw-main">
   <div className="kfrw-member-title">
    <span className="kfrw-member-label">{tier?'Tu nivel actual':'Club de membresía'}</span>
    <h2>{tier?'Kiki '+tier.name:member?'Tu membresía':'Kiki Rewards'}</h2>
    {tier&&<p>1 punto por cada {money(tier.centsPerPoint)}</p>}
    {!tier&&!member&&<p>Una membresía que premia tus compras verificadas.</p>}
   </div>
   {member?<div className="kfrw-balance"><strong>{formatPoints(member.balance)}</strong><span>Puntos disponibles</span>{tiered&&member.balanceUnits%POINT_UNITS>0&&<small className="kfrw-fraction">Fracciones guardadas</small>}</div>:<span className="kfrw-state">{state==='loading'?'Consultando…':state==='error'?'Sin conexión':unavailable?'Próximamente':'Membresía disponible'}</span>}
  </div>
  {member?<div className="kfrw-code"><div><small>Código de membresía</small><strong>{member.code}</strong></div><button type="button" onClick={copy}>Copiar código</button></div>:enabled?<button className="kfrw-join" type="button" disabled={busy} onClick={join}>{busy?'Activando…':'Unirme a Rewards'}</button>:null}
  {feedback&&<p role="status" className="kfrw-feedback">{feedback}</p>}
 </div>
}


function TierPrivileges({tier}){
 const {own,inherited,next}=tierPrivileges(tier.id)
 return <div className={'kfrw-privileges kfrw-tier-'+tier.id}>
  <div className="kfrw-privileges-header">
   <div><h4>Privilegios de {tier.name}</h4><p>{tier.id==='classic'?'La base de tu membresía.':'Además de los beneficios de los niveles anteriores.'}</p></div>
   <span className="kfrw-privileges-status">Propuesta</span>
  </div>
  <ul className="kfrw-benefit-list">
   {own.map(b=><li key={b.id}><span className="kfrw-benefit-mark" aria-hidden="true"/><div><strong>{b.title}</strong><p>{b.description}</p></div></li>)}
  </ul>
  {inherited.length>0&&<details className="kfrw-inherited">
   <summary>Beneficios de niveles anteriores <span>({inherited.reduce((n,g)=>n+g.benefits.length,0)})</span></summary>
   <div className="kfrw-inherited-groups">{inherited.map(g=><div key={g.tier.id}><h5>Kiki {g.tier.name}</h5><ul>{g.benefits.map(b=><li key={b.id}>{b.title}</li>)}</ul></div>)}</div>
  </details>}
  {next&&<div className="kfrw-privileges-next"><span>En Kiki {next.tier.name}</span><strong>{next.benefit.title}</strong><small>Desde {money(next.tier.thresholdCents)} en compras verificadas en 12 meses</small></div>}
  <p className="kfrw-privileges-note">Beneficios previstos, aún no disponibles. Condiciones definitivas pendientes de aprobación.</p>
 </div>
}

function TierJourney({progress}){
 const [selected,setSelected]=useState(null)
 const current=progress?.tier??null
 const active=TIERS.find(t=>t.id===(selected??current?.id??'classic'))??TIERS[0]
 return <section className="kfrw-journey" aria-label="Niveles de membresía">
  <div className="kfrw-section-heading"><h3>Tu camino en Rewards</h3>{progress&&<span>{money(progress.qualifyingCents)} en 12 meses</span>}</div>
  {progress?<div className="kfrw-goal">
    <div><strong>{progress.next?'Próximo nivel: Kiki '+progress.next.name:'Alcanzaste Kiki Privé'}</strong><span>{progress.next?'Te faltan '+money(progress.remainingCents):'Nivel máximo'}</span></div>
    <progress value={progress.progress} max="100" aria-label="Progreso hacia el siguiente nivel"/>
   </div>:<p className="kfrw-subtle">Explora los cuatro niveles y sus condiciones. Se calculan según compras verificadas en los últimos 12 meses.</p>}
  <div className="kfrw-tier-selector" role="group" aria-label="Explorar niveles">
   {TIERS.map(t=><button type="button" key={t.id} aria-pressed={active.id===t.id} className={'kfrw-tier-option kfrw-tier-'+t.id} onClick={()=>setSelected(t.id)}>
    <span className="kfrw-tier-swatch">
     <span className="kfrw-tier-art" aria-hidden="true"/>
     <span className="kfrw-tier-brand"><img src="/logo vector letras.svg" alt="" aria-hidden="true"/><span>REWARDS</span></span>
     <span className="kfrw-tier-name"><strong>{t.name}</strong><span>1 punto / {money(t.centsPerPoint)}</span></span>
    </span>
    <span className="kfrw-tier-meta"><span className="kfrw-tier-threshold">{t.thresholdCents?'Desde '+money(t.thresholdCents):'Desde el registro'}</span><span className="kfrw-tier-indicator" aria-hidden="true"/></span>
    {current?.id===t.id&&<span className="kfrw-tier-marker">Tu nivel actual</span>}
   </button>)}
  </div>
  <div className="kfrw-tier-detail" aria-live="polite">
   <div><h4>Kiki {active.name}</h4><p>{active.thresholdCents?'Desde '+money(active.thresholdCents)+' en compras verificadas en 12 meses.':'Membresía gratuita al registrarte cuando el programa esté activo.'}</p></div>
   <div className="kfrw-tier-rate"><strong>{money(active.centsPerPoint)}</strong><span>por cada punto</span></div>
  </div>
  <TierPrivileges key={active.id} tier={active}/>
 </section>
}

function RewardCatalog({balance}){
 const [selection,setSelection]=useState(null)
 const panel=useRef(null),buttons=useRef({})
 useEffect(()=>{if(selection!==null&&panel.current){panel.current.focus({preventScroll:true});panel.current.scrollIntoView({block:'nearest',behavior:'auto'})}},[selection])
 function close(){const old=selection;setSelection(null);buttons.current[old]?.focus()}
 const hasBalance=Number.isSafeInteger(balance)&&balance>=0
 const next=hasBalance?REWARDS_CATALOG.find(r=>r.points>balance):null
 return <section className="kfrw-catalog" aria-label="Catálogo de recompensas">
  <div className="kfrw-section-heading"><h3>Recompensas</h3><span>Canjes aún no habilitados</span></div>
  {next&&<div className="kfrw-next-reward"><div><span>Tu próxima meta</span><strong>{next.label}</strong></div><div><strong>{formatPoints(next.points-balance)}</strong><span>puntos restantes</span></div></div>}
  {hasBalance&&!next&&<p className="kfrw-subtle">Tienes puntos suficientes para todas las recompensas previstas. El canje aún no está disponible.</p>}
  <div className="kfrw-reward-grid">{REWARDS_CATALOG.map(r=>{
   const status=hasBalance?rewardProgress(balance,r.points):null
   return <button type="button" key={r.points} ref={el=>{buttons.current[r.points]=el}} aria-label={'Ver condiciones de '+r.label+', '+r.points+' puntos'} aria-expanded={selection===r.points} aria-controls={selection===r.points?"kfrw-selected-redemption":undefined} onClick={()=>setSelection(r.points)} className={'kfrw-reward-item kfrw-reward-pick kfrw-reward-'+r.kind+(status?.reached?' kfrw-reward-reached':'')}>
    <span className="kfrw-reward-face">{r.kind==='discount'?<><strong>${r.amount}</strong><span>Descuento</span></>:<><span className="kfrw-reward-giftmark" aria-hidden="true"/><span>Regalo</span></>}</span>
    <span className="kfrw-reward-body"><span className="kfrw-reward-title">{r.kind==='gift'?r.label:'Descuento en compras'}</span><strong>{r.points} <span>pts</span></strong>
     {status&&<><progress value={status.percent} max="100" aria-label={'Progreso hacia '+r.label}/><small>{status.reached?'Puntos suficientes':'Faltan '+formatPoints(status.remaining)+' pts'}</small></>}
     <span className="kfrw-reward-more">Ver condiciones</span>
    </span>
   </button>
  })}</div>
  {selection!==null&&<div className="kfrw-redemption-panel" id="kfrw-selected-redemption" ref={panel} tabIndex={-1} aria-label="Simulación de canje"><button className="kfrw-redemption-close" type="button" onClick={close}>Cerrar</button><RedemptionPreview key={selection} reward={REWARDS_CATALOG.find(r=>r.points===selection)}/></div>}
  <p className="kfrw-subtle kfrw-catalog-note">Catálogo previsto, sujeto a condiciones de canje y disponibilidad. Los puntos todavía no se pueden aplicar al carrito.</p>
 </section>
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
  if(!member)return
  try{await navigator.clipboard.writeText(member.code);setFeedback('Código copiado.')}catch{setFeedback('Puedes seleccionar y copiar tu código.')}
 }
 const unavailable=state.kind==='planned'||state.kind==='ready'&&!data.enabled
 const tiered=data?.policyVersion===2
 const progress=tiered&&member?tierProgress(member.qualifyingCents):null
 return <section className="kfrw-section kfrw-club" id="rewards" aria-label="Kiki Rewards">
  <MemberCard member={member} progress={progress} tiered={tiered} state={state.kind} unavailable={unavailable} enabled={data?.enabled} busy={busy} join={join} copy={copy} feedback={feedback}/>
  {state.kind==='error'&&<p className="kfrw-info" role="status">No pudimos consultar Rewards. <button type="button" onClick={()=>{setState({kind:'loading'});setAttempt(n=>n+1)}}>Reintentar</button></p>}
  {unavailable&&<p className="kfrw-launch-note">El programa está en preparación. No se acreditan puntos ni se canjean recompensas.</p>}
  {data?.enabled&&!tiered&&<p className="kfrw-info">Por cada dólar equivalente de compra verificada: {data.pointsPerUsd} {data.pointsPerUsd===1?'punto':'puntos'}. Los puntos aún no tienen valor de canje.</p>}
  <TierJourney progress={progress}/>
  <RewardCatalog balance={tiered&&member?member.balance:null}/>
  {member&&<div className="kfrw-history"><header><h3>Movimientos recientes</h3><button type="button" onClick={()=>{setFeedback('');setAttempt(n=>n+1)}}>Actualizar</button></header>{!member.history.length?<p>Todavía no hay compras verificadas en tu membresía.</p>:<ul>{member.history.map(h=><li key={h.id}><div><strong>{h.channel==='store'?'Compra en tienda física':'Compra web'}</strong><small>{dateText(h.date)}{h.reversed?' (anulada)':''}</small></div><strong className={h.reversed?'kfrw-reversed':''}>{h.reversed?'':'+'}{tiered?(h.earnedUnits/POINT_UNITS).toLocaleString('es-VE',{maximumFractionDigits:3}):formatPoints(h.points)} pts</strong></li>)}</ul>}</div>}
 </section>
}
