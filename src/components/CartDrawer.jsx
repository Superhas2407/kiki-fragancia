import { useEffect, useRef } from 'react'
import { useCartContext } from '../context/CartContext'
import { Link } from 'react-router-dom'
import { useTasaCambio } from '../hooks/useTasaCambio'
import { formatBs } from '../lib/retail-prices'
import { toSlug } from '../lib/slugs'
import { resolveProductImage, useIndexProducts } from '../context/SanityProductsContext'
import {useContactStock} from '../hooks/useContactStock'
import {contactProduct,stockText,cartQuote,cartConsultation,whatsappLink} from '../lib/whatsapp-messages'
import { usePromotions } from '../context/PromotionsContext'


const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const TrashIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14H6L5 6" />
    <path d="M10 11v6M14 11v6" />
    <path d="M9 6V4h6v2" />
  </svg>
)

const WAIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.124.558 4.17 1.535 5.943L.057 23.571a.5.5 0 00.614.634l5.84-1.53A11.945 11.945 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.882a9.877 9.877 0 01-5.031-1.371l-.36-.214-3.733.979.995-3.63-.235-.374A9.861 9.861 0 012.118 12C2.118 6.533 6.533 2.118 12 2.118c5.467 0 9.882 4.415 9.882 9.882 0 5.467-4.415 9.882-9.882 9.882z"/>
  </svg>
)

export default function CartDrawer() {
  const { items, removeItem, updateQuantity, totalItems, drawerOpen, setDrawerOpen } = useCartContext()
  const tasa = useTasaCambio()
  const promotions = usePromotions()
  const catalog = useIndexProducts()
  const liveItems = items.map(item => {
    const product = catalog.find(p => Number(p.id) === Number(item.id))
    return product ? { ...item, ...product, quantity: item.quantity } : { ...item }
  })
  const contactRows = useContactStock(liveItems.map(p=>p.id),drawerOpen)
  const contactItems = liveItems.map(p=>contactProduct(p,contactRows))
  const pricing = cartQuote(contactItems,promotions)
  const unavailable = pricing.excluded>0
  const nameById = new Map(contactItems.map(p => [String(p.id), p.name]))
  const hasComboItems = contactItems.some(p => promotions.some(offer => offer.count > 1 && offer.productIds.includes(Number(p.id))))
  const closeRef = useRef(null)
  const dialogRef = useRef(null)
  useEffect(() => {
    if (!drawerOpen) return
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    function onKey(e) {
      if (e.key === 'Escape') setDrawerOpen(false)
      if (e.key !== 'Tab') return
      const targets = [...(dialogRef.current?.querySelectorAll('button:not(:disabled), a[href]') || [])]
      if (!targets.length) return
      const first = targets[0], last = targets[targets.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [drawerOpen, setDrawerOpen])

  function handleWhatsApp() {
    if (window.fbq) window.fbq('track', 'Contact')
    const message = cartConsultation(contactItems,tasa,promotions,p=>'https://kikifragancia.com/tienda/'+toSlug(p.house,p.name,p.ml))
    const url = whatsappLink(message,'carrito')
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  if (!drawerOpen) return null
  const close = () => setDrawerOpen(false)
  return <>
    <div className="kf-cart-overlay" onClick={close} aria-hidden="true" />
    <aside className="kf-cart" role="dialog" aria-modal="true" aria-labelledby="kf-cart-title" ref={dialogRef}>
      <header className="kf-cart-header">
        <div><h2 id="kf-cart-title">Mi carrito</h2><p>{totalItems} {totalItems === 1 ? 'fragancia' : 'fragancias'}</p></div>
        <button ref={closeRef} className="kf-cart-icon" onClick={close} aria-label="Cerrar carrito"><CloseIcon /></button>
      </header>
      <div className="kf-cart-body">
        {!items.length ? <div className="kf-cart-empty">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16l-1 14H5L4 7zM8 8V6a4 4 0 018 0v2"/></svg>
          <h3>Tu carrito está vacío</h3><p>Encuentra tu próxima fragancia en la tienda.</p>
          <Link to="/tienda" className="kf-cart-primary" onClick={close}>Explorar fragancias →</Link>
          <Link to="/promociones" className="kf-cart-textlink" onClick={close}>Ver promociones</Link>
        </div> : <>
          {unavailable && <p className="kf-cart-warning">Hay fragancias agotadas o pendientes de verificar. No se incluyen en los importes estimados.</p>}
          <ul className="kf-cart-list">
            {contactItems.map(item => {
              const unit = item.contactPrice || 0
              const imgSrc = resolveProductImage(item, 320)
              const slug = toSlug(item.house, item.name, item.ml)
              return <li className="kf-cart-line" key={item.id}>
                <Link to={`/tienda/${slug}`} className="kf-cart-photo" onClick={close}>
                  {imgSrc ? <img src={imgSrc} alt={item.name} onError={e => { e.currentTarget.hidden = true }} /> : <small>{item.house}</small>}
                </Link>
                <div className="kf-cart-item">
                  <div className="kf-cart-item-top">
                    <div><small>{item.house}{item.ml ? ' · ' + item.ml + ' ml' : ''}</small><Link to={`/tienda/${slug}`} onClick={close}>{item.name}</Link></div>
                    <button className="kf-cart-icon kf-cart-trash" onClick={() => removeItem(item.id)} aria-label={'Eliminar ' + item.name}><TrashIcon /></button>
                  </div>
                  {item.contactState!=='available' && <span className="kf-cart-status">{stockText(item)}</span>}
                  <div className="kf-cart-item-bottom">
                    <div className="kf-cart-quantity">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)} aria-label={'Restar ' + item.name}>−</button>
                      <span aria-live="polite">{item.quantity}</span>
                      <button disabled={['sold','soldCatalog'].includes(item.contactState)} onClick={() => updateQuantity(item.id, item.quantity + 1)} aria-label={'Sumar ' + item.name}>+</button>
                    </div>
                    <div className="kf-cart-lineprice">{item.contactState==='available'&&unit>0?<><strong>REF {unit * item.quantity}</strong><small>{formatBs(unit * item.quantity, tasa)}</small></>:<small>Precio a confirmar</small>}</div>
                  </div>
                </div>
              </li>
            })}
          </ul>
          <button className="kf-cart-textlink" onClick={close}>← Seguir comprando</button>
        </>}
      </div>
      {!!items.length && <footer className="kf-cart-footer">
        {pricing.applied.length > 0 && <div className="kf-cart-saving">
          <div><strong>Promociones aplicadas</strong><span>Ahorras ${pricing.savings}</span></div>
          <ul>{pricing.applied.map((p,i) => <li key={p.id + '-' + i}>{p.label} · {p.count} por ${p.price}{p.count > 1 && <small style={{display:'block'}}>{p.products.map(id=>nameById.get(String(id))).filter(Boolean).join(' + ')}</small>}</li>)}</ul>
        </div>}
        {hasComboItems && <p className="kf-cart-footnote">Cada combo requiere modelos distintos. Las unidades que no completen otro combo conservan su precio individual.</p>}
        {pricing.savings > 0 && <div className="kf-cart-subtotal"><span>Subtotal individual</span><span>REF {pricing.subtotal}</span></div>}
        {pricing.eligible.length>0&&<div className="kf-cart-totals">
          <div className="kf-cart-total"><span>{unavailable?'Subtotal disponible en divisas':'Total en divisas'}</span><strong>REF {pricing.total}</strong></div>
          <div className="kf-cart-total kf-cart-total-bs"><span>{unavailable?'Subtotal disponible en bolívares':'Total en bolívares'}</span><strong>{formatBs(pricing.subtotal, tasa)}</strong></div>
        </div>}
        <button className="kf-cart-primary" onClick={handleWhatsApp}><WAIcon /> Consultar pedido por WhatsApp</button>
        <p className="kf-cart-footnote">Precios estimados. Las promociones en divisas no aplican al total en Bs. Confirmamos disponibilidad por WhatsApp.</p>
      </footer>}
    </aside>
  </>
}
