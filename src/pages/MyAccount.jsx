import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {useWishlist} from '../context/WishlistContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {cleanSavedSearches,profileLabels,rankRecommendations} from '../lib/customer-discovery'
import {updateCustomerMetadata} from '../lib/customer-metadata'
import {notesLookup} from '../data/notes-lookup'
import {acordesByProduct} from '../data/acordes-index'
import {toSlug} from '../lib/slugs'
import {writeDiscovery} from '../lib/discovery'
import {cleanPreferences} from '../lib/customer-discovery'
import Footer from '../components/Footer'
import './MyAccount.css'

function ProductTile({product,detail,onRemove,disabled}){
  const src=resolveProductImage(product,320),url='/tienda/'+toSlug(product.house,product.name,product.ml)
  return <article className="kf-account-product">
    <Link to={url} className="kf-account-product-photo">{src?<img src={src} alt={product.name} loading="lazy"/>:<span>{product.house}</span>}</Link>
    <div className="kf-account-product-copy"><span>{product.house}{product.ml?' · '+product.ml+' ml':''}</span><Link to={url}>{product.name}</Link>
    {product.agotado&&<small>Agotado</small>}{detail&&<small>{detail}</small>}
    {onRemove&&<button type="button" disabled={disabled} onClick={onRemove}>Quitar de favoritos</button>}</div>
  </article>
}
function CustomerPanel({session}){
  const wish=useWishlist(),products=useIndexProducts()
  const [status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  const meta=session.user.user_metadata||{}
  const profile=meta.kiki_discovery_v1
  const tags=profileLabels(profile)
  const saved=cleanSavedSearches(meta.kiki_saved_searches_v1)
  const favorites=products.filter(p=>wish.ids.includes(p.id))
  const recommended=useMemo(()=>rankRecommendations(products.map(p=>Array.isArray(p.acordes)?p:{...p,acordes:acordesByProduct[p.id]||[]}),profile,notesLookup,wish.ids,6),[products,profile,wish.ids])
  async function removeSearch(query){
    if(busy)return
    setBusy(true);setStatus('')
    try{await updateCustomerMetadata(session.user.id,{kiki_saved_searches_v1:saved.filter(s=>s.query!==query)});setStatus('Búsqueda eliminada.')}
    catch{setStatus('No pudimos guardar el cambio. Inténtalo de nuevo.')}
    finally{setBusy(false)}
  }
  const name=typeof meta.full_name==='string'?meta.full_name.trim().split(/\s+/)[0]:''
  return <>
    <header className="kf-account-head"><div><h1>Mi cuenta</h1><p>{name?'Hola, '+name:session.user.email}</p></div><Link className="kf-account-link" to="/tienda">Explorar fragancias</Link></header>
    <div className="kf-account-overview">
      <section className="kf-account-panel" id="preferencias">
        <h2>Mi perfil olfativo</h2>
        {tags.length?<><div className="kf-account-tags">{tags.map(t=><span key={t.key+':'+t.value}>{t.label}</span>)}</div><p>Estas son tus preferencias guardadas.</p></>:<p>Selecciona las familias, acordes, notas y presentaciones que te gustan para encontrar perfumes que encajen contigo.</p>}
        <Link to={'/tienda?'+writeDiscovery(new URLSearchParams('perfil=1'),cleanPreferences(profile)).toString()} className="kf-account-link">{tags.length?'Editar preferencias':'Crear mi perfil'}</Link>
      </section>
      <section className="kf-account-panel" id="busquedas">
        <h2>Mis búsquedas guardadas</h2>
        {!saved.length?<p>Guarda una búsqueda en el catálogo para volver a ella cuando quieras.</p>:<ul className="kf-account-searches">{saved.map(s=><li key={s.query}><Link to={'/tienda?'+s.query}>{s.name}</Link><button type="button" disabled={busy} aria-label={'Eliminar búsqueda '+s.name} onClick={()=>removeSearch(s.query)}>Eliminar</button></li>)}</ul>}
        <Link to="/tienda" className="kf-account-link">Buscar perfumes</Link>
        {status&&<p role="status">{status}</p>}
      </section>
    </div>
    <section className="kf-account-section" id="favoritos"><div className="kf-account-section-head"><h2>Mis favoritos</h2><span>{wish.ids.length} guardados</span></div>
      {wish.status==='loading'?<p>Cargando tus favoritos…</p>:wish.status==='error'?<button className="kf-account-link" type="button" onClick={wish.retry}>Reintentar carga</button>:null}
      {wish.error&&<p role="alert">{wish.error}</p>}
      {wish.status==='ready'&&wish.guestCount>0&&<div className="kf-account-sync"><p>Hay {wish.guestCount} favoritos de una sesión de invitado en este dispositivo. Puedes agregarlos a tu cuenta si son tuyos.</p><button type="button" className="kf-account-link" disabled={wish.busy} onClick={wish.importGuest}>Importar favoritos de invitado</button></div>}
      {favorites.length?<div className="kf-account-grid">{favorites.map(product=><ProductTile key={product.id} product={product} disabled={wish.busy} onRemove={()=>wish.toggle(product.id)}/>)}</div>:wish.status==='ready'&&<div className="kf-account-empty"><p>Organiza tus próximas compras guardando los perfumes que te llaman la atención.</p><Link to="/tienda" className="kf-account-link">Descubrir fragancias</Link></div>}
    </section>
    {tags.length>0&&<section className="kf-account-section" id="recomendaciones"><div className="kf-account-section-head"><h2>Fragancias para ti</h2><span>Según tus preferencias</span></div>{recommended.length?<div className="kf-account-grid">{recommended.map(({product,matched})=><ProductTile key={product.id} product={product} detail={matched.slice(0,3).map(m=>m.label).join(' · ')}/>)}</div>:<p>No hay coincidencias disponibles. Prueba otras preferencias.</p>}</section>}
  </>
}
export default function MyAccount(){
  const {session,loading}=useAuth()
  const {setAuthModalOpen}=useWishlist()
  return <><main className="kf-account-page">
    {loading?<p role="status">Cargando tu cuenta…</p>:session?<CustomerPanel key={session.user.id} session={session}/>:<div className="kf-account-guest-page"><h1>Tu espacio de fragancias</h1><p>Guarda tus favoritos, tus búsquedas y tus preferencias en un solo lugar.</p><button className="kf-account-link" type="button" onClick={()=>setAuthModalOpen(true)}>Iniciar sesión o crear cuenta</button><Link to="/tienda">Continuar explorando</Link></div>}
  </main><Footer/></>
}
