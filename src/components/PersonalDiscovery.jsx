import { formatLabels } from '../lib/storefront-copy'
import {useMemo} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {useWishlist} from '../context/WishlistContext'
import {useRecentViews} from '../context/RecentViewsContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {usePromotions} from '../context/PromotionsContext'
import {promotionForProduct} from '../data/store-promotions'
import {useTasaCambio} from '../hooks/useTasaCambio'
import {getRetailPrice} from '../lib/retail-prices'
import {notesLookup} from '../data/notes-lookup'
import {acordesByProduct} from '../data/acordes-index'
import {rankPersonalized,productAffinity,recentProducts} from '../lib/personalization'
import {compareUrl} from '../lib/product-compare'
import {toSlug} from '../lib/slugs'
import './PersonalDiscovery.css'

const url=p=>'/tienda/'+toSlug(p.house,p.name,p.ml)
const short=p=>p.name.toLowerCase().startsWith(p.house.toLowerCase()+' ')?p.name.slice(p.house.length+1):p.name
function Card({product:p,reasons=[],promotions,rate}){
 const src=resolveProductImage(p,320),price=getRetailPrice(p,promotionForProduct(p,promotions),rate)
 return <article className="kfp-card"><Link to={url(p)} className="kfp-photo">{src?<img src={src} alt={p.name} loading="lazy"/>:<span>{p.house}</span>}</Link><div className="kfp-copy"><small>{p.house}{p.ml?' ('+p.ml+' ml)':''}</small><Link className="kfp-name" to={url(p)}>{short(p)}</Link>{p.agotado?<span className="kfp-stock sold">Agotado</span>:price.base>0?<div className="kfp-price"><strong>REF: {price.usd}</strong><small>{price.bs}</small></div>:<small>Consultar precio</small>}{reasons[0]&&<p className="kfp-reason">{reasons[0]}</p>}<Link className="kfp-detail" to={url(p)}>Ver perfume</Link></div></article>
}
export function PersonalDiscovery({eligibleIds,limit=4,account=false}){
 const {session}=useAuth(),wish=useWishlist(),products=useIndexProducts(),promotions=usePromotions(),rate=useTasaCambio()
 const meta=session?.user?.user_metadata
 const recs=useMemo(()=>session?rankPersonalized(products,meta?.kiki_discovery_v1,meta?.kiki_collection_v1,wish.status==='ready'?wish.ids:[],acordesByProduct,notesLookup,{eligibleIds,limit}):[],[session,meta,products,wish.status,wish.ids,eligibleIds,limit])
 if(!session)return null
 if(!recs.length)return account?<section className="kfp-section" id="recomendaciones"><header><div><h2>Configura tus recomendaciones</h2><p>Completa tu perfil o guarda favoritos para descubrir coincidencias reales.</p></div><Link to="/descubre">Descubrir</Link></header></section>:null
 return <section className="kfp-section" id={account?'recomendaciones':undefined}><header><div><h2>Recomendaciones según tu perfil</h2><p>Según tu perfil, favoritos y colección valorada.</p></div><Link to={account?'/descubre':'/mi-cuenta'}>{account?'Descubrir':'Mi perfil'}</Link></header><div className="kfp-grid">{recs.map(r=><Card key={r.product.id} {...r} promotions={promotions} rate={rate}/>)}</div></section>
}
export function RecentlyViewed({excludeId,limit=4}){
 const {ids,clear}=useRecentViews(),products=useIndexProducts(),promotions=usePromotions(),rate=useTasaCambio()
 const recent=recentProducts(ids,products,excludeId).slice(0,limit)
 if(!recent.length)return null
 return <section className="kfp-section kfp-recent"><header><div><h2>Vistos recientemente</h2><p>Solo durante esta visita.</p></div><button type="button" onClick={clear}>Limpiar</button></header><div className="kfp-grid">{recent.map(product=><Card key={product.id} product={product} promotions={promotions} rate={rate}/>)}</div></section>
}
export function ProductAffinity({product}){
 const {session}=useAuth(),wish=useWishlist(),products=useIndexProducts()
 const meta=session?.user?.user_metadata
 const info=useMemo(()=>session?productAffinity(product,products,meta?.kiki_discovery_v1,meta?.kiki_collection_v1,wish.status==='ready'?wish.ids:[],acordesByProduct,notesLookup):null,[product,session,meta,products,wish.ids,wish.status])
 const compare=compareUrl(info?.comparable?[product.id,info.comparable.id]:[product.id])
 const matched=info?.pref.matches||[]
 return <section className="kfp-affinity" aria-label="Afinidad personal"><div className="kfp-affinity-main"><div><h2>{session?'Afinidad con tu perfil':'Compara y descubre fragancias'}</h2>{!session?<p>Descubre perfumes según tus gustos o compara esta fragancia con otras.</p>:<>{matched.length>0?<><p>Coincide con estas preferencias guardadas:</p><div className="kfp-tags">{matched.slice(0,6).map(t=><span key={t.key+':'+t.value}>{t.label}</span>)}</div></>:info.closest?<p>Comparte acordes con {info.closest.product.name}, una fragancia que te gusta: {info.closest.shared.map(t=>t.label).join(', ')}.</p>:<p>{info.pref.preferred?'No encontramos coincidencias en las características registradas de tu perfil.':'Completa tu perfil para descubrir qué fragancias encajan contigo.'}</p>}
 {info.owned?<div className="kfp-owned">Ya tienes esta fragancia en tu colección.</div>:info.collectionMatch?<div className="kfp-collection-match"><strong>En común con {info.collectionMatch.name}</strong><span>{formatLabels(info.collectionMatch.shared.map(t=>t.label))}</span></div>:null}</>}</div><div className="kfp-affinity-actions"><Link to={compare} className="kfp-primary">{info?.comparable?'Comparar con mi colección':'Comparar perfume'}</Link><Link to={session?'/mi-cuenta':'/descubre'} className="kfp-secondary">{session?'Mi perfil olfativo':'Descubrir mi fragancia'}</Link></div></div></section>
}
