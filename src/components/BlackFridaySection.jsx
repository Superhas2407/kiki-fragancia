import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { usePromotions, usePromotionsStatus } from '../context/PromotionsContext'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import {useAuth} from '../context/AuthContext'
import { buildPromotionCards } from '../data/store-promotions'
import { toSlug } from '../lib/slugs'
import { usePromotionBanner, DEFAULT_PROMOTION_BANNER } from '../hooks/usePromotionBanner'
import { RomeCampaign, isRomeCampaignReady, isGuessCampaignReady, isRomeFemmeCampaignReady, isOdysseyCampaignReady, isYaraCampaignReady, isVersaceCampaignReady, getCampaignArtwork, artworkStockNotice } from './RomeCampaign'

const PersonalOffers=lazy(()=>import('./PersonalOffers'))

function CampaignCard({ campaign }) {
  const { products, name, count, price, id, conditions } = campaign
  const artwork = getCampaignArtwork(campaign)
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
        {artwork ? <div className="promo-campaign-artwork"><img src={artwork.mobile} alt={artwork.alt} loading="lazy" decoding="async" /></div> : <div className="promo-campaign-photos" style={{ '--promo-photo-count': Math.max(photos.length, 1) }}>
          {photos.length ? photos.map(p => <div className="promo-product-photo" key={p.id}>
            <img src={resolveProductImage(p, 480)} srcSet={productImageSrcSet(p)} sizes="(max-width: 767px) 42vw, (max-width: 1023px) 24vw, 16vw" alt={p.name} loading="lazy" decoding="async" />
          </div>) : <div className="promo-no-photo">Ver modelos</div>}
        </div>}
        <span className="promo-photo-note">{availableText}{artwork?.unavailableCount>0 && <span className="promo-artwork-stock">{artworkStockNotice(artwork)}</span>}</span>
      </Link>
      <div className="promo-campaign-copy">
        <h3><Link to={target}>{artwork?.title||name}</Link></h3>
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

function EditorialOffer({campaign}){
  const {products,name,id,count,price}=campaign
  const artwork=getCampaignArtwork(campaign)
  const model=products.find(p=>p.image||p.sanityImage?.asset)
  const target=count>1?'/promociones/'+encodeURIComponent(id):products.length===1
    ?'/tienda/'+toSlug(products[0].house,products[0].name,products[0].ml)
    :'/tienda?promos=1&promo='+encodeURIComponent(id)
  const priceText='$'+Number(price).toLocaleString('en-US',{maximumFractionDigits:2})
  const availabilityText=products.length+(products.length===1?' modelo disponible':' modelos disponibles')
  return (
    <Link to={target} className="kf-editorial-offer">
      {artwork
        ? <img className="kf-editorial-offer-photo kf-editorial-offer-photo--campaign" src={artwork.mobile} alt="" loading="lazy" decoding="async"/>
        : model
        ? <img className="kf-editorial-offer-photo" src={resolveProductImage(model,320)} alt="" loading="lazy" decoding="async"/>
        : <span className="kf-editorial-offer-photo kf-editorial-offer-no-photo" aria-hidden="true">Ver modelos</span>}
      <div className="kf-editorial-offer-info">
        <h3>{artwork?.title||name}</h3>
        <p>{count>1?count+' perfumes por ':'Precio especial '}<strong>{priceText}</strong></p>
        <span>{availabilityText}</span>
      </div>
      <span className="kf-editorial-offer-arrow" aria-hidden="true">↗</span>
    </Link>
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
  const [featuredId, setFeaturedId] = useState(null)
  const hasCombos = campaigns.some(p => p.count > 1)
  const hasSpecials = campaigns.some(p => p.count === 1)
  const activeFilter = filter === 'combos' && hasCombos || filter === 'specials' && hasSpecials ? filter : 'all'
  const filtered = campaigns.filter(p => activeFilter === 'all' || (activeFilter === 'combos' ? p.count > 1 : p.count === 1))
  const featured = full ? [] : [filtered.find(isRomeCampaignReady), filtered.find(isGuessCampaignReady), filtered.find(isRomeFemmeCampaignReady), filtered.find(isOdysseyCampaignReady), filtered.find(isYaraCampaignReady), filtered.find(isVersaceCampaignReady)].filter(Boolean)
  const spotlight = featured.find(p => p.id === featuredId) || featured[0] || null
  // Keep every other live offer visible, including campaigns whose artwork can be selected.
  const otherCampaigns = spotlight ? [
    ...featured.filter(p => p.id !== spotlight.id),
    ...filtered.filter(p => !featured.some(f => f.id === p.id))
  ] : filtered
  const shown = full ? filtered : spotlight ? otherCampaigns : otherCampaigns.slice(0, 3)
  const Heading = full ? 'h1' : 'h2'
  if (!campaigns.length && !full) return null

  return (
    <section id="promociones" className={'promo-showcase' + (full ? ' promo-showcase--full' : spotlight ? ' promo-showcase--editorial' : '')} aria-label="Promociones de Kiki Fragancia">
      <div className="promo-showcase-inner">
        <div className="promo-showcase-heading">
          <div>
            {full && <Link className="promo-back" to="/tienda"><span aria-hidden="true">←</span> Tienda</Link>}
            <Heading>Promociones</Heading>
            {campaigns.length > 0 && !spotlight && <p>Elige tu promoción y descubre las fragancias participantes.</p>}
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
          {session&&<div className="promo-personal-slot"><Suspense fallback={null}><PersonalOffers limit={full?3:2}/></Suspense></div>}
          {(!spotlight || hasCombos && hasSpecials) && <div className="promo-toolbar">
            {hasCombos && hasSpecials ? <div className="promo-filters" aria-label="Filtrar promociones">
              {[['all', 'Todas'], ['combos', 'Combos'], ['specials', 'Precio especial']].map(([value, label]) =>
                <button key={value} type="button" aria-pressed={activeFilter === value} onClick={() => setFilter(value)}>{label}</button>
              )}
            </div> : <span className="promo-toolbar-label">{hasCombos ? 'Combos disponibles' : 'Precios especiales'}</span>}
            <span className="promo-payment-label">Exclusivo en divisas</span>
          </div>}
          {featured.length > 1 && <div className="kf-campaign-picker" data-count={featured.length} role="group" aria-label="Campañas destacadas">
            {featured.map(campaign => <button type="button" key={campaign.id}
              className={'kf-campaign-picker-button'+(spotlight?.id===campaign.id?' is-selected':'')}
              aria-pressed={spotlight?.id===campaign.id} onClick={()=>setFeaturedId(campaign.id)}>
              {getCampaignArtwork(campaign)?.tabTitle||campaign.name}
              <span aria-hidden="true">{spotlight?.id===campaign.id?'●':'→'}</span>
            </button>)}
          </div>}
          {spotlight ? <div className={'kf-promo-editorial-layout'+(!shown.length?' kf-promo-editorial-layout--single':'')}>
            <RomeCampaign key={spotlight.id} campaign={spotlight} />
            {!!shown.length && <aside className="kf-promo-editorial-rail" aria-label="Más promociones">
              <h3>Más promociones</h3>
              {shown.map(campaign=><EditorialOffer campaign={campaign} key={campaign.id}/>)}
            </aside>}
          </div> : !!shown.length && <div className="promo-campaign-grid">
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
