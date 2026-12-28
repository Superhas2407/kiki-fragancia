import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { useCartContext } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { toSlug } from '../lib/slugs'
import { getRetailPrice } from '../lib/retail-prices'
import { usePromotions } from '../context/PromotionsContext'
import { promotionForProduct } from '../data/store-promotions'
import { useTasaCambio } from '../hooks/useTasaCambio'
import './FeaturedShowcase.css'

const PREFERRED_IDS = [88, 20, 311, 256, 172, 202, 260, 104, 247, 266]
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const CAMPAIGNS = [
  { key: 'swy', title: 'Stronger With You Intensely', brand: 'Emporio Armani', match: (p) => /armani/.test(normalize(p.house)) && /\bstronger with you intensely\b/.test(normalize(p.name)) },
  { key: 'goodgirl', title: 'Good Girl Blush Elixir', brand: 'Carolina Herrera', match: (p) => /herrera/.test(normalize(p.house)) && /\bgood girl blush elixir\b/.test(normalize(p.name)) },
  { key: 'qahwa', title: 'Khamrah Qahwa', brand: 'Lattafa', match: (p) => /lattafa/.test(normalize(p.house)) && /\bkhamrah qahwa\b/.test(normalize(p.name)) },
]
const available = p => !p.agotado && Number(p.precioUSD) > 0
const productUrl = p => `/tienda/${toSlug(p.house, p.name, p.ml)}`

function Arrow() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5"/></svg> }
function Heart() { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.8 8.5c0 4.2-8.8 9.8-8.8 9.8S3.2 12.7 3.2 8.5a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/></svg> }
function PriceTag({ product }) {
  const tasa = useTasaCambio()
  const promotions = usePromotions()
  const retail = getRetailPrice(product, promotionForProduct(product, promotions), tasa)
  return <div className="kf-featured-price"><strong>REF {retail.usd}</strong><span>{retail.bs}</span></div>
}
function FeaturedCard({ product }) {
  const { addItem } = useCartContext()
  const { toggle, isWishlisted, busy, status } = useWishlist()
  const saved = isWishlisted(product.id)
  const [added, setAdded] = useState(false)
  useEffect(() => {
    if (!added) return
    const t = setTimeout(() => setAdded(false), 1700)
    return () => clearTimeout(t)
  }, [added])
  return <article className="kf-featured-product">
    <Link className="kf-featured-product-photo" to={productUrl(product)}>
      <img src={resolveProductImage(product, 320)} srcSet={productImageSrcSet(product)} sizes="(max-width: 767px) 176px, 160px" alt={product.name} loading="lazy" decoding="async"/>
    </Link>
    <button type="button" className="kf-featured-heart" aria-label={saved ? 'Quitar de favoritos' : 'Guardar en favoritos'} aria-pressed={saved} disabled={busy || status !== 'ready'} onClick={() => toggle(product.id)}><Heart/></button>
    <div className="kf-featured-product-copy">
      <span className="kf-featured-brand">{product.house}{product.ml ? ` · ${product.ml} ml` : ''}</span>
      <Link className="kf-featured-product-name" to={productUrl(product)}>{product.name}</Link>
      <PriceTag product={product}/>
      <button className="kf-featured-add" type="button" onClick={() => { addItem(product); setAdded(true) }} aria-label={`Agregar ${product.name} al carrito`}>{added ? 'Agregado ✓' : 'Agregar al carrito'}<span aria-hidden="true">+</span></button>
    </div>
  </article>
}

function CampaignStage({ campaigns }) {
  const [key, setKey] = useState(null)
  const [playing, setPlaying] = useState(true)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const active = Math.max(0, campaigns.findIndex(c => c.key === key))
  const campaign = campaigns[active]
  useEffect(() => {
    if (campaigns.length < 2 || !playing || hover || focus || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setKey(previous => campaigns[(Math.max(0, campaigns.findIndex(c => c.key === previous)) + 1) % campaigns.length].key), 7500)
    return () => clearInterval(timer)
  }, [campaigns, playing, hover, focus])
  if (!campaign) return null
  return <div className="kf-featured-stage" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setFocus(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false) }}>
    <Link className="kf-featured-campaign" to={productUrl(campaign.product)} aria-label={`Ver ${campaign.title}`}>
      <img key={campaign.key} src={`/featured/${campaign.key}-960.webp`} srcSet={`/featured/${campaign.key}-480.webp 480w, /featured/${campaign.key}-960.webp 960w`} sizes="(max-width: 767px) 92vw, 440px" alt={`${campaign.brand} ${campaign.title}`} loading="lazy" decoding="async" width="960" height="1200"/>
      <div className="kf-featured-campaign-copy"><span>{campaign.brand}</span><h3>{campaign.title}</h3><span className="kf-featured-campaign-cta">Ver fragancia <Arrow/></span></div>
    </Link>
    {campaigns.length > 1 && <div className="kf-featured-controls">
      <div className="kf-featured-dots">{campaigns.map((c,i) => <button key={c.key} type="button" aria-label={`Ver campaña ${c.title}`} aria-pressed={i === active} onClick={() => setKey(c.key)} />)}</div>
      <button className="kf-featured-pause" type="button" onClick={() => setPlaying(p => !p)} aria-label={playing ? 'Pausar rotación' : 'Reanudar rotación'}>{playing ? 'Ⅱ' : '▶'}</button>
    </div>}
  </div>
}
export default function BestsellerRow() {
  const products = useIndexProducts()
  const campaigns = useMemo(() => CAMPAIGNS.flatMap(c => {
    const product = products.find(p => available(p) && c.match(p))
    return product ? [{...c, product}] : []
  }), [products])
  const items = useMemo(() => {
    const preferred = PREFERRED_IDS.map(id => products.find(p => p.id === id)).filter(Boolean)
    const seen = new Set()
    const featured = new Set(campaigns.map(c => c.product.id))
    return [...preferred, ...products].filter(p => {
      const name = normalize(p.house + ' ' + p.name)
      if (!available(p) || featured.has(p.id) || seen.has(name) || !resolveProductImage(p, 320)) return false
      seen.add(name)
      return true
    }).slice(0, 4)
  }, [products, campaigns])
  if (!items.length && !campaigns.length) return null
  return <section className="kf-featured-section" aria-labelledby="kf-featured-title">
    <div className="kf-featured-heading"><h2 id="kf-featured-title">Destacados de la tienda</h2><Link to="/tienda">Ver todo <Arrow/></Link></div>
    <div className={`kf-featured-layout${campaigns.length ? '' : ' kf-featured-layout--solo'}`}>
      <CampaignStage campaigns={campaigns}/>
      {items.length > 0 && <div className="kf-featured-products">{items.map(p => <FeaturedCard key={p.id} product={p}/>)}</div>}
    </div>
  </section>
}
