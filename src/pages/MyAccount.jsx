import {useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {useWishlist} from '../context/WishlistContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {cleanSavedSearches,profileLabels} from '../lib/customer-discovery'
import {updateCustomerMetadata} from '../lib/customer-metadata'
import {toSlug} from '../lib/slugs'
import {writeDiscovery} from '../lib/discovery'
import {cleanPreferences} from '../lib/customer-discovery'
import Footer from '../components/Footer'
import {PersonalDiscovery,RecentlyViewed} from '../components/PersonalDiscovery'
import PurchaseHistory from '../components/PurchaseHistory'
import {AccountReviews} from '../components/ProductReviews'
import RewardsCard from '../components/RewardsCard'
import PersonalOffers from '../components/PersonalOffers'
import {RestockPanel} from '../components/RestockWatch'
import CustomerCollection from '../components/CustomerCollection'
import './MyAccount.css'

function AccountIcon({name}){
  const paths={receipt:<><path d="M5 3h14v18l-3-2-4 2-4-2-3 2z"/><path d="M8 8h8m-8 4h8m-8 4h5"/></>,star:<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z"/>,bell:<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>,tag:<><path d="M20 13 13 20 3 10V3h7z"/><circle cx="7.5" cy="7.5" r="1"/></>,bottle:<><path d="M9 3h6v4H9zM10 7v2m4-2v2M7 9h10a3 3 0 0 1 3 3v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a3 3 0 0 1 3-3z"/><path d="M9 14h6v3H9z"/></>,heart:<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>,bookmark:<path d="M6 4h12v17l-6-4-6 4z"/>,profile:<><circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>,search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></>}
  return <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
function ProductTile({product,detail,onRemove,disabled}){
  const src=resolveProductImage(product,320),url='/tienda/'+toSlug(product.house,product.name,product.ml)
  return <article className="kf-account-product">
    <Link to={url} className="kf-account-product-photo">{src?<img src={src} alt={product.name} loading="lazy"/>:<span>{product.house}</span>}</Link>
    <div className="kf-account-product-copy"><span>{product.house}{product.ml?' ('+product.ml+' ml)':''}</span><Link to={url}>{product.name}</Link>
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
  async function removeSearch(query){
    if(busy)return
    setBusy(true);setStatus('')
    try{await updateCustomerMetadata(session.user.id,{kiki_saved_searches_v1:saved.filter(s=>s.query!==query)});setStatus('Búsqueda eliminada.')}
    catch{setStatus('No pudimos guardar el cambio. Inténtalo de nuevo.')}
    finally{setBusy(false)}
  }
  const discover=useMemo(()=>{
    const seen=new Set(),items=[]
    for(const p of products){
      if(!p.agotado&&!seen.has(p.house)&&!wish.ids.includes(p.id)&&resolveProductImage(p,320)){
        seen.add(p.house);items.push(p)
        if(items.length===4)break
      }
    }
    return items
  },[products,wish.ids])
  const name=typeof meta.full_name==='string'?meta.full_name.trim().split(/\s+/)[0]:''
  return <>
    <header className="kf-account-head">
      <div className="kf-account-identity"><div className="kf-account-avatar" aria-hidden="true">{(name||session.user.email||'K').slice(0,1).toUpperCase()}</div><div><h1>{name?'Cuenta de '+name:'Mi cuenta'}</h1>{session.user.email&&<p>{session.user.email}</p>}</div></div>
      <Link className="kf-account-text-link" to="/tienda">Explorar fragancias <AccountIcon name="arrow"/></Link>
    </header>
    <nav className="kf-account-shortcuts" aria-label="Mi cuenta">
      <a href="#compras"><AccountIcon name="receipt"/><span>Compras</span></a>
      <a href="#mis-resenas"><AccountIcon name="star"/><span>Reseñas</span></a>
      <a href="#coleccion"><AccountIcon name="bottle"/><span>Colección</span></a>
      <a href="#preferencias"><AccountIcon name="profile"/><span>Mi perfil</span></a>
      <a href="#favoritos"><AccountIcon name="heart"/><span>Favoritos</span>{wish.status==='ready'&&wish.ids.length>0&&<small>{wish.ids.length}</small>}</a>
      <a href="#busquedas"><AccountIcon name="bookmark"/><span>Búsquedas</span>{saved.length>0&&<small>{saved.length}</small>}</a>
      <a href="#reposiciones"><AccountIcon name="bell"/><span>Reposiciones</span></a>
      <Link to="/promociones"><AccountIcon name="tag"/><span>Promociones</span></Link>
    </nav>
    <RewardsCard session={session}/>
    <PurchaseHistory session={session} products={products}/>
    <AccountReviews session={session} products={products}/>
    <div className="kf-account-overview">
      <section className="kf-account-profile" id="preferencias">
        <div className="kf-account-profile-content"><h2>Mi perfil olfativo</h2>
        {tags.length?<div className="kf-account-tags">{tags.map(t=><span key={t.key+':'+t.value}>{t.label}</span>)}</div>:<p>Encuentra fragancias que van con tu estilo.</p>}
        <Link to={'/tienda?'+writeDiscovery(new URLSearchParams('perfil=1'),cleanPreferences(profile)).toString()} className="kf-account-link">{tags.length?'Editar perfil':'Crear mi perfil'} <AccountIcon name="arrow"/></Link></div>
        <div className="kf-account-profile-image"><img src="/hero/unisex-mobile.webp" alt="" loading="eager"/></div>
      </section>
      <section className="kf-account-panel" id="busquedas">
        <div className="kf-account-panel-heading"><AccountIcon name="bookmark"/><h2>Mis búsquedas guardadas</h2></div>
        {!saved.length?<p>Guarda tus filtros favoritos y vuelve a ellos cuando quieras.</p>:<ul className="kf-account-searches">{saved.map(s=><li key={s.query}><Link to={'/tienda?'+s.query}><AccountIcon name="search"/>{s.name}</Link><button type="button" disabled={busy} aria-label={'Eliminar búsqueda '+s.name} onClick={()=>removeSearch(s.query)}>Eliminar</button></li>)}</ul>}
        <Link to="/tienda" className="kf-account-text-link">Buscar perfumes <AccountIcon name="arrow"/></Link>
        {status&&<p role="status">{status}</p>}
      </section>
    </div>
    <PersonalOffers account/>
    <RestockPanel session={session}/>
    <CustomerCollection session={session} products={products}/>
    <section className="kf-account-section" id="favoritos"><div className="kf-account-section-head"><h2>Mis favoritos</h2>{wish.status==='ready'&&wish.ids.length>0&&<span>{wish.ids.length} guardados</span>}</div>
      {wish.status==='loading'?<p>Cargando tus favoritos…</p>:wish.status==='error'?<button className="kf-account-link" type="button" onClick={wish.retry}>Reintentar carga</button>:null}
      {wish.error&&<p role="alert">{wish.error}</p>}
      {wish.status==='ready'&&wish.guestCount>0&&<div className="kf-account-sync"><p>Hay {wish.guestCount} favoritos de una sesión de invitado en este dispositivo. Puedes agregarlos a tu cuenta si son tuyos.</p><button type="button" className="kf-account-link" disabled={wish.busy} onClick={wish.importGuest}>Importar favoritos de invitado</button></div>}
      {favorites.length?<div className="kf-account-grid">{favorites.map(product=><ProductTile key={product.id} product={product} disabled={wish.busy} onRemove={()=>wish.toggle(product.id)}/>)}</div>:wish.status==='ready'&&<div className="kf-account-empty"><AccountIcon name="heart"/><p>Guarda los perfumes que te gustan para tenerlos siempre a mano.</p><Link to="/tienda" className="kf-account-text-link">Explorar <AccountIcon name="arrow"/></Link></div>}
    </section>
    {!tags.length&&wish.status==='ready'&&!favorites.length&&discover.length>0&&<section className="kf-account-section"><div className="kf-account-section-head"><h2>Descubre fragancias</h2><Link className="kf-account-text-link" to="/tienda">Ver tienda <AccountIcon name="arrow"/></Link></div><div className="kf-account-grid">{discover.map(product=><ProductTile key={product.id} product={product}/>)}</div></section>}
    <PersonalDiscovery account/>
    <RecentlyViewed/>
  </>
}
export default function MyAccount(){
  const {session,loading}=useAuth()
  const {setAuthModalOpen}=useWishlist()
  return <><main className="kf-account-page">
    {loading?<p role="status">Cargando tu cuenta…</p>:session?<CustomerPanel key={session.user.id} session={session}/>:<div className="kf-account-guest-page"><div className="kf-account-guest-photo"><img src="/hero/unisex-mobile.webp" alt=""/></div><div className="kf-account-guest-content"><h1>Tu cuenta de Kiki Fragancia</h1><p>Guarda tus favoritos, tus búsquedas y tus preferencias en un solo lugar.</p><button className="kf-account-link" type="button" onClick={()=>setAuthModalOpen(true)}>Iniciar sesión o crear cuenta <AccountIcon name="arrow"/></button><Link className="kf-account-text-link" to="/tienda">Continuar explorando <AccountIcon name="arrow"/></Link></div></div>}
  </main><Footer/></>
}
