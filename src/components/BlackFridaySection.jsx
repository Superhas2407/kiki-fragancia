import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { usePromotions, usePromotionsStatus } from '../context/PromotionsContext'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { buildPromotionCards } from '../data/store-promotions'
import { toSlug } from '../lib/slugs'
import { usePromotionBanner, DEFAULT_PROMOTION_BANNER } from '../hooks/usePromotionBanner'

function CampaignCard({ campaign, featured = false }) {
  const { products, name, count, price, id, conditions } = campaign
  const photos = products.filter(p => p.image || p.sanityImage?.asset).slice(0, featured ? 3 : 2)
  const combo = count > 1
  const target = combo ? '/promociones/' + id : products.length === 1
    ? '/tienda/' + toSlug(products[0].house, products[0].name, products[0].ml)
    : '/tienda?promos=1&promo=' + encodeURIComponent(id)
  const priceText = '$' + Number(price).toLocaleString('en-US', { maximumFractionDigits: 2 })
  return (
    <article className={'promo-campaign' + (featured ? ' promo-campaign--featured' : '') + (!photos.length ? ' promo-campaign--no-photos' : '')}>
      {photos.length > 0 && <div className="promo-campaign-media">
        <div className="promo-campaign-photos" style={{ '--promo-photo-count': photos.length, '--promo-photo-count-mobile': Math.min(2, photos.length) }}>
          {photos.map(p => <div className="promo-product-photo" key={p.id}>
            <img src={resolveProductImage(p, 480)} srcSet={productImageSrcSet(p)} sizes={featured ? '(max-width: 767px) 25vw, 15vw' : '(max-width: 767px) 23vw, 13vw'} alt={p.name} loading="lazy" decoding="async" />
          </div>)}
        </div>
        <p className="promo-photo-note">Modelos participantes</p>
      </div>}
      <div className="promo-campaign-copy">
        <h3>{name}</h3>
        <p className="promo-offer-price"><span>{combo ? count + ' perfumes por' : 'Precio especial'}</span><strong>{priceText}</strong></p>
        <p className="promo-currency">Pago en divisas</p>
        {conditions && <p className="promo-campaign-conditions">{conditions}</p>}
        <Link className="promo-campaign-cta" to={target}>{combo ? 'Armar combo' : products.length === 1 ? 'Ver perfume' : 'Elegir perfumes'}</Link>
      </div>
    </article>
  )
}

function CustomBanner() {
  const banner = usePromotionBanner()
  // Preserve explicitly configured Sanity artwork without resurrecting the legacy fallback.
  if (!banner || banner.desktopUrl === DEFAULT_PROMOTION_BANNER.desktopUrl) return null
  return <Link className="promo-custom-banner" to="/tienda?promos=1" aria-label={banner.altText}>
    <picture className="promo-custom-picture">
      <source media="(max-width: 767px)" srcSet={banner.mobileUrl} />
      <img src={banner.desktopUrl} alt={banner.altText} decoding="async" loading="lazy" />
    </picture>
  </Link>
}

export default function BlackFridaySection({ full = false }) {
  const promotions = usePromotions()
  const status = usePromotionsStatus()
  const products = useIndexProducts()
  const campaigns = useMemo(() => buildPromotionCards(products, promotions), [products, promotions])
  const [filter, setFilter] = useState('all')
  const hasCombos = campaigns.some(p => p.count > 1)
  const hasSpecials = campaigns.some(p => p.count === 1)
  const activeFilter = filter === 'combos' && hasCombos || filter === 'specials' && hasSpecials ? filter : 'all'
  const filtered = campaigns.filter(p => activeFilter === 'all' || (activeFilter === 'combos' ? p.count > 1 : p.count === 1))
  const shown = full ? filtered : filtered.slice(0, 3)
  const Heading = full ? 'h1' : 'h2'
  if (!campaigns.length && !full) return null

  return (
    <section id="promociones" className={'promo-showcase' + (full ? ' promo-showcase--full' : '')} aria-label="Promociones de Kiki Fragancia">
      <div className="promo-showcase-inner">
        <div className="promo-showcase-heading">
          <div>
            <Heading>Promociones</Heading>
            {campaigns.length > 0 && <p>Arma tu combo y elige tus fragancias.</p>}
          </div>
          {!full && <Link className="promo-see-all" to="/promociones">Ver todas <span aria-hidden="true">→</span></Link>}
        </div>
        {!campaigns.length ? (
          <div className="promo-empty">
            <p role="status">{status === 'loading' ? 'Consultando promociones…' : status === 'error' ? 'No pudimos verificar las promociones en este momento. Intenta más tarde.' : 'Por ahora no hay promociones disponibles para mostrar.'}</p>
            <Link to="/tienda">Explorar fragancias</Link>
          </div>
        ) : <>
          {hasCombos && hasSpecials && <div className="promo-filters" aria-label="Filtrar promociones">
            {[['all', 'Todas'], ['combos', 'Combos'], ['specials', 'Precio especial']].map(([value, label]) =>
              <button key={value} type="button" aria-pressed={activeFilter === value} onClick={() => setFilter(value)}>{label}</button>
            )}
          </div>}
          <CampaignCard campaign={shown[0]} featured />
          {shown.length > 1 && <div className="promo-campaign-grid">
            {shown.slice(1).map(campaign => <CampaignCard campaign={campaign} key={campaign.id} />)}
          </div>}
          {!full && filtered.length > shown.length && <Link className="promo-all-bottom" to="/promociones">Ver todas las promociones</Link>}
          <p className="promo-showcase-note">Promociones en divisas. Solo modelos participantes. Sujeto a disponibilidad.</p>
          {full && <CustomBanner />}
        </>}
      </div>
    </section>
  )
}

export function PromotionsPage() {
  return <main className="promotions-page">
    <Helmet>
      <title>Promociones de perfumes | KiKi Fragancia</title>
      <meta name="description" content="Descubre las promociones vigentes y arma tu combo de perfumes en KiKi Fragancia." />
    </Helmet>
    <BlackFridaySection full />
  </main>
}
