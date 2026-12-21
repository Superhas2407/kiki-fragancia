import { Link } from 'react-router-dom'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { toSlug } from '../lib/slugs'
import { getRetailPrice } from '../lib/retail-prices'
import { usePromotions } from '../context/PromotionsContext'
import { promotionForProduct } from '../data/store-promotions'
import { useTasaCambio } from '../hooks/useTasaCambio'

const BESTSELLER_IDS_MOBILE = [88, 20, 311, 256, 172, 202, 260, 104, 247, 266]
const BESTSELLER_IDS_DESKTOP = [88, 20, 311, 256, 172]

function PriceTag({ product }) {
  const tasa = useTasaCambio()
  const promotions = usePromotions()
  if (!product.precioUSD) return null
  const retail = getRetailPrice(product, promotionForProduct(product, promotions), tasa)
  return <div className="kf-home-dual-price"><span className="bs-price">REF {retail.usd}</span><span className="kf-secondary-price">{retail.bs}</span></div>
}

function BsCard({ product }) {
  const img = resolveProductImage(product, 320)
  return (
    <Link to={`/tienda/${toSlug(product.house, product.name, product.ml)}`} className="bs-card">
      <div className="bs-card-img-wrap">
        <img srcSet={productImageSrcSet(product)} sizes="(max-width: 767px) 170px, 20vw" decoding="async" src={img} alt={product.name} className="bs-card-img" loading="lazy" />
      </div>
      <div className="bs-card-body">
        <p className="bs-card-name">{product.name}</p>
        <p className="bs-card-house">{product.house}</p>
        {product.ml && <p className="bs-card-ml">{product.ml} ml</p>}
        <PriceTag product={product} />
      </div>
    </Link>
  )
}

export default function BestsellerRow() {
  const products = useIndexProducts()

  const allItems = BESTSELLER_IDS_MOBILE
    .map(id => products.find(p => p.id === id))
    .filter(Boolean)

  const desktopItems = BESTSELLER_IDS_DESKTOP
    .map(id => products.find(p => p.id === id))
    .filter(Boolean)

  if (!allItems.length) return null

  return (
    <section className="bestseller-section">
      <div className="bestseller-heading-wrap">
        <h2 className="bestseller-title">Destacados de la tienda</h2>
        <Link to="/tienda" className="bestseller-heading-link">Ver todo <span aria-hidden="true">→</span></Link>
      </div>

      {/* Mobile: scroll con todos los items */}
      <div className="bs-row-wrap bs-mobile-only">
        <div className="bs-row">
          {allItems.map(p => <BsCard key={p.id} product={p} />)}
        </div>
        <p className="bs-swipe-hint">Desliza para ver más</p>
      </div>

      {/* Desktop: una sola fila de 5 */}
      <div className="bs-row-wrap bs-desktop-only">
        <div className="bs-row bs-row-desktop">
          {desktopItems.map(p => <BsCard key={p.id} product={p} />)}
        </div>
      </div>

      <div className="bestseller-cta-wrap">
        <Link to="/tienda" className="bestseller-cta">Ver toda la colección</Link>
      </div>
    </section>
  )
}
