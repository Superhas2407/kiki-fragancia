import {comboConsultation,whatsappLink} from '../lib/whatsapp-messages'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useIndexProducts, resolveProductImage, productImageSrcSet } from '../context/SanityProductsContext'
import { useCartContext } from '../context/CartContext'
import { promotionForProduct } from '../data/store-promotions'
import { usePromotions, usePromotionsStatus } from '../context/PromotionsContext'
import { getComboSelection, adjustComboSelection } from '../lib/combo-selection'
import {getCampaignArtwork,artworkStockNotice} from '../components/RomeCampaign'
import { responsiveImage, responsiveSrcSet } from '../lib/responsiveImages'
import './ArmarCombo.css'

const priceText = price => '$' + Number(price).toLocaleString('en-US', { maximumFractionDigits: 2 })


function SelectionProgress({ total, needed, selectionText }) {
  return <>
    <div className="combo-progress-row"><strong aria-live="polite">{selectionText}</strong><span>{total}/{needed}</span></div>
    <div className="combo-progress combo-progress--segments" role="progressbar" aria-label="Fragancias seleccionadas" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={Math.min(total, needed)}>
      {Array.from({length:needed},(_,index)=><span key={index} className={index<total?'is-filled':''} />)}
    </div>
  </>
}

function ComboHeading({ promo, eligible }) {
  const artwork = getCampaignArtwork({...promo, products:eligible})
  return <header className={'combo-heading'+(artwork?' combo-heading--art':'')+(artwork?.theme==='wine'?' combo-heading--guess':artwork?.theme==='teal'?' combo-heading--odyssey':artwork?.theme==='blush'?' combo-heading--yara':artwork?.theme==='denim'?' combo-heading--versace':'')}>
    {artwork && <picture className="combo-heading-art">
      <source media="(max-width: 767px)" srcSet={responsiveSrcSet(artwork.mobile)||artwork.mobile} sizes="45vw" />
      <img src={responsiveImage(artwork.desktop,960)} srcSet={responsiveSrcSet(artwork.desktop)} sizes="(max-width: 767px) 45vw, 65vw" alt={artwork.alt} decoding="async" />
    </picture>}
    <div className="combo-heading-copy">
      <h1>{artwork?.title||promo.name}</h1>
      <div className="combo-heading-price">
        <span>{promo.count} perfumes por</span>
        <strong>{priceText(promo.price)}</strong>
        <small>Exclusivo en divisas</small>
      </div>
      <p>Elige {promo.count} fragancias diferentes. Una unidad de cada modelo por combo.</p>
      {artwork?.unavailableCount>0 && <p className="combo-artwork-stock">{artworkStockNotice(artwork)}</p>}
    </div>
  </header>
}

function SelectionList({ chosen, remaining, adjust }) {
  return <div className="combo-selection-list">
    {chosen.map(({ product }) => (
      <div className="combo-selection-row" key={product.id}>
        <div className="combo-selection-thumb">
          {resolveProductImage(product, 240) && <img src={resolveProductImage(product, 240)} alt="" />}
        </div>
        <div className="combo-selection-text">
          <span>{product.name}</span>
          <small>{product.ml} ml · Seleccionado</small>
        </div>
        <button type="button" className="combo-remove" aria-label={'Quitar ' + product.name} onClick={() => adjust(product.id, -1)}>−</button>
      </div>
    ))}
    {remaining > 0 && <div className="combo-selection-empty">
      <span className="combo-slot-icon" aria-hidden="true">+</span>
      <span>{remaining === 1 ? 'Elige otra fragancia' : 'Elige ' + remaining + ' fragancias'}<small>{remaining === 1 ? 'Modelo diferente al seleccionado' : 'Modelos diferentes entre sí'}</small></span>
    </div>}
  </div>
}

function ComboBuilder({ promoId }) {
  const products = useIndexProducts()
  const { addItem, setDrawerOpen, drawerOpen } = useCartContext()
  const promotions = usePromotions()
  const status = usePromotionsStatus()
  const promo = promotions.find(p => p.id === promoId && p.active && p.count >= 2)
  const [selection, setSelection] = useState({})
  const [query, setQuery] = useState('')
  const [added, setAdded] = useState(false)
  const eligible = useMemo(() => products.filter(p => promotionForProduct(p, promotions)?.id === promoId)
    .sort((a,b) => String(a.name).localeCompare(String(b.name))), [products, promoId, promotions])
  const { chosen, total, quantities } = getComboSelection(selection, eligible)
  const needed = promo?.count || 0
  const remaining = Math.max(0, needed - total)
  const complete = needed > 0 && total === needed
  const canAdd = complete && eligible.length >= needed
  const normalizedQuery = query.trim().toLocaleLowerCase('es')
  const visible = eligible.filter(p => !normalizedQuery || (p.name + ' ' + p.house + ' ' + p.ml).toLocaleLowerCase('es').includes(normalizedQuery))

  if (!promo || eligible.length < needed) return <main className="combo-builder combo-builder-empty">
    <div className="combo-empty-state">
      <h1>{status === 'loading' ? 'Consultando la promoción…' : status === 'error' ? 'No pudimos verificar esta promoción' : 'Esta promoción no está disponible'}</h1>
      <Link to="/promociones" className="combo-back">← Ver promociones</Link>
    </div>
  </main>

  function adjust(id, delta) {
    setAdded(false)
    setSelection(prev => adjustComboSelection(prev, eligible, id, delta, promo.count))
  }

  function addCombo() {
    if (!canAdd) return
    // Revalidate against the currently eligible Sanity products, then use the existing cart pricing.
    const verified = getComboSelection(selection, eligible)
    if (verified.total !== promo.count) return
    verified.chosen.forEach(({ product }) => addItem(product, 1))
    setSelection({})
    setAdded(true)
    setDrawerOpen(true)
  }

  const selectionText = added ? 'Combo añadido al carrito' : complete ? '¡Tu combo está listo!' : total + ' de ' + needed + ' elegidos'
  const ctaText = canAdd ? 'Agregar combo al carrito' : complete ? 'Agregar combo al carrito' : remaining === 1 ? 'Elige 1 fragancia más' : 'Elige ' + remaining + ' fragancias más'

  return <main className="combo-builder combo-editorial">
    <Helmet><title>{promo.name} | KiKi Fragancia</title></Helmet>
    <div className="combo-inner">
      <Link to="/promociones" className="combo-back"><span aria-hidden="true">←</span> Promociones</Link>
      <ComboHeading promo={promo} eligible={eligible} />
      {promo.conditions && <details className="combo-terms">
        <summary>Condiciones de la promoción</summary>
        <p>{promo.conditions}</p>
      </details>}
      <div className="combo-layout">
        <section className="combo-options" aria-label="Fragancias participantes">
          <div className="combo-options-heading">
            <h2>Elige tus fragancias</h2>
            <span>{eligible.length} {eligible.length === 1 ? 'modelo disponible' : 'modelos disponibles'}</span>
          </div>
          <div className="combo-selection-mobile">
            <SelectionProgress total={total} needed={needed} selectionText={selectionText} />
            <SelectionList chosen={chosen} remaining={remaining} adjust={adjust} />
          </div>
          {eligible.length >= 6 && <label className="combo-search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><path d="m16.5 16.5 4 4"/></svg>
            <input aria-label="Buscar fragancia participante" placeholder="Buscar una fragancia…" value={query} onChange={e => setQuery(e.target.value)} />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Borrar búsqueda">×</button>}
          </label>}
          {!eligible.length ? <p className="combo-no-results">No hay modelos participantes disponibles en el catálogo.</p> : !visible.length ? <p className="combo-no-results">No encontramos coincidencias. Prueba otra búsqueda.</p> : <div className="combo-products">
            {visible.map(p => {
              const quantity = quantities[p.id] || 0
              const disabled = !quantity && total >= needed
              const img = resolveProductImage(p, 480)
              return <article key={p.id} className={'combo-product' + (quantity ? ' combo-product--selected' : '')}>
                <button type="button" className="combo-product-hit" aria-pressed={Boolean(quantity)} aria-label={'Seleccionar ' + p.name} disabled={disabled} onClick={() => adjust(p.id, quantity ? -1 : 1)}>
                <span className="combo-product-photo">
                  {img ? <img src={img} srcSet={productImageSrcSet(p)} sizes="(max-width: 767px) 44vw, 23vw" alt={p.name} loading="lazy" decoding="async" /> : <span className="combo-photo-empty">Sin foto</span>}
                  <span className={'combo-product-check'+(quantity?' is-selected':'')} aria-hidden="true">{quantity?'✓':'+'}</span>
                </span>
                <span className="combo-product-info">
                  <span className="combo-product-meta">{p.house} · {p.ml} ml</span>
                  <span className="combo-product-name">{p.name}</span>
                  <span className="combo-choose" aria-hidden="true">{quantity?'Quitar selección':'Elegir'} <span>{quantity?'−':'→'}</span></span>
                </span>
                </button>
              </article>
            })}
          </div>}
          <p className="combo-note">Sujeto a disponibilidad. <a href={whatsappLink(comboConsultation(promo,chosen),'combo_'+promo.id)} target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a></p>
        </section>
        <aside className="combo-summary">
          <div className="combo-summary-heading"><h2>Tu combo</h2><span>{needed} perfumes</span></div>
          <SelectionProgress total={total} needed={needed} selectionText={selectionText} />
          <SelectionList chosen={chosen} remaining={remaining} adjust={adjust} />
          <div className="combo-summary-price"><span>Precio promocional</span><strong>{priceText(promo.price)}</strong></div>
          <button type="button" className="combo-add" disabled={!canAdd} onClick={addCombo}>{ctaText}{canAdd&&<span aria-hidden="true">→</span>}</button>
          {added && <button type="button" className="combo-view-cart" onClick={() => setDrawerOpen(true)}>Ver carrito</button>}
          <small>Pago en divisas · Sujeto a disponibilidad</small>
        </aside>
      </div>
      {!drawerOpen && <div className="combo-mobile-summary">
        <div className="combo-mobile-summary-copy"><span aria-live="polite">{selectionText}</span><strong>{priceText(promo.price)}</strong><small>En divisas</small></div>
        {added ? <button type="button" className="combo-add" onClick={() => setDrawerOpen(true)}>Ver carrito</button> : <button type="button" className="combo-add" disabled={!canAdd} onClick={addCombo}>{ctaText}{canAdd&&<span aria-hidden="true">→</span>}</button>}
      </div>}
    </div>
  </main>
}

export default function ArmarCombo() {
  const { promoId } = useParams()
  return <ComboBuilder key={promoId} promoId={promoId} />
}
