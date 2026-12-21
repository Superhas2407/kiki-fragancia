import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCartContext } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { useTasaCambio } from '../hooks/useTasaCambio'
import { useCurrency } from '../context/CurrencyContext'
import { toSlug } from '../lib/slugs'

// ============================================================
// VitrinaCard v2 — Museum gallery treatment of a product
// - Gold corner brackets (gallery frame)
// - Pedestal restored (spotlight 78%)
// - Vignette inferior reforzada
// - Eyebrow "— Corazón" / "— Salida" sobre notas
// - Gender dot (color por género)
// - N° con line under (editorial)
// - Quick-add al carrito en hover
// ============================================================

const FAMILIA_COLORS = {
  'Amaderado':         { c: '#8B6332', c2: '#3A2719' },
  'Oriental':          { c: '#B65A2D', c2: '#4C2014' },
  'Floral':            { c: '#C77B9E', c2: '#4D2434' },
  'Floral Oriental':   { c: '#A6566B', c2: '#451E2A' },
  'Floral Amaderado':  { c: '#9A6E5C', c2: '#3A2218' },
  'Floral Frutal':     { c: '#C77F58', c2: '#48241A' },
  'Frutal':            { c: '#C77F3D', c2: '#48261A' },
  'Frutal Amaderado':  { c: '#A56E4A', c2: '#3F2218' },
  'Gourmand':          { c: '#7B4F2A', c2: '#321E10' },
  'Cítrico':           { c: '#D4B048', c2: '#42351C' },
  'Aromático':         { c: '#6F8A5C', c2: '#26321E' },
}

const GENDER_DOT = {
  Masculino: 'var(--gold)', // theme-aware
  Hombre:    'var(--gold)',
  Femenino:  '#E8A0B4', // pink
  Mujer:     '#E8A0B4',
  Unisex:    '#E0DDD4', // off-white
}

function famStyle(familia) {
  const m = FAMILIA_COLORS[familia] || { c: 'var(--gold)', c2: '#3D2F12' }
  return { '--fam-c': m.c, '--fam-c2': m.c2 }
}

const PlusIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)


export default function VitrinaCard({ product, badge = null, ribbon = null, ribbonVariant = null, discount = null, promotion = null, modernPreview = false }) {
  const effectiveDiscount = discount ?? product?.descuento ?? null
  const allProducts = useIndexProducts()
  const { addItem } = useCartContext()
  const { toggle: wishlistToggle, isWishlisted } = useWishlist()
  const navigate = useNavigate()
  const cardRef = useRef(null)
  const [hover, setHover] = useState(false)
  const [added, setAdded] = useState(false)

  const wishlisted = isWishlisted(product.id)
  const agotado = !!product?.agotado

  function handleWishlist(e) {
    e.preventDefault()
    e.stopPropagation()
    wishlistToggle(product.id)
  }

  const variants = product.variantIds
    ? allProducts.filter(p => product.variantIds.includes(p.id)).sort((a, b) => a.ml - b.ml)
    : []

  function handleVariant(e, variantId) {
    e.preventDefault()
    e.stopPropagation()
    const v = allProducts.find(p => p.id === variantId)
    navigate(v ? `/tienda/${toSlug(v.house, v.name, v.ml)}` : `/tienda/${variantId}`)
  }

  const tasa = useTasaCambio()
  const { currency } = useCurrency()
  const imgSrc = resolveProductImage(product, 640)
  const genderDot = GENDER_DOT[product.genero] || GENDER_DOT.Unisex

  const displayName = product.name.toLowerCase().startsWith(product.house.toLowerCase() + ' ')
    ? product.name.slice(product.house.length + 1)
    : product.name

  function handleAdd(e) {
    e.stopPropagation()
    e.preventDefault()
    if (agotado) return
    addItem(product)
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
  }

  return (
    <Link
      ref={cardRef}
      to={`/tienda/${toSlug(product.house, product.name, product.ml)}`}
      className={`vitrina-card${modernPreview ? " vitrina-card--modern-preview" : ""}`}
      style={famStyle(product.familia)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label={`${product.house} ${product.name}${agotado ? ', agotado' : ''}`}
    >
      <div className="vitrina-display">
        <div
          className="vitrina-spotlight"
          style={{ transform: hover ? 'translate(-50%, -50%) translateY(-8px)' : 'translate(-50%, -50%)' }}
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              srcSet={productImageSrcSet(product)} sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 25vw" loading="lazy" decoding="async"
              alt={`${product.house} ${product.name}`}
              className="vitrina-img"
              style={agotado ? { opacity: 0.5, filter: 'grayscale(0.6)' } : undefined}
            />
          ) : (
            <div className="vitrina-placeholder">
              <span>{product.house}<br />{product.name}</span>
            </div>
          )}
        </div>

        <div className="vitrina-pedestal" />
        <div className="vitrina-vignette" aria-hidden="true" />

        {modernPreview ? (
          agotado ? <span className="vitrina-status-chip vitrina-status-chip--sold"><span className="vitrina-status-dot" aria-hidden="true">−</span>Agotado</span>
          : promotion?.count >= 2 ? <button type="button" className="vitrina-status-chip vitrina-status-chip--combo"
              aria-label={'Armar combo ' + promotion.name + ': ' + promotion.label + ' en divisas'}
              onClick={e => { e.preventDefault(); e.stopPropagation(); navigate('/promociones/' + promotion.id) }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="7.5" cy="7.5" r="1"/></svg>
              <span className="vitrina-ticket-copy"><small>COMBO</small><strong>{promotion.label}</strong></span><span className="vitrina-ticket-arrow" aria-hidden="true">›</span>
            </button>
          : promotion ? <span className="vitrina-status-chip vitrina-status-chip--combo"><span className="vitrina-ticket-copy"><small>OFERTA</small><strong>Precio especial</strong></span></span>
          : currency === 'usd' && effectiveDiscount ? <span className="vitrina-status-chip vitrina-status-chip--discount"><span className="vitrina-ticket-copy"><small>AHORRA</small><strong>−{effectiveDiscount}%</strong></span></span>
          : ribbon || badge ? <span className="vitrina-status-chip vitrina-status-chip--other">{ribbon || badge}</span>
          : null
        ) : <>
        {badge && (
          <span className="badge-regalo">{badge}</span>
        )}


        {agotado ? (
          <div className="vitrina-ribbon vitrina-ribbon--agotado" aria-hidden="true">
            <span>Agotado</span>
          </div>
        ) : promotion ? (
          <div
            className="vitrina-ribbon vitrina-ribbon--promo"
            role={promotion.count >= 2 ? 'button' : undefined}
            tabIndex={promotion.count >= 2 ? 0 : undefined}
            aria-label={promotion.count >= 2 ? `Armar combo ${promotion.name}` : undefined}
            onClick={promotion.count >= 2 ? e => { e.preventDefault(); e.stopPropagation(); navigate(`/promociones/${promotion.id}`) } : undefined}
            onKeyDown={promotion.count >= 2 ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); navigate(`/promociones/${promotion.id}`) } } : undefined}
          >
            <span>PROMO {promotion.label}</span>
          </div>
        ) : ribbon ? (
          <div className={`vitrina-ribbon${ribbonVariant ? ` vitrina-ribbon--${ribbonVariant}` : ''}`} aria-hidden="true">
            <span>{ribbon}</span>
          </div>
        ) : false}
        </>}

        {/* Wishlist heart button */}
        <button
          type="button"
          className={`vitrina-heart-btn${wishlisted ? ' active' : ''}`}
          onClick={handleWishlist}
          aria-label={wishlisted ? 'Quitar de lista de deseos' : 'Agregar a lista de deseos'}
        >
          {wishlisted ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--gold)" stroke="var(--gold)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
            </svg>
          )}
        </button>

        {/* Quick-add CTA */}
        {!agotado && (
          <button
            type="button"
            className={`vitrina-quick-add${hover ? ' visible' : ''}${added ? ' added' : ''}`}
            onClick={handleAdd}
            aria-label={added ? 'Agregado al carrito' : 'Agregar al carrito'}
          >
            {added ? (
              <>
                <CheckIcon />
                <span>Agregado</span>
              </>
            ) : (
              <>
                <PlusIcon />
                <span>Carrito</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="vitrina-info">
        <div className="vitrina-info-row">
          <span className="vitrina-house">
            <span className="vitrina-gender-dot" style={{ background: genderDot }} aria-hidden="true" />
            {product.house}
          </span>
          <span className="vitrina-meta">
            {({'Eau de Parfum': 'EDP', 'Eau de Toilette': 'EDT', 'Eau de Cologne': 'EDC', 'Parfum': 'PDM'})[product.tipo] ?? product.tipo} · {product.ml}ml
          </span>
        </div>
        <h3 className="vitrina-name">{displayName}</h3>
        {variants.length > 0 && (
          <div className="vitrina-size-pills">
            {[product, ...variants]
              .sort((a, b) => a.ml - b.ml)
              .map(v => (
                <button
                  key={v.id}
                  type="button"
                  className={`vitrina-size-pill${v.id === product.id ? ' active' : ''}`}
                  onClick={e => handleVariant(e, v.id)}
                  disabled={v.id === product.id}
                >
                  {v.ml}ml
                </button>
              ))}
          </div>
        )}
        {(() => {
          const allPrices = variants.length > 1
            ? variants.map(v => v.precioUSD).filter(p => p > 0)
            : product.precioUSD > 0 ? [product.precioUSD] : []
          if (!allPrices.length) return null
          const minPrice = Math.min(...allPrices)
          const hasRange = variants.length > 1 && allPrices.length > 1
          const priceUsd = promotion?.count === 1 && !hasRange ? Math.min(minPrice, promotion.price) : minPrice
          // discPrice eliminado — se muestra precio original con badge de %

          // Modo Bs — precio base sin descuento, sin badges
          const showBs = currency === 'bs' && tasa
          const bsFmt = showBs
            ? 'Bs. ' + (() => { try { return Math.round(minPrice * tasa).toLocaleString('es-VE') } catch { return Math.round(minPrice * tasa).toLocaleString() } })()
            : null

          if (showBs) {
            return (
              <div className="vitrina-price">
                <div className="vitrina-price-disc-block">
                  <span className="vitrina-price-usd vitrina-price-usd--big">
                    {hasRange ? 'Desde ' : ''}{bsFmt}
                  </span>
                </div>
              </div>
            )
          }

          return (
            <div className="vitrina-price">
              <div className="vitrina-price-disc-block">
                {!modernPreview ? (effectiveDiscount ? (
                  <span className="vitrina-price-badge">{effectiveDiscount}% DESCUENTO</span>
                ) : promotion ? <span className="vitrina-price-badge vitrina-price-badge--promo">{promotion.count === 1 ? 'PRECIO ESPECIAL · DIVISAS' : `COMBO ${promotion.label} · DIVISAS`}</span> : null) : (
                  <>
                    {promotion?.count >= 2 && <span className="vitrina-price-context">Precio individual</span>}
                    {promotion && effectiveDiscount ? <span className="vitrina-price-context">−{effectiveDiscount}% descuento</span> : null}
                  </>
                )}
                <span className="vitrina-price-usd vitrina-price-usd--big">
                  {hasRange ? 'Desde ' : ''}REF: {priceUsd}
                </span>
                {!hasRange && ((promotion?.count === 1 && minPrice > priceUsd) || product.precioOriginalUSD > minPrice) && (
                  <span style={{ fontSize: 12, opacity: 0.5, textDecoration: 'line-through', marginLeft: 6 }}>
                    REF: {promotion?.count === 1 && minPrice > priceUsd ? minPrice : product.precioOriginalUSD}
                  </span>
                )}
              </div>
            </div>
          )
        })()}
        {modernPreview && <div className="vitrina-modern-actions">
          <span className="vitrina-modern-caption">{agotado ? 'Sin disponibilidad' : promotion?.count >= 2 ? 'Combo en divisas' : promotion ? 'Oferta en divisas' : 'Original verificado'}</span>
          {!agotado && <button
            type="button"
            className={`vitrina-modern-add${added ? ' added' : ''}`}
            onClick={handleAdd}
            aria-label={added ? 'Agregado al carrito' : 'Agregar al carrito'}
          >{added ? <CheckIcon /> : <PlusIcon />}</button>}
        </div>}
      </div>
    </Link>
  )
}
