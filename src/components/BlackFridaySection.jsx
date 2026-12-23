import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { usePromotions, usePromotionsStatus } from '../context/PromotionsContext'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import {useAuth} from '../context/AuthContext'
import { buildPromotionCards } from '../data/store-promotions'
import { toSlug } from '../lib/slugs'
import { usePromotionBanner, DEFAULT_PROMOTION_BANNER } from '../hooks/usePromotionBanner'
import { RomeCampaign, isRomeCampaignReady } from './RomeCampaign'

const PersonalOffers=lazy(()=>import('./PersonalOffers'))

function CampaignCard({ campaign }) {
  const { products, name, count, price, id, conditions } = campaign
  const photos = products.filter(p => p.image || p.sanityImage?.asset).slice(0, 2)
  const combo = count > 1
  const target = combo ? '/promociones/' + id : products.length === 1
    ? '/tienda/' + toSlug(products[0].house, products[0].name, products[0].ml)
    : '/tienda?promos=1&promo=' + encodeURIComponent(id)
  const priceText = '$' + Number(price).toLocaleString('en-US', { maximumFractionDigits: 2 })
  const availableText = products.length + (products.length === 1 ? ' modelo disponible' : ' modelos disponibles')
  const action = combo ? 'Armar combo' : products.length === 1 ? 'Ver perfume' : 'Elegir perfumes'
  return (
    <article className="promo-campaign">
      <Link to={target} className="promo-campaign-media" aria-label={'Ver modelos de ' + name}>
        <div className="promo-campaign-photos" style={{ '--promo-photo-count': Math.max(photos.length, 1) }}>
          {photos.length ? photos.map(p => <div className="promo-product-photo" key={p.id}>
            <img src={resolveProductImage(p, 480)} srcSet={productImageSrcSet(p)} sizes="(max-width: 767px) 42vw, (max-width: 1023px) 24vw, 16vw" alt={p.name} loading="lazy" decoding="async" />
          </div>) : <div className="promo-no-photo">Ver modelos</div>}
        </div>
        <span className="promo-photo-note">{availableText}</span>
      </Link>
      <div className="promo-campaign-copy">
        <h3><Link to={target}>{name}</Link></h3>
        <div className="promo-offer">
          <p className="promo-offer-price"><span>{combo ? count + ' perfumes por' : 'Precio especial'}</span><strong>{priceText}</strong></p>
          <span className="promo-currency">En divisas</span>
        </div>
        <Link className="promo-campaign-cta" aria-label={action + ': ' + name} to={target}>{action}<span aria-hidden="true">→</span></Link>
        {conditions && <details className="promo-campaign-details">
          <summary>Condiciones</summary>
          <p className="promo-campaign-conditions">{conditions}</p>
        </details>}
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
  const {session}=useAuth()
  const promotions = usePromotions()
  const status = usePromotionsStatus()
  const products = useIndexProducts()
  const campaigns = useMemo(() => buildPromotionCards(products, promotions), [products, promotions])
  const [filter, setFilter] = useState('all')
  const hasCombos = campaigns.some(p => p.count > 1)
  const hasSpecials = campaigns.some(p => p.count === 1)
  const activeFilter = filter === 'combos' && hasCombos || filter === 'specials' && hasSpecials ? filter : 'all'
  const filtered = campaigns.filter(p => activeFilter === 'all' || (activeFilter === 'combos' ? p.count > 1 : p.count === 1))
  const spotlight = !full ? filtered.find(isRomeCampaignReady) : null
  const otherCampaigns = spotlight ? filtered.filter(p => p.id !== spotlight.id) : filtered
  const shown = full ? filtered : otherCampaigns.slice(0, spotlight ? 2 : 3)
  const Heading = full ? 'h1' : 'h2'
  if (!campaigns.length && !full) return null

  return (
    <section id="promociones" className={'promo-showcase' + (full ? ' promo-showcase--full' : '')} aria-label="Promociones de Kiki Fragancia">
      <div className="promo-showcase-inner">
        <div className="promo-showcase-heading">
          <div>
            {full && <Link className="promo-back" to="/tienda"><span aria-hidden="true">←</span> Tienda</Link>}
            <Heading>Promociones</Heading>
            {campaigns.length > 0 && <p>Elige tu promoción y descubre las fragancias participantes.</p>}
          </div>
          {!full && <Link className="promo-see-all" to="/promociones">Ver todas <span aria-hidden="true">→</span></Link>}
          {full && campaigns.length > 0 && <div className="promo-heading-count"><strong>{campaigns.length}</strong><span>{campaigns.length === 1 ? 'promoción disponible' : 'promociones disponibles'}</span></div>}
        </div>
        {!campaigns.length ? (
          <div className="promo-empty">
            <p role="status">{status === 'loading' ? 'Consultando promociones…' : status === 'error' ? 'No pudimos verificar las promociones en este momento. Intenta más tarde.' : 'Por ahora no hay promociones disponibles para mostrar.'}</p>
            <Link to="/tienda">Explorar fragancias</Link>
          </div>
        ) : <>
          {session&&<Suspense fallback={null}><PersonalOffers limit={full?3:2}/></Suspense>}
          <div className="promo-toolbar">
            {hasCombos && hasSpecials ? <div className="promo-filters" aria-label="Filtrar promociones">
              {[['all', 'Todas'], ['combos', 'Combos'], ['specials', 'Precio especial']].map(([value, label]) =>
                <button key={value} type="button" aria-pressed={activeFilter === value} onClick={() => setFilter(value)}>{label}</button>
              )}
            </div> : <span className="promo-toolbar-label">{hasCombos ? 'Combos disponibles' : 'Precios especiales'}</span>}
            <span className="promo-payment-label">Exclusivo en divisas</span>
          </div>
          {spotlight && <RomeCampaign campaign={spotlight} />}
          {!!shown.length && <div className={'promo-campaign-grid' + (spotlight ? ' promo-campaign-grid--after-rome' : '')}>
            {shown.map(campaign => <CampaignCard campaign={campaign} key={campaign.id} />)}
          </div>}
          {!full && filtered.length > shown.length + (spotlight ? 1 : 0) && <Link className="promo-all-bottom" to="/promociones">Ver todas las promociones</Link>}
          <p className="promo-showcase-note">Promociones en divisas. Solo modelos participantes. Sujeto a disponibilidad.</p>
          {full && <CustomBanner />}
        </>}
        {full&&<div className="kf-promo-help"><a href="https://wa.me/584149112002?text=Hola%2C%20me%20gustar%C3%ADa%20consultar%20las%20promociones" target="_blank" rel="noopener noreferrer">Consultar promociones por WhatsApp →</a></div>}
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
