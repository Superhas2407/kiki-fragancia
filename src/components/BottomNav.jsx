import { Link, useLocation } from 'react-router-dom'
import { useCartContext } from '../context/CartContext'

const HomeIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
)

const StoreIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 01-8 0" />
  </svg>
)

const SearchIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

const CartIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 3h3l2.5 12h12l2-8H6" />
    <circle cx="9" cy="20" r="1.25" /><circle cx="18" cy="20" r="1.25" />
  </svg>
)

const PromoIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 13.5 11 22 2 13V3h10l8 8a1.8 1.8 0 0 1 0 2.5Z" />
    <circle cx="7" cy="8" r="1.35" />
  </svg>
)

export default function BottomNav() {
  const location = useLocation()
  const { items, setDrawerOpen } = useCartContext()
  const cartCount = items.reduce((s, i) => s + i.quantity, 0)

  const isHome = location.pathname === '/'
  const isStore = location.pathname === '/tienda' || location.pathname.startsWith('/tienda/')

  const isPromos = location.pathname === '/promociones' || location.pathname.startsWith('/promociones/')

  function openSearch() {
    window.dispatchEvent(new CustomEvent('kiki:open-search'))
  }

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <Link to="/" className={`bottom-nav-item${isHome ? ' active' : ''}`} aria-current={isHome ? 'page' : undefined}>
        <HomeIcon />
        <span>Inicio</span>
      </Link>

      <Link to="/tienda" className={`bottom-nav-item${isStore ? ' active' : ''}`} aria-current={isStore ? 'page' : undefined}>
        <StoreIcon />
        <span>Tienda</span>
      </Link>

      <Link to="/promociones" className={`bottom-nav-item bottom-nav-promos${isPromos ? ' active' : ''}`} aria-current={isPromos ? 'page' : undefined}>
        <PromoIcon />
        <span>Promos</span>
      </Link>

      <button className="bottom-nav-item" onClick={openSearch}>
        <SearchIcon />
        <span>Buscar</span>
      </button>

      <button className="bottom-nav-item" onClick={() => setDrawerOpen(true)} style={{ position: 'relative' }} aria-label={`Carrito (${cartCount} productos)`}>
        <span style={{ position: 'relative', display: 'flex' }}>
          <CartIcon />
          {cartCount > 0 && (
            <span className="bottom-nav-badge">{cartCount > 9 ? '9+' : cartCount}</span>
          )}
        </span>
        <span>Carrito</span>
      </button>

    </nav>
  )
}
