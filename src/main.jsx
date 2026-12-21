import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './index.css'
import App from './App.jsx'
import { useCookieConsent } from './lib/cookie-consent'

function OptionalTelemetry() {
  const consent = useCookieConsent()
  return consent === 'accepted' ? <><Analytics /><SpeedInsights /></> : null
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <OptionalTelemetry />
  </StrictMode>,
)
