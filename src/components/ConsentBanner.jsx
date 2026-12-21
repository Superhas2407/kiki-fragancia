import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCookieConsent, setCookieConsent } from '../lib/cookie-consent'

export default function ConsentBanner() {
  const consent = useCookieConsent()
  const { pathname } = useLocation()
  const [dismissed, setDismissed] = useState(false)
  // The legal page contains the same controls, so no banner covers them.
  if (consent || dismissed || pathname === '/terminos-y-condiciones') return null
  function choose(value) {
    setCookieConsent(value)
    setDismissed(true)
  }
  return (
    <aside className="cookie-banner cookie-banner--retail" aria-label="Preferencias de cookies">
      <div className="cookie-banner-copy">
        <h2>Tu privacidad importa</h2>
        <p className="cookie-banner-text">Usamos almacenamiento esencial para la tienda y, si lo permites, herramientas de medición y publicidad. <Link to="/terminos-y-condiciones#cookies" className="cookie-banner-link">Más información</Link></p>
      </div>
      <div className="cookie-banner-actions">
        <button type="button" className="cookie-btn cookie-btn--reject" onClick={() => choose('rejected')}>Solo esenciales</button>
        <button type="button" className="cookie-btn cookie-btn--accept" onClick={() => choose('accepted')}>Aceptar opcionales</button>
      </div>
    </aside>
  )
}
