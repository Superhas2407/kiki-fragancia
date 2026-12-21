import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState(null)
  const [loading,  setLoading]  = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) {
      setError('Credenciales incorrectas')
      setLoading(false)
    } else {
      navigate('/kiki-desk')
    }
  }

  return (
    <div className="kd-login">
      <section className="kd-login-intro">
        <img src="/logo vector letras.svg" alt="Kiki Fragancia" />
        <h1>Kiki Desk</h1>
        <p>Gestiona tu catálogo, promociones y precios desde un solo lugar.</p>
        <Link to="/">← Volver a la tienda</Link>
      </section>
      <form className="kd-login-form kf-auth-form" onSubmit={handleSubmit}>
        <h2>Acceso al equipo</h2>
        <p>Inicia sesión con tus credenciales administrativas.</p>
        <label>Correo electrónico<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="Correo del equipo" /></label>
        <label>Contraseña<div className="kf-auth-password"><input type={showPassword ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" placeholder="Tu contraseña" /><button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? 'Ocultar' : 'Ver'}</button></div></label>
        {error && <p className="kf-auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={loading} className="kf-auth-primary">{loading ? 'Entrando…' : 'Entrar a Kiki Desk'}</button>
      </form>
    </div>
  )
}
