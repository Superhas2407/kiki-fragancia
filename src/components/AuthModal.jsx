import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
)

export default function AuthModal({ open, onClose, initialTab = 'login' }) {
  const { session } = useAuth()
  const [tab, setTab]           = useState(initialTab)
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [name, setName]         = useState('')
  const [error, setError]       = useState(null)
  const [info, setInfo]         = useState(null)
  const [loading, setLoading]   = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const dialogRef = useRef(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    dialogRef.current?.focus()
    const handleKey = e => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab') return
      const nodes = [...(dialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href]') || [])]
      if (!nodes.length) return
      if (e.shiftKey && (document.activeElement === nodes[0] || document.activeElement === dialogRef.current)) { e.preventDefault(); nodes.at(-1).focus() }
      else if (!e.shiftKey && document.activeElement === nodes.at(-1)) { e.preventDefault(); nodes[0].focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); prev?.focus?.() }
  }, [open])

  // Cerrar automáticamente al iniciar sesión
  useEffect(() => { if (session && open) onClose() }, [session, open])

  function reset() { setEmail(''); setPassword(''); setName(''); setError(null); setInfo(null) }

  function switchTab(t) { setTab(t); reset(); setShowPassword(false) }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true); setError(null); setInfo(null)

    if (tab === 'login') {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password })
      if (err) setError('Email o contraseña incorrectos')
    } else {
      const { error: err } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: name } }
      })
      if (err) setError(err.message)
      else setInfo('¡Cuenta creada! Revisa tu email para confirmar.')
    }
    setLoading(false)
  }

  async function handleGoogle() {
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    })
    if (err) setError('No se pudo continuar con Google. Inténtalo de nuevo.')
  }

  if (!open) return null

  return (
    <div className="kf-auth-backdrop" onClick={onClose}>
      <section className="kf-auth-panel" ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="kf-auth-title" onClick={e => e.stopPropagation()}>
        <button className="kf-auth-close" aria-label="Cerrar" onClick={onClose} type="button">×</button>
        <div className="kf-auth-intro">
          <img src="/logo vector letras.svg" alt="Kiki Fragancia" />
          <h2 id="kf-auth-title">{tab === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h2>
          <p>Guarda tus fragancias favoritas y accede a ellas donde quieras.</p>
        </div>
        <div className="kf-auth-tabs">
          <button type="button" aria-pressed={tab === 'login'} disabled={loading} onClick={() => switchTab('login')}>Iniciar sesión</button>
          <button type="button" aria-pressed={tab === 'register'} disabled={loading} onClick={() => switchTab('register')}>Crear cuenta</button>
        </div>
        <form onSubmit={handleSubmit} className="kf-auth-form">
          {tab === 'register' && <label>Nombre<input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Tu nombre" autoComplete="name" /></label>}
          <label>Correo electrónico<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="nombre@correo.com" autoComplete="email" /></label>
          <label>Contraseña<div className="kf-auth-password"><input type={showPassword ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} placeholder={tab === 'register' ? 'Mínimo 6 caracteres' : 'Tu contraseña'} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} /><button type="button" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(v => !v)}>{showPassword ? 'Ocultar' : 'Ver'}</button></div></label>
          {error && <p className="kf-auth-error" role="alert">{error}</p>}
          {info && <p className="kf-auth-info" role="status">{info}</p>}
          <button type="submit" disabled={loading} className="kf-auth-primary">{loading ? 'Un momento…' : tab === 'login' ? 'Iniciar sesión' : 'Crear mi cuenta'}</button>
        </form>
        <div className="kf-auth-divider"><span/>o<span/></div>
        <button type="button" disabled={loading} onClick={handleGoogle} className="kf-auth-google"><GoogleIcon /> Continuar con Google</button>
      </section>
    </div>
  )
}
