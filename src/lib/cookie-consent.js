import { useEffect, useState } from 'react'

// New version: previous notice did not distinguish optional tracking.
export const COOKIE_KEY = 'kiki-cookie-consent-v2'
const CHANGE_EVENT = 'kiki-cookie-preferences'
export function readCookieConsent() {
  try {
    const value = localStorage.getItem(COOKIE_KEY)
    return value === 'accepted' || value === 'rejected' ? value : null
  } catch { return null }
}
export function setCookieConsent(value) {
  if (value !== 'accepted' && value !== 'rejected') return
  const previous = readCookieConsent()
  try { localStorage.setItem(COOKIE_KEY, value) } catch { return }
  // A reload removes optional scripts already injected by earlier consent.
  if (previous === 'accepted' && value === 'rejected') {
    window.location.reload()
    return
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}
export function useCookieConsent() {
  const [consent, setConsent] = useState(readCookieConsent)
  useEffect(() => {
    const refresh = () => setConsent(readCookieConsent())
    const sync = event => {
      if (event.key !== COOKIE_KEY && event.key !== null) return
      if (event.oldValue === 'accepted' && event.newValue !== 'accepted') window.location.reload()
      else refresh()
    }
    window.addEventListener(CHANGE_EVENT, refresh)
    window.addEventListener('storage', sync)
    refresh()
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return consent
}
