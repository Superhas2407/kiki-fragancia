import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {toSlug} from '../lib/slugs'
import {isRewardsUnconfigured} from '../lib/rewards'
import {OCCASIONS,REVIEW_STATUS,emptyReview,reviewPayload,parsePublicReviews,parseMyReview,parseReviewList,parseReviewQueue} from '../lib/product-reviews'
import './ProductReviews.css'

async function rpc(name,args={}){const {supabase}=await import('../lib/supabaseClient');const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
const format=n=>Number(n).toLocaleString('es-VE',{maximumFractionDigits:1})
const productUrl=p=>'/tienda/'+toSlug(p.house,p.name,p.ml)+'#resenas'
const labels={duration:'Duración percibida',projection:'Proyección percibida',value:'Relación calidad-precio'}
function Stars({rating}){return <span className="kfrev-stars" aria-label={rating+' de 5 estrellas'}>{'★'.repeat(Math.round(rating))}<span>{'☆'.repeat(5-Math.round(rating))}</span></span>}
function ReviewCard({review,staff=false}){
 return <article className="kfrev-opinion"><header><div><Stars rating={review.rating}/><strong>{staff?'Valoración del cliente':'Comprador verificado'}</strong></div>{review.date&&<small>{review.date.split('-').reverse().join('/')}</small>}</header>
 {review.comment&&<p className="kfrev-comment">{review.comment}</p>}
 <div className="kfrev-traits">{Object.keys(labels).filter(k=>review[k]!==null).map(k=><span key={k}>{labels[k]}: {review[k]}/5</span>)}</div>
 {!!review.occasions.length&&<div className="kfrev-tags">{review.occasions.map(k=><span key={k}>{OCCASIONS[k]}</span>)}</div>}
 </article>
}
function ReviewForm({productId,owned,onRefresh}){
 const [form,setForm]=useState(()=>owned.review?{...owned.review}:emptyReview()),[busy,setBusy]=useState(false),[msg,setMsg]=useState('')
 const payload=reviewPayload(productId,form)
 const field=(k,v)=>setForm(prev=>({...prev,[k]:v}))
 async function submit(e){e.preventDefault();if(!owned.eligible||!payload||busy)return;setBusy(true);setMsg('');try{const saved=parseMyReview(await rpc('kiki_review_save',payload),productId);if(saved.review?.status!=='pending')throw Error('Invalid result');setMsg('Reseña enviada para revisión.');onRefresh()}catch{setMsg('No pudimos guardar tu reseña. Comprueba que la compra sigue verificada.')}finally{setBusy(false)}}
 async function remove(){if(busy)return;setBusy(true);setMsg('');try{if(await rpc('kiki_review_delete',{p_product_id:Number(productId)})!==true)throw Error('Not removed');setMsg('Reseña eliminada.');setForm(emptyReview());onRefresh()}catch{setMsg('No pudimos eliminar tu reseña.')}finally{setBusy(false)}}
 return <div className="kfrev-formwrap"><h3>{owned.review?'Mi reseña':'Comparte tu experiencia'}</h3>{owned.review&&<p className="kfrev-status">{REVIEW_STATUS[owned.review.status]}{!owned.eligible?' · Compra no elegible para publicar':''}</p>}
 {owned.eligible&&<form className="kfrev-form" onSubmit={submit}><fieldset><legend>Valoración general</legend><div className="kfrev-rate">{[1,2,3,4,5].map(n=><button key={n} type="button" aria-label={n+' de 5 estrellas'} aria-pressed={form.rating===n} className={n<=form.rating?'on':''} disabled={busy} onClick={()=>field('rating',n)}>★</button>)}</div></fieldset>
 <div className="kfrev-fields">{Object.entries(labels).map(([k,label])=><label key={k}>{label}<select value={form[k]??''} disabled={busy} onChange={e=>field(k,e.target.value?Number(e.target.value):null)}><option value="">Sin valorar</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>)}</div>
 <fieldset><legend>¿Cuándo lo utilizas? (opcional)</legend><div className="kfrev-tags">{Object.entries(OCCASIONS).map(([k,label])=><button key={k} type="button" disabled={busy||(!form.occasions.includes(k)&&form.occasions.length>=5)} aria-pressed={form.occasions.includes(k)} onClick={()=>field('occasions',form.occasions.includes(k)?form.occasions.filter(x=>x!==k):[...form.occasions,k])}>{label}</button>)}</div></fieldset>
 <label>Tu experiencia (opcional)<textarea value={form.comment} disabled={busy} maxLength={500} rows={4} placeholder="¿Qué te gustó de la fragancia?" onChange={e=>field('comment',e.target.value)}/><small>{form.comment.length}/500 · No incluyas datos personales.</small></label>
 <p>Tu opinión se publicará sin tu nombre tras una revisión. Editarla la devuelve a revisión.</p>
 <button className="kfrev-primary" type="submit" disabled={busy||!payload}>{busy?'Guardando…':'Enviar reseña'}</button></form>}
 {owned.review&&<button type="button" className="kfrev-link" disabled={busy} onClick={remove}>Eliminar mi reseña</button>}{msg&&<p role="status">{msg}</p>}</div>
}
function ProductPanel({product,session}){
 const id=Number(product.id),[publicState,setPublic]=useState({kind:'loading'}),[my,setMy]=useState(null),[refresh,setRefresh]=useState(0)
 const uid=session?.user?.id
 useEffect(()=>{let live=true;rpc('kiki_review_public',{p_product_id:id}).then(v=>{if(live)setPublic({kind:'ready',data:parsePublicReviews(v)})}).catch(e=>{if(live)setPublic({kind:isRewardsUnconfigured(e)?'planned':'error'})});return()=>{live=false}},[id,refresh])
 useEffect(()=>{let live=true;if(!uid){setMy(null);return}rpc('kiki_review_my_product',{p_product_id:id}).then(v=>{if(live)setMy({uid,data:parseMyReview(v,id)})}).catch(()=>{if(live)setMy({uid,error:true})});return()=>{live=false}},[id,uid,refresh])
 const data=publicState.data,own=my?.uid===uid?my?.data:null
 const reload=()=>setRefresh(n=>n+1)
 if(publicState.kind==='loading')return null
 return <section className="kfrev kiki-container kfrev-product" id="resenas"><header className="kfrev-heading"><div><h2>Opiniones de compradores</h2><p>Experiencias de clientes con compras verificadas.</p></div>{data?.enabled&&data.count>0&&<span className="kfrev-count">{data.count} {data.count===1?'reseña':'reseñas'}</span>}</header>
 {publicState.kind==='planned'||data?.enabled===false?<div className="kfrev-empty"><p>Las reseñas verificadas estarán disponibles próximamente.</p>{own?.review&&<ReviewForm key={uid+':'+id} productId={id} owned={{...own,eligible:false}} onRefresh={reload}/>}</div>:publicState.kind==='error'?<div className="kfrev-empty"><p>No pudimos consultar las opiniones.</p><button type="button" className="kfrev-link" onClick={reload}>Reintentar</button></div>:<>
 {data.count>0?<><div className="kfrev-summary"><div className="kfrev-score"><strong>{format(data.average)}<small>/5</small></strong><Stars rating={data.average}/><span>Valoración general</span></div><div className="kfrev-meters">{Object.entries(labels).map(([k,label])=>{const m=data.metrics[k];return m.count>0?<div className="kfrev-meter" key={k}><div><strong>{label}</strong><span>{format(m.average)}/5 · {m.count} {m.count===1?'valoración':'valoraciones'}</span></div><div className="kfrev-track"><span style={{width:(m.average/5*100)+'%'}}/></div></div>:null})}</div></div><div className="kfrev-list">{data.reviews.map(r=><ReviewCard review={r} key={r.id}/>)}</div>{data.count>data.reviews.length&&<p className="kfrev-note">Mostrando las {data.reviews.length} opiniones más recientes.</p>}</>:<div className="kfrev-empty"><p>Todavía no hay opiniones publicadas sobre esta presentación.</p></div>}
 {uid?(own?.eligible||own?.review)?<ReviewForm key={uid+':'+id} productId={id} owned={own} onRefresh={reload}/>:my?.uid===uid&&my?.error?<p>No pudimos comprobar tu compra. <button type="button" className="kfrev-link" onClick={reload}>Reintentar</button></p>:own?<p className="kfrev-note">Solo los compradores verificados de esta presentación pueden publicar una reseña.</p>:null:<p className="kfrev-note">¿Compraste esta fragancia? <Link to="/mi-cuenta">Inicia sesión en tu cuenta</Link> para dejar tu opinión.</p>}
 </>}</section>
}
export function ProductReviews({product}){const {session}=useAuth();return <ProductPanel key={String(product.id)+':'+(session?.user?.id||'guest')} product={product} session={session}/>}
export function AccountReviews({session,products}){
 const uid=session.user.id,[state,setState]=useState({kind:'loading'}),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[msg,setMsg]=useState('')
 useEffect(()=>{let live=true;rpc('kiki_review_my_list').then(v=>{if(live)setState({kind:'ready',data:parseReviewList(v)})}).catch(e=>{if(live)setState({kind:isRewardsUnconfigured(e)?'planned':'error'})});return()=>{live=false}},[uid,attempt])
 async function remove(id){if(busy)return;setBusy(true);try{if(await rpc('kiki_review_delete',{p_product_id:id})!==true)throw Error('Not removed');setMsg('Reseña eliminada.');setAttempt(n=>n+1)}catch{setMsg('No pudimos eliminar tu reseña.')}finally{setBusy(false)}}
 const data=state.data
 return <section className="kfrev kfrev-account" id="mis-resenas"><header className="kfrev-heading"><div><h2>Mis reseñas</h2><p>Comparte tu experiencia con las fragancias que has comprado.</p></div>{data?.enabled&&<button className="kfrev-link" onClick={()=>setAttempt(n=>n+1)} type="button">Actualizar</button>}</header>
 {state.kind==='loading'?<p>Consultando tus reseñas…</p>:state.kind==='error'?<button type="button" className="kfrev-link" onClick={()=>setAttempt(n=>n+1)}>No pudimos consultar tus reseñas. Reintentar</button>:state.kind==='planned'||!data?.enabled?<div className="kfrev-empty"><p>Próximamente podrás valorar tus compras verificadas.</p>{data?.items.filter(x=>x.status!==null).map(item=><div key={item.productId}><strong>{products.find(p=>Number(p.id)===item.productId)?.name||item.name||'Fragancia #'+item.productId}</strong> · <button type="button" className="kfrev-link" disabled={busy} onClick={()=>remove(item.productId)}>Eliminar mi reseña</button></div>)}</div>:!data.items.length?<div className="kfrev-empty"><p>Cuando registremos tu primera compra, podrás escribir una opinión.</p><a href="#compras">Ver mis compras →</a></div>:<div className="kfrev-account-list">{data.items.map(item=>{const p=products.find(p=>Number(p.id)===item.productId),src=p&&resolveProductImage(p,240);return <article key={item.productId} className="kfrev-account-item"><div className="kfrev-thumb">{src?<img src={src} alt="" loading="lazy"/>:<span>◇</span>}</div><div><strong>{p?.name||item.name||'Fragancia #'+item.productId}</strong><small>{p?.house||item.house}{(p?.ml||item.ml)?' · '+(p?.ml||item.ml)+' ml':''}</small>{item.status&&<span><Stars rating={item.rating}/> · {REVIEW_STATUS[item.status]}{!item.eligible?' · No elegible':''}</span>}</div><div className="kfrev-account-actions">{p&&(item.eligible||item.status)&&<Link to={productUrl(p)}>{item.status?'Ver mi reseña':'Escribir reseña'} →</Link>}{!p&&item.status&&<button className="kfrev-link" disabled={busy} onClick={()=>remove(item.productId)} type="button">Eliminar reseña</button>}</div></article>})}</div>}
 {msg&&<p role="status">{msg}</p>}</section>
}
export function ReviewsDesk(){
 const {session}=useAuth();return session?.user?.id?<StaffReviews key={session.user.id}/>:null
}
function StaffReviews(){
 const products=useIndexProducts(),[filter,setFilter]=useState('pending'),[queue,setQueue]=useState(null),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[msg,setMsg]=useState('')
 useEffect(()=>{let live=true;setQueue(old=>old?{...old,items:[]}:null);rpc('kiki_review_staff_list',{p_status:filter}).then(v=>{if(live)setQueue(parseReviewQueue(v))}).catch(()=>{if(live)setQueue(null)});return()=>{live=false}},[filter,attempt])
 async function decide(r,action){if(busy||!queue?.authorized||action==='approved'&&(!queue.enabled||!r.eligible))return;setBusy(true);setMsg('');try{const ok=await rpc('kiki_review_moderate',{p_id:r.id,p_revision:r.revision,p_action:action});if(ok!==true)throw Error('Stale review');setMsg(action==='approved'?'Opinión aprobada.':'Opinión no publicada.');setAttempt(n=>n+1)}catch{setMsg('No pudimos actualizar la reseña. Puede haber cambiado; actualiza la lista.')}finally{setBusy(false)}}
 if(!queue?.authorized)return null
 return <section className="kd-module kfrev" id="kd-reviews"><header className="kfrev-heading"><div><h2>Reseñas verificadas</h2><p>Modera datos personales, spam y contenido ajeno al producto. No rechaces por una valoración negativa.</p></div><button className="kfrev-link" onClick={()=>setAttempt(n=>n+1)} type="button">Actualizar</button></header>{!queue.enabled&&<p>Publicación desactivada.</p>}<label>Estado<select value={filter} disabled={busy} onChange={e=>setFilter(e.target.value)}>{Object.entries(REVIEW_STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>{queue.items.length===0?<p>No hay reseñas en este estado.</p>:queue.items.map(r=>{const p=products.find(x=>Number(x.id)===r.productId);return <div className="kfrev-moderation" key={r.id}><h3>{p?.name||'Fragancia #'+r.productId} · {r.productId}</h3><ReviewCard review={r} staff/>{!r.eligible&&<p>Compra revertida o no elegible.</p>}<div className="kfrev-tags">{r.status!=='approved'&&<button type="button" disabled={busy||!queue.enabled||!r.eligible} onClick={()=>decide(r,'approved')}>Aprobar</button>}{r.status!=='rejected'&&<button type="button" disabled={busy} onClick={()=>decide(r,'rejected')}>No publicar</button>}</div></div>})}{msg&&<p role="status">{msg}</p>}</section>
}
