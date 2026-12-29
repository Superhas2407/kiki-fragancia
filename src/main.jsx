import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './index.css'
import './image-errors.css'
import App from './App.jsx'
import { useCookieConsent } from './lib/cookie-consent'

function OptionalTelemetry() {
  const consent = useCookieConsent()
  return consent === 'accepted' ? <><Analytics /><SpeedInsights /></> : null
}

// Suppress the browser's broken-image indicator without changing working images.
const root = document.getElementById('root')
root.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement) event.target.setAttribute('data-kf-image-failed', '')
}, true)
root.addEventListener('load', event => {
  if (event.target instanceof HTMLImageElement) event.target.removeAttribute('data-kf-image-failed')
}, true)

createRoot(root).render(
  <StrictMode>
    <App />
    <OptionalTelemetry />
  </StrictMode>,
)
