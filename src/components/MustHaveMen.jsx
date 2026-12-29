import { Link } from 'react-router-dom'
import { useIndexProducts } from '../context/SanityProductsContext'
import { toSlug } from '../lib/slugs'
import { getRetailPrice } from '../lib/retail-prices'
import { usePromotions } from '../context/PromotionsContext'
import { promotionForProduct } from '../data/store-promotions'
import { useTasaCambio } from '../hooks/useTasaCambio'

const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const selection = [
  {
    house: 'Carolina Herrera', name: 'Bad Boy Cobalt', matches: p => {
      const n = normalize(p.name)
      return /bad boy cobalt/.test(n) && !/elixir|absolu|intense|tester/.test(n)
    },
  },
  {
    house: 'Azzaro', name: 'The Most Wanted Parfum', matches: p => {
      const n = normalize(p.name)
      return /the most wanted/.test(n) && !/intense|edp|eau de parfum|tester/.test(n) &&
        (normalize(p.tipo) === 'parfum' || /most wanted parfum/.test(n))
    },
  },
  {
    house: 'Yves Saint Laurent', name: 'Y Eau de Parfum', matches: p => {
      const n = normalize(p.name).replace(/^(yves saint laurent|ysl) /, '')
      return /^y( eau de parfum| edp)?$/.test(n) && normalize(p.tipo) === 'eau de parfum'
    },
  },
]

const category = '/tienda?genero=Masculino'

function findProduct(products, item) {
  return products.filter(p => {
    const brand = normalize(p.house)
    const correctBrand = brand === normalize(item.house) || (item.house === 'Yves Saint Laurent' && brand === 'ysl')
    return correctBrand && p.genero === 'Masculino' && item.matches(p)
  }).sort((a, b) => Number(Boolean(a.agotado)) - Number(Boolean(b.agotado)) ||
    Number(Number(b.ml) === 100) - Number(Number(a.ml) === 100))[0]
}

export default function MustHaveMen() {
  const products = useIndexProducts()
  const promotions = usePromotions()
  const tasa = useTasaCambio()
  return (
    <section className="bestseller-section kf-men-editorial">
      <div className="bestseller-heading-wrap">
        <h2 className="bestseller-title">Imprescindibles para hombre</h2>
        <Link to={category} className="bestseller-heading-link">Ver todo</Link>
      </div>
      <div className="kf-men-editorial-campaign">
        <img className="kf-men-editorial-photo" src="/featured/men-editorial.webp" alt="Bad Boy Cobalt, The Most Wanted Parfum y Y Eau de Parfum en una escena de arquitectura nocturna" width="1672" height="941" loading="lazy" decoding="async" />
        <div className="kf-men-editorial-index">
          {selection.map(item => {
            const p = findProduct(products, item)
            const price = p && !p.agotado && Number(p.precioUSD) > 0
              ? getRetailPrice(p, promotionForProduct(p, promotions), tasa) : null
            const destination = p ? `/tienda/${toSlug(p.house, p.name, p.ml)}` : category
            return (
              <div className="kf-men-editorial-entry" key={item.name}>
                <span className="kf-men-editorial-house">{item.house}</span>
                <Link className="kf-men-editorial-name" to={destination}>{item.name}</Link>
                {price ? <div className="kf-men-editorial-price"><strong>REF {price.usd}</strong><span>{price.bs}</span></div>
                  : <span className="kf-men-editorial-status">{p?.agotado ? 'Agotado' : 'Consultar disponibilidad'}</span>}
                <Link to={destination} className="kf-men-editorial-link">{p ? 'Ver fragancia' : 'Ver colección'}</Link>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
