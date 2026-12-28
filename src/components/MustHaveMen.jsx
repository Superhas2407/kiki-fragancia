import { Link } from 'react-router-dom'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { toSlug } from '../lib/slugs'
import { getRetailPrice } from '../lib/retail-prices'
import { usePromotions } from '../context/PromotionsContext'
import { promotionForProduct } from '../data/store-promotions'
import { useTasaCambio } from '../hooks/useTasaCambio'

const MEN_IDS = [88, 20, 256, 255, 279, 272, 104, 247, 266, 311]

function PriceTag({ product }) {
  const tasa = useTasaCambio()
  const promotions = usePromotions()
  if (!product.precioUSD) return null
  const retail = getRetailPrice(product, promotionForProduct(product, promotions), tasa)
  return <div className="kf-home-dual-price"><span className="bs-price">REF {retail.usd}</span><span className="kf-secondary-price">{retail.bs}</span></div>
}

function Card({ product, featured = false }) {
  const img = resolveProductImage(product, featured ? 640 : 320)
  return (
    <Link to={`/tienda/${toSlug(product.house, product.name, product.ml)}`} className="bs-card">
      <div className="bs-card-img-wrap">
        <img srcSet={productImageSrcSet(product)} sizes={featured ? "(max-width: 767px) 42vw, (max-width: 899px) 170px, 45vw" : "(max-width: 767px) 90px, (max-width: 899px) 170px, 122px"} decoding="async" src={img} alt={product.name} className="bs-card-img" loading="lazy" />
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

export default function MustHaveMen() {
  const products = useIndexProducts()
  const items = MEN_IDS.map(id => products.find(p => p.id === id)).filter(Boolean)
  if (!items.length) return null

  return (
    <section className="bestseller-section kf-men-selection">
      <div className="bestseller-heading-wrap">
        <h2 className="bestseller-title">Para hombre</h2>
        <Link to="/tienda?genero=Masculino" className="bestseller-heading-link">Ver todo</Link>
      </div>

      <div className="bs-row-wrap bs-mobile-only">
        <div className="bs-row">
          {items.map((p, i) => <Card key={p.id} product={p} featured={i === 0} />)}
        </div>
        <p className="bs-swipe-hint">Desliza para ver más</p>
      </div>

      <div className="bs-row-wrap bs-desktop-only">
        <div className="bs-row bs-row-desktop">
          {items.slice(0, 5).map((p, i) => <Card key={p.id} product={p} featured={i === 0} />)}
        </div>
      </div>

      <div className="bestseller-cta-wrap">
        <Link to="/tienda?genero=Masculino" className="bestseller-cta">Ver fragancias para hombres</Link>
      </div>
    </section>
  )
}
