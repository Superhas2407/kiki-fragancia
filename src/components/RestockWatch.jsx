import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {useWishlist} from '../context/WishlistContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {updateCustomerMetadata} from '../lib/customer-metadata'
import {sanityClient} from '../lib/sanityClient'
import {RESTOCK_KEY,cleanRestock,changeRestock,restockStates} from '../lib/restock'
import './RestockWatch.css'

function Bell(){return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></svg>}
async function checkStock(ids){
  return sanityClient.withConfig({useCdn:false,perspective:'published'}).fetch('*[_type == "product" && id in $ids]{id,agotado}',{ids})
}
// Re-read current metadata before editing, to preserve other watch entries.
async function saveWatch(userId,id,enable){
  const {supabase}=await import('../lib/supabaseClient')
  const {data,error}=await supabase.auth.getUser()
  if(error||data?.user?.id!==userId)throw Error('La sesión cambió.')
  if(enable){
    const [result]=restockStates([id],await checkStock([id]))
    if(result?.state!=='waiting')throw Error(result?.state==='available'?'Ya figura disponible en el catálogo. Actualiza la ficha.':'No pudimos confirmar que esté agotado. Inténtalo de nuevo.')
  }
  const next=changeRestock(data.user.user_metadata?.[RESTOCK_KEY],id,enable)
  await updateCustomerMetadata(userId,{[RESTOCK_KEY]:next})
  return next
}
export function RestockButton({product}){
  const {session,loading}=useAuth()
  const {setAuthModalOpen}=useWishlist()
  const userId=session?.user?.id
  return <WatchAction key={String(userId)+':'+product.id} product={product} session={session} loading={loading} openAuth={()=>setAuthModalOpen(true)}/>
}
function WatchAction({product,session,loading,openAuth}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[override,setOverride]=useState(null)
  const saved=override??cleanRestock(session?.user?.user_metadata?.[RESTOCK_KEY]).includes(product.id)
  if(!product.agotado&&!saved)return null
  async function toggle(){
    if(!session){openAuth();return}
    if(busy)return
    setBusy(true);setMessage('')
    try{const next=await saveWatch(session.user.id,product.id,!saved);setOverride(next.includes(product.id));setMessage(saved?'Seguimiento eliminado.':'Guardado en Mi cuenta.')}
    catch(e){setMessage(e?.message==='Puedes seguir hasta 30 perfumes.'||e?.message?.startsWith('Ya figura')||e?.message?.startsWith('No pudimos confirmar')?e.message:'No pudimos guardar el seguimiento. Inténtalo de nuevo.')}
    finally{setBusy(false)}
  }
  return <div className="kfr-action"><button type="button" className="kfr-button" disabled={busy||loading} onClick={toggle}><Bell/>{busy?'Guardando…':saved?'Dejar de seguir':'Seguir reposición'}</button><p>{saved?<Link to="/mi-cuenta#reposiciones">Ver mis reposiciones →</Link>:'Consulta cuándo vuelve al catálogo desde Mi cuenta.'}</p>{message&&<p role="status">{message}</p>}</div>
}
export function RestockPanel({session}){
  const products=useIndexProducts()
  const ids=cleanRestock(session.user.user_metadata?.[RESTOCK_KEY])
  const key=ids.join(',')
  const [refresh,setRefresh]=useState(0),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
  useEffect(()=>{
    let live=true
    if(!key)return
    const requested=key.split(',').map(Number)
    checkStock(requested).then(rows=>{if(live)setResult({key,refresh,rows})}).catch(()=>{if(live)setResult({key,refresh,error:true})})
    return ()=>{live=false}
  },[key,refresh])
  const current=result?.key===key&&result?.refresh===refresh?result:null
  const states=restockStates(ids,current?.rows)
  const available=states.filter(s=>s.state==='available').length
  async function remove(id){
    if(busy)return
    setBusy(true);setMessage('')
    try{await saveWatch(session.user.id,id,false);setMessage('Seguimiento eliminado.')}
    catch{setMessage('No pudimos eliminarlo. Intenta de nuevo.')}
    finally{setBusy(false)}
  }
  return <section className="kfr-panel" id="reposiciones"><header><div className="kfr-heading"><Bell/><div><h2>Mis reposiciones</h2><p>Perfumes que estás esperando.</p></div></div>{ids.length>0&&<button type="button" disabled={!current} className="kfr-refresh" onClick={()=>setRefresh(x=>x+1)}>{current?'Actualizar':'Consultando…'}</button>}</header>
  {!ids.length?<div className="kfr-empty"><p>Cuando un perfume esté agotado, puedes seguir su reposición desde su ficha.</p><Link to="/tienda">Explorar fragancias →</Link></div>:<>
    {available>0&&<p className="kfr-notice" role="status">{available===1?'Un perfume de tu lista vuelve a figurar disponible.':available+' perfumes de tu lista vuelven a figurar disponibles.'} Confirma existencias al comprar.</p>}
    {current?.error&&<p role="status">No pudimos consultar el catálogo. Actualiza para intentarlo otra vez.</p>}
    <ul className="kfr-list">{states.map(({id,state})=>{const product=products.find(p=>p.id===id),src=product&&resolveProductImage(product,320);return <li key={id}><div className="kfr-photo">{src?<img src={src} alt="" loading="lazy"/>:<Bell/>}</div><div className="kfr-info">{product?<Link to={'/tienda/'+id}>{product.name}</Link>:<strong>Fragancia #{id}</strong>}{product&&<small>{product.house}{product.ml?' · '+product.ml+' ml':''}</small>}<span className={'kfr-state '+state}>{!current?'Consultando…':state==='available'?'Disponible en catálogo':state==='waiting'?'Aún agotado':'Sin confirmar'}</span></div><button type="button" className="kfr-remove" disabled={busy} onClick={()=>remove(id)} aria-label={'Dejar de seguir '+(product?.name||id)}>Quitar</button></li>})}</ul>
    <p className="kfr-foot">Estado consultado en Sanity. No reserva unidades ni envía avisos por correo o push.</p></>}
    {message&&<p role="status">{message}</p>}
  </section>
}
