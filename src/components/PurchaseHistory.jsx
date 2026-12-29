import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {resolveProductImage} from '../context/SanityProductsContext'
import {parsePurchaseStatus,currentPurchaseProduct,addPurchasedPerfume,mergePurchasePages} from '../lib/purchases'
import {isRewardsUnconfigured} from '../lib/rewards'
import {cleanCollection,COLLECTION_LIMIT} from '../lib/customer-collection'
import {mutateCustomerCollection} from '../lib/customer-collection-write'
import {toSlug} from '../lib/slugs'
import './PurchaseHistory.css'
const dateText=d=>new Date(d).toLocaleDateString('es-VE',{day:'numeric',month:'short',year:'numeric'})
const money=n=>'$'+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
async function rpc(name,args){const {supabase}=await import('../lib/supabaseClient');const {data,error}=await supabase.rpc(name,args);if(error)throw error;return parsePurchaseStatus(data)}
function Bag(){return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14l1 14H4zM9 7V5a3 3 0 0 1 6 0v2"/></svg>}
export default function PurchaseHistory({session,products}){
 const [state,setState]=useState({kind:'loading'}),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 const id=session.user.id,collection=cleanCollection(session.user.user_metadata?.kiki_collection_v1),data=state.data
 useEffect(()=>{let alive=true;rpc('kiki_purchase_my_status').then(data=>{if(alive)setState({kind:'ready',data})}).catch(e=>{if(alive)setState({kind:isRewardsUnconfigured(e)?'planned':'error'})});return()=>{alive=false}},[id,attempt])
 useEffect(()=>{const refresh=()=>setAttempt(n=>n+1);window.addEventListener('kiki-rewards-joined',refresh);return()=>window.removeEventListener('kiki-rewards-joined',refresh)},[])
 async function activate(){if(busy||!data?.enabled||data.code)return;setBusy(true);setMessage('');try{setState({kind:'ready',data:await rpc('kiki_purchase_activate')})}catch{setMessage('No pudimos activar el historial. Inténtalo de nuevo.')}finally{setBusy(false)}}
 async function more(){if(busy||!data?.hasMore)return;const last=data.purchases.at(-1);if(!last)return;setBusy(true);setMessage('');try{const next=await rpc('kiki_purchase_my_status',{p_before_date:last.date,p_before_id:last.id});if(next.code!==data.code)throw Error('Membership changed');setState({kind:'ready',data:{...next,purchases:mergePurchasePages(data.purchases,next.purchases)}})}catch{setMessage('No pudimos cargar más compras.')}finally{setBusy(false)}}
 async function add(sale,item){if(busy||sale.reversed)return;setBusy(true);setMessage('');try{const result=await mutateCustomerCollection(id,current=>addPurchasedPerfume(current,sale,item));setMessage(result.changed?'Perfume añadido a tu colección.':'Ya está en tu colección o alcanzaste el límite.')}catch{setMessage('No pudimos guardar el perfume.')}finally{setBusy(false)}}
 async function copy(){try{await navigator.clipboard.writeText(data.code);setMessage('Código copiado.')}catch{setMessage('Selecciona el código para copiarlo.')}}
 const planned=state.kind==='planned'||state.kind==='ready'&&!data.enabled&&!data.code
 return <section className="kfph-section" id="compras"><header><div className="kfph-heading"><Bag/><div><h2>Mis compras</h2><p>Tu historial de compras verificadas en tienda física y web.</p></div></div>{data?.code&&<button type="button" className="kfph-link" onClick={()=>{setState({kind:'loading'});setAttempt(n=>n+1)}} disabled={busy}>Actualizar</button>}</header>
 {state.kind==='loading'&&<p role="status">Consultando tus compras…</p>}
 {state.kind==='error'&&<div className="kfph-empty"><p>No pudimos consultar el historial.</p><button type="button" className="kfph-link" onClick={()=>setAttempt(n=>n+1)}>Reintentar</button></div>}
 {planned&&<div className="kfph-empty"><span className="kfph-badge">Próximamente</span><p>Estamos preparando el registro de compras verificadas. Aún no se muestran pedidos.</p></div>}
 {data?.enabled&&!data.code&&<div className="kfph-empty"><p>Activa tu historial para recibir un código que podrás presentar al verificar tus compras. No necesitas activar Rewards.</p><button className="kfph-primary" type="button" onClick={activate} disabled={busy}>{busy?'Activando…':'Activar historial'}</button></div>}
 {data?.code&&<><div className="kfph-code"><div><small>Tu código de cliente</small><strong>{data.code}</strong></div><button type="button" className="kfph-link" onClick={copy}>Copiar</button></div>
 {!data.purchases.length?<div className="kfph-empty"><p>Aún no hay compras verificadas asociadas a tu código.</p><Link to="/tienda">Explorar fragancias</Link></div>:<div className="kfph-list">{data.purchases.map(sale=><article key={sale.id} className="kfph-sale"><header><div><strong>{sale.channel==='store'?'Compra en tienda':'Compra web'}</strong><small>{dateText(sale.date)}, recibo {sale.receipt}</small></div><div className="kfph-amount"><span className={'kfph-badge'+(sale.reversed?' reversed':' verified')}>{sale.reversed?'Anulada':'Verificada'}</span><strong>{money(sale.amountCents)}</strong><small>Equiv. en USD</small></div></header>
 {sale.items.length?<ul>{sale.items.map(item=>{const p=currentPurchaseProduct(item,products),src=p&&resolveProductImage(p,320),owned=collection.some(x=>x.id===String(item.productId));return <li key={item.productId}><div className="kfph-photo">{src?<img src={src} alt="" loading="lazy"/>:<Bag/>}</div><div className="kfph-item"><strong>{item.name}</strong><small>{item.quantity} {item.quantity===1?'unidad':'unidades'}{item.ml?' de '+item.ml+' ml':''}{item.house?' de '+item.house:''}</small>{!sale.reversed&&<div className="kfph-item-actions">{p&&<Link to={'/tienda/'+toSlug(p.house,p.name,p.ml)}>{p.agotado?'Consultar perfume':'Volver a comprar'}</Link>}{owned?<span>En tu colección</span>:<button type="button" disabled={busy||collection.length>=COLLECTION_LIMIT} onClick={()=>add(sale,item)}>+ Mi colección</button>}</div>}</div></li>})}</ul>:<p className="kfph-legacy">Compra anterior sin detalle de fragancias.</p>}{sale.points>0&&<p className="kfph-points">{sale.reversed?'Puntos anulados: ':'Puntos de Rewards: +'}{sale.points}</p>}</article>)}</div>}
 {data.hasMore&&<button type="button" className="kfph-primary" onClick={more} disabled={busy}>Ver más compras</button>}</>}
 {message&&<p className="kfph-message" role="status">{message}</p>}</section>
}
