import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { usePromotions } from '../context/PromotionsContext'

const BAR_H = 40

function MobileTicker({ showPromos = false }) {
  return <>
    <span className="ann-mobile-track" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => <span key={i} className="ann-mobile-group">
        {showPromos && <><span className="ann-mobile-promo">Ver promociones →</span><span className="ann-mobile-dot">✦</span></>}
        <span>Envíos a Venezuela</span><span className="ann-mobile-dot">✦</span>
        <span>Originales verificadas</span><span className="ann-mobile-dot">✦</span>
      </span>)}
    </span>
    <span className="ann-mobile-static">{showPromos ? 'Ver promociones →' : 'Envíos a Venezuela · Originales verificadas'}</span>
  </>
}

export default function AnnouncementBar() {
  const promotions = usePromotions()
  const [barClosed, setBarClosed] = useState(() => {
    try { return sessionStorage.getItem('kiki-bar-closed') === '1' }
    catch { return false }
  })
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--bar-h', barClosed
      ? 'env(safe-area-inset-top, 0px)'
      : `calc(${BAR_H}px + env(safe-area-inset-top, 0px))`)
    return () => root.style.setProperty('--bar-h', 'env(safe-area-inset-top, 0px)')
  }, [barClosed])

  function closeBar() {
    try { sessionStorage.setItem('kiki-bar-closed', '1') } catch {}
    setBarClosed(true)
  }

  return (
    <>
      {/* Barra superior */}
      {!barClosed && (
        <div className="announcement-bar">
          <div className="ann-mobile-content">
            {promotions.length > 0 ? <Link to="/promociones" className="ann-mobile-viewport" aria-label="Ver promociones">
              <MobileTicker showPromos />
            </Link> : <div className="ann-mobile-viewport"><MobileTicker /></div>}
          </div>
          <div className="ann-marquee-track">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} className="ann-marquee-content" aria-hidden={i > 0}>
                {promotions.length > 0 && <><Link to="/promociones" className="ann-label" tabIndex={i === 0 ? 0 : -1}>Promociones en Kiki · Ver promos</Link><span className="ann-dot">✦</span></>}
                <span className="ann-label">Envíos en Venezuela</span>
                <span className="ann-dot">✦</span>
                <span className="ann-label">Originales Verificadas</span>
                <span className="ann-dot">✦</span>
              </div>
            ))}
          </div>
          <button className="announcement-bar-close" onClick={closeBar} aria-label="Cerrar">×</button>
        </div>
      )}

    </>
  )
}
