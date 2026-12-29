import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { usePromotions } from '../context/PromotionsContext'
import './AnnouncementStatic.css'

const BAR_H = 40

function MobileAnnouncements({ showPromos = false }) {
  return <span className="ann-mobile-track">
    <span className="ann-mobile-group">
      {showPromos && <><span className="ann-mobile-promo">Ver promociones</span><span className="ann-mobile-dot" aria-hidden="true">✦</span></>}
      <span>Envíos a Venezuela</span><span className="ann-mobile-dot" aria-hidden="true">✦</span>
      <span>Originales verificadas</span>
    </span>
  </span>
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
            {promotions.length > 0 ? <Link to="/promociones" className="ann-mobile-viewport" aria-label="Ver promociones. Envíos a Venezuela. Originales verificadas.">
              <MobileAnnouncements showPromos />
            </Link> : <div className="ann-mobile-viewport"><MobileAnnouncements /></div>}
          </div>
          <div className="ann-marquee-track">
            <div className="ann-marquee-content">
              {promotions.length > 0 && <><Link to="/promociones" className="ann-label">Ver promociones en Kiki</Link><span className="ann-dot" aria-hidden="true">✦</span></>}
              <span className="ann-label">Envíos en Venezuela</span>
              <span className="ann-dot" aria-hidden="true">✦</span>
              <span className="ann-label">Originales Verificadas</span>
            </div>
          </div>
          <button className="announcement-bar-close" onClick={closeBar} aria-label="Cerrar">×</button>
        </div>
      )}

    </>
  )
}
