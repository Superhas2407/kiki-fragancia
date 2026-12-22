import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {useWishlist} from '../context/WishlistContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {usePromotions,usePromotionsStatus} from '../context/PromotionsContext'
import {notesLookup} from '../data/notes-lookup'
import {acordesByProduct} from '../data/acordes-index'
import {RESTOCK_KEY,cleanRestock} from '../lib/restock'
import {fetchCatalogStock,stockIds,verifiedAvailableIds} from '../lib/catalog-stock'
import {rankPersonalPromotions} from '../lib/personal-promotions'
import {toSlug} from '../lib/slugs'
import './PersonalOffers.css'
const money=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2})
function OfferCard({offer}){
 const {promotion:p,matches}=offer,{product,reason}=matches[0],combo=p.count>1
 const src=resolveProductImage(product,320)
 const target=combo?'/promociones/'+p.id:'/tienda/'+toSlug(product.house,product.name,product.ml)
 return <article className="kfpo-card"><Link className="kfpo-photo" to={target}>{src?<img src={src} alt={product.name} loading="lazy" decoding="async"/>:<span>{product.house}</span>}</Link><div className="kfpo-body">
 <div className="kfpo-price"><span>{combo?p.count+' perfumes por':'Precio especial'}</span><strong>{money(p.price)}</strong><span className="kfpo-currency">En divisas</span></div>
 <h3><Link to={target}>{p.name}</Link></h3><p className="kfpo-match">{product.name}{product.ml?' · '+product.ml+' ml':''}</p><p className="kfpo-reason">{reason}</p>{matches.length>1&&<p className="kfpo-more">+{matches.length-1} {matches.length===2?'modelo de interés':'modelos de interés'}</p>}
 <Link className="kfpo-cta" to={target}>{combo?'Armar combo':'Ver perfume'} <span aria-hidden="true">→</span></Link></div></article>
}
export default function PersonalOffers({limit=2,account=false}){
 const {session}=useAuth(),wish=useWishlist(),products=useIndexProducts(),promotions=usePromotions(),status=usePromotionsStatus()
 const userId=session?.user?.id,meta=session?.user?.user_metadata
 const favorites=wish.status==='ready'?wish.ids:[]
 const watched=cleanRestock(meta?.[RESTOCK_KEY])
 const eligible=!!userId&&status==='ready'&&(favorites.length>0||watched.length>0||['familia','acorde','nota'].some(k=>Array.isArray(meta?.kiki_discovery_v1?.[k])&&meta.kiki_discovery_v1[k].length>0)||Array.isArray(meta?.kiki_collection_v1)&&meta.kiki_collection_v1.some(e=>Number(e?.rating)>=4))
 const ids=eligible?stockIds(promotions.flatMap(p=>p.productIds)).sort((a,b)=>a-b):[]
 const key=ids.join(',')
 const [result,setResult]=useState(null)
 useEffect(()=>{
  if(!userId||!key)return
  let alive=true
  const requested=key.split(',').map(Number)
  let generation=0
  const load=async()=>{const current=++generation;try{const rows=await fetchCatalogStock(requested);if(alive&&generation===current)setResult({userId,key,available:verifiedAvailableIds(requested,rows)})}catch{if(alive&&generation===current)setResult({userId,key,available:[]})}}
  load()
  const timer=setInterval(load,60000)
  return ()=>{alive=false;clearInterval(timer)}
 },[userId,key])
 const available=result?.userId===userId&&result?.key===key?result.available:[]
 const offers=useMemo(()=>eligible?rankPersonalPromotions(products,promotions,available,meta?.kiki_discovery_v1,meta?.kiki_collection_v1,favorites,watched,acordesByProduct,notesLookup,limit):[],[eligible,products,promotions,available,meta,favorites,watched,limit])
 if(!offers.length)return null
 return <section className="kfpo-section" id={account?'promociones-para-ti':undefined} aria-label="Promociones para ti"><header><div><h2>Promociones para ti</h2><p>Ofertas vigentes que coinciden con tus gustos.</p></div>{account&&<Link to="/promociones">Ver todas →</Link>}</header><div className="kfpo-grid">{offers.map(offer=><OfferCard key={offer.promotion.id} offer={offer}/>)}</div><p className="kfpo-note">Exclusivo en divisas · Sujeto a disponibilidad de unidades.</p></section>
}
