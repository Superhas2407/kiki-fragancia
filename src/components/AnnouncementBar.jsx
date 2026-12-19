import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { usePromotions } from '../context/PromotionsContext'

const BAR_H = 40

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
            {promotions.length > 0
              ? <Link to="/promociones">Ver promociones <span aria-hidden="true">→</span></Link>
              : <span>Envíos a Venezuela · Originales verificadas</span>}
          </div>
          <div className="ann-marquee-track">
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} className="ann-marquee-content" aria-hidden={i > 0}>
                {promotions.length > 0 && <><Link to="/promociones" className="ann-label">Promociones en Kiki · Ver promos</Link><span className="ann-dot">✦</span></>}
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
