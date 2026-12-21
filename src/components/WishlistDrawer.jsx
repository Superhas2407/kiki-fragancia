import { useEffect, useState } from 'react'
import { toSlug } from '../lib/slugs'
import { Link } from 'react-router-dom'
import { useWishlist } from '../context/WishlistContext'
import { useCartContext } from '../context/CartContext'
import { getRetailPrice } from '../lib/retail-prices'
import { usePromotions } from '../context/PromotionsContext'
import { promotionForProduct } from '../data/store-promotions'
import { useTasaCambio } from '../hooks/useTasaCambio'
import { useIndexProducts, resolveProductImage } from '../context/SanityProductsContext'
import { useAuth } from '../context/AuthContext'

const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const HeartIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
  </svg>
)

export default function WishlistDrawer() {
  const allProducts = useIndexProducts()
  const { ids, toggle, clear, busy, status, error, retry, drawerOpen, setDrawerOpen, setAuthModalOpen } = useWishlist()
  const { addItem } = useCartContext()
  const promotions = usePromotions()
  const tasa = useTasaCambio()
  const { session } = useAuth()

  const products = allProducts.filter(p => ids.includes(p.id))
  const available = products.filter(p => !p.agotado && p.precioUSD > 0)
  const [addedIds, setAddedIds] = useState([])
  const [confirmClear, setConfirmClear] = useState(false)
  useEffect(() => {
    if (!drawerOpen) { setConfirmClear(false); setAddedIds([]); return }
    const onKey = e => { if (e.key === 'Escape') setDrawerOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen, setDrawerOpen])
  function addOne(p) {
    if (p.agotado || !(p.precioUSD > 0)) return
    addItem(p)
    setAddedIds(prev => [...new Set([...prev,p.id])])
  }

  function handleAddAll() {
    available.filter(p => !addedIds.includes(p.id)).forEach(p => addItem(p))
    setDrawerOpen(false)
  }

  function handleClear() {
    clear()
    setConfirmClear(false)
  }

  function formatPrice(product) {
    if (!product.precioUSD) return null
    const retail = getRetailPrice(product, promotionForProduct(product, promotions), tasa)
    return <><span>REF {retail.usd}</span><span className="kf-secondary-price">{retail.bs}</span></>
  }

  return (
    <>
      <div className={`wl-overlay${drawerOpen ? ' open' : ''}`} onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      {drawerOpen && <section className="wl-drawer wl-drawer--retail open" role="dialog" aria-label="Lista de deseos" aria-modal="true">
        <header className="wl-header">
          <div><h2 className="wl-title">Tus favoritos</h2><p className="wl-count">{products.length} {products.length === 1 ? 'fragancia guardada' : 'fragancias guardadas'}</p></div>
          <button className="wl-close-btn" onClick={() => setDrawerOpen(false)} aria-label="Cerrar lista de deseos"><CloseIcon /></button>
        </header>
        {!session && products.length > 0 && <div className="wl-sync">
          <div><strong>Guarda tus favoritos</strong><p>Inicia sesión y podrás importar los favoritos de invitado desde Mi cuenta.</p></div>
          <button onClick={() => { setDrawerOpen(false); setAuthModalOpen(true) }}>Iniciar sesión</button>
        </div>}
        <div className="wl-body">
          {error&&<div role="alert" className="wl-sync">{error} {status==='error'&&<button type="button" onClick={retry}>Reintentar</button>}</div>}
          {status==='loading'&&<p role="status">Cargando favoritos…</p>}
          {session&&<Link to="/mi-cuenta#favoritos" className="wl-empty-link" onClick={()=>setDrawerOpen(false)}>Administrar favoritos en Mi cuenta</Link>}
          {!products.length && status==='ready' ? <div className="wl-empty">
            <div className="wl-empty-icon"><HeartIcon /></div>
            <h3>Tu próxima fragancia te espera</h3>
            <p>Guarda las que te encantan tocando el corazón de cada perfume.</p>
            <Link to="/tienda" className="wl-empty-link" onClick={() => setDrawerOpen(false)}>Explorar fragancias →</Link>
          </div> : products.map(product => {
            const price = formatPrice(product)
            const img = resolveProductImage(product, 320)
            const url = '/tienda/' + toSlug(product.house, product.name, product.ml)
            const promo = promotionForProduct(product, promotions)
            const disabled = product.agotado || !(product.precioUSD > 0)
            return <article key={product.id} className="wl-item">
              <Link to={url} className="wl-photo" onClick={() => setDrawerOpen(false)} aria-label={'Ver ' + product.name}>
                {img ? <img src={img} alt="" className="wl-item-img" loading="lazy" onError={e => { e.currentTarget.hidden = true }} /> : <span>{product.house}</span>}
              </Link>
              <div className="wl-item-info">
                <span className="wl-item-house">{product.house}{product.ml ? ' · ' + product.ml + ' ml' : ''}</span>
                <Link to={url} className="wl-item-name" onClick={() => setDrawerOpen(false)}>{product.name}</Link>
                {product.agotado ? <span className="wl-stock">Agotado</span> : promo?.count >= 2 ? <span className="wl-item-promo">Participa en combo</span> : promo?.count === 1 ? <span className="wl-item-promo">Promo en divisas</span> : null}
                {price && <div className="wl-item-price">{price}</div>}
                <button className="wl-item-cart-btn" disabled={disabled || addedIds.includes(product.id)} onClick={() => addOne(product)}>{product.agotado ? 'Agotado' : disabled ? 'Precio a consultar' : addedIds.includes(product.id) ? '✓ Agregado' : '+ Agregar al carrito'}</button>
              </div>
              <button className="wl-item-remove" disabled={busy} onClick={() => toggle(product.id)} aria-label={'Quitar ' + product.name + ' de la lista'} title="Quitar de favoritos">×</button>
            </article>
          })}
        </div>
        {!!products.length && <div className="wl-footer">
          <button className="wl-footer-primary" onClick={handleAddAll} disabled={!available.some(p => !addedIds.includes(p.id))}>Agregar disponibles al carrito</button>
          {confirmClear ? <div className="wl-clear-confirm"><span>¿Quitar todos los favoritos?</span><button disabled={busy} onClick={handleClear}>Sí, quitar</button><button onClick={() => setConfirmClear(false)}>Cancelar</button></div> : <button className="wl-footer-secondary" onClick={() => setConfirmClear(true)}>Vaciar lista</button>}
        </div>}
      </section>}
    </>
  )
}
