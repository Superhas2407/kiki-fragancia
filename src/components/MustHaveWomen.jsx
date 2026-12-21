import { Link } from 'react-router-dom'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { toSlug } from '../lib/slugs'
import { getRetailPrice } from '../lib/retail-prices'
import { usePromotions } from '../context/PromotionsContext'
import { promotionForProduct } from '../data/store-promotions'
import { useTasaCambio } from '../hooks/useTasaCambio'

const WOMEN_IDS = [107, 108, 240, 241, 87, 131, 81, 78, 208, 209]

function PriceTag({ product }) {
  const tasa = useTasaCambio()
  const promotions = usePromotions()
  if (!product.precioUSD) return null
  const retail = getRetailPrice(product, promotionForProduct(product, promotions), tasa)
  return <div className="kf-home-dual-price"><span className="bs-price">REF {retail.usd}</span><span className="kf-secondary-price">{retail.bs}</span></div>
}

function Card({ product }) {
  const img = resolveProductImage(product, 320)
  return (
    <Link to={`/tienda/${toSlug(product.house, product.name, product.ml)}`} className="bs-card">
      <div className="bs-card-img-wrap">
        <img srcSet={productImageSrcSet(product)} sizes="(max-width: 767px) 170px, 20vw" decoding="async" src={img} alt={product.name} className="bs-card-img" loading="lazy" />
      </div>
      <div className="bs-card-body">
        <p className="bs-card-house">{product.house}</p>
        <p className="bs-card-name">{product.name}</p>
        {product.ml && <p className="bs-card-ml">{product.ml} ml</p>}
        <PriceTag product={product} />
      </div>
    </Link>
  )
}

export default function MustHaveWomen() {
  const products = useIndexProducts()
  const items = WOMEN_IDS.map(id => products.find(p => p.id === id)).filter(Boolean)
  if (!items.length) return null

  return (
    <section className="bestseller-section">
      <div className="bestseller-heading-wrap">
        <h2 className="bestseller-title">Para mujer</h2>
        <Link to="/tienda?genero=Femenino" className="bestseller-heading-link">Ver todo <span aria-hidden="true">→</span></Link>
      </div>

      <div className="bs-row-wrap bs-mobile-only">
        <div className="bs-row">
          {items.map(p => <Card key={p.id} product={p} />)}
        </div>
        <p className="bs-swipe-hint">Desliza para ver más</p>
      </div>

      <div className="bs-row-wrap bs-desktop-only">
        <div className="bs-row bs-row-desktop">
          {items.slice(0, 5).map(p => <Card key={p.id} product={p} />)}
        </div>
      </div>

      <div className="bestseller-cta-wrap">
        <Link to="/tienda?genero=Femenino" className="bestseller-cta">Ver fragancias para mujeres</Link>
      </div>
    </section>
  )
}
