import { Component, lazy, Suspense, useEffect } from 'react'
import './retail-polish.css'
import './experience-system.css'
import { useCookieConsent } from './lib/cookie-consent'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { CartProvider } from './context/CartContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import { SanityProductsProvider } from './context/SanityProductsContext'
import { PromotionsProvider } from './context/PromotionsContext'
import { ThemeProvider } from './context/ThemeContext'
import { CurrencyProvider } from './context/CurrencyContext'
import { WishlistProvider } from './context/WishlistContext'
import Landing from './pages/Landing'
import { PromotionsPage } from './components/BlackFridaySection'
import CartDrawer from './components/CartDrawer'
import CursorTrail from './components/CursorTrail'
import Header from './components/Header'
import BottomNav from './components/BottomNav'
import GlobalSidebar from './components/GlobalSidebar'
import WhatsAppFab from './components/WhatsAppFab'
import AnnouncementBar from './components/AnnouncementBar'
import ConsentBanner from './components/ConsentBanner'
import {InstallProvider} from './components/InstallBanner'
import {RecentViewsProvider} from './context/RecentViewsContext'
import OfertaDelDia from './components/OfertaDelDia'
const WishlistDrawer  = lazy(() => import('./components/WishlistDrawer'))
const Tienda          = lazy(() => import('./pages/Tienda'))
const MyAccount      = lazy(() => import('./pages/MyAccount'))
const ComparePage    = lazy(() => import('./pages/ComparePage'))
const FragranceGuide = lazy(() => import('./pages/FragranceGuide'))
const ArmarCombo      = lazy(() => import('./pages/ArmarCombo'))
const ProductDetail   = lazy(() => import('./pages/ProductDetail'))
const TerminosPage    = lazy(() => import('./pages/TerminosPage'))
const ComingSoon      = lazy(() => import('./pages/ComingSoon'))
const KikiDeskPage    = lazy(() => import('./pages/KikiDeskPage'))
const AdminLoginPage  = lazy(() => import('./pages/AdminLoginPage'))

function MetaPixel() {
  const consent = useCookieConsent()
  useEffect(() => {
    if (consent !== 'accepted' || window.fbq) return
    const f = window, b = document, e = 'script'
    const n = f.fbq = function() { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }
    if (!f._fbq) f._fbq = n
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = []
    const t = b.createElement(e); t.async = true
    t.src = 'https://connect.facebook.net/en_US/fbevents.js'
    b.head.appendChild(t)
    window.fbq('init', '1276910773324685')
    window.fbq('track', 'PageView')
  }, [consent])
  return null
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      setTimeout(() => {
        const el = document.querySelector(hash)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
        else window.scrollTo({ top: 0, behavior: 'instant' })
      }, 100)
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [pathname, hash])
  return null
}

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false } }
  static getDerivedStateFromError() { return { hasError: true } }
  componentDidCatch(err) { console.error('[KiKi] Error capturado:', err) }
  render() {
    if (this.state.hasError) return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 20 }}>
        <p style={{ fontFamily: 'var(--font-d)', fontSize: 28, fontStyle: 'italic', color: 'var(--ink-faint)' }}>
          Algo salió mal
        </p>
        <button
          onClick={() => window.location.reload()}
          style={{ fontFamily: 'var(--font-s)', fontSize: 10, letterSpacing: '.18em', textTransform: 'uppercase', padding: '14px 32px', border: '1px solid var(--gold)', background: 'transparent', color: 'var(--gold)', cursor: 'pointer' }}
        >
          Recargar página
        </button>
      </div>
    )
    return this.props.children
  }
}

function ProtectedRoute({ children }) {
  const { session, loading } = useAuth()
  if (loading) return <div style={{ minHeight: '100dvh', background: '#0A0806' }} />
  if (!session) return <Navigate to="/kiki-login" replace />
  return children
}

function AppShell() {
  const isTouch = (() => { try { return window.matchMedia('(hover: none)').matches } catch { return true } })()
  return (
    <>
      {!isTouch && <CursorTrail />}
      <MetaPixel />
      <ScrollToTop />
      <AnnouncementBar />
      <Header />
      <div className="app-shell">
        <GlobalSidebar />
        <div className="app-main">
          <Suspense fallback={<div style={{ minHeight: '60vh' }} />}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/tienda" element={<Tienda />} />
              <Route path="/mi-cuenta" element={<MyAccount />} />
              <Route path="/comparar" element={<ComparePage />} />
              <Route path="/descubre" element={<FragranceGuide />} />
              <Route path="/promociones" element={<PromotionsPage />} />
              <Route path="/promociones/:promoId" element={<ArmarCombo />} />
              <Route path="/tienda/:id" element={<ProductDetail />} />
              <Route path="/terminos-y-condiciones" element={<TerminosPage />} />
            </Routes>
          </Suspense>
        </div>
      </div>
      <CartDrawer />
      <Suspense fallback={null}><WishlistDrawer /></Suspense>
      <WhatsAppFab />
      <ConsentBanner />
      <OfertaDelDia />
      <BottomNav />
    </>
  )
}

export default function App() {
  return (
    <HelmetProvider>
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <ErrorBoundary>
              <Routes>
                <Route path="/coming-soon" element={<ComingSoon />} />
                <Route path="/kiki-login" element={<Suspense fallback={null}><AdminLoginPage /></Suspense>} />
                <Route path="/kiki-desk" element={
                  <ProtectedRoute>
                    <Suspense fallback={null}><KikiDeskPage /></Suspense>
                  </ProtectedRoute>
                } />
                <Route path="*" element={
                  <SanityProductsProvider><PromotionsProvider><WishlistProvider><CurrencyProvider><ThemeProvider>
                    <InstallProvider><RecentViewsProvider><AppShell /></RecentViewsProvider></InstallProvider>
                  </ThemeProvider></CurrencyProvider></WishlistProvider></PromotionsProvider></SanityProductsProvider>
                } />
              </Routes>
            </ErrorBoundary>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </HelmetProvider>
  )
}
