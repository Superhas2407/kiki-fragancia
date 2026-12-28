import { Link } from 'react-router-dom'

export default function BrandStory() {
  return (
    <section id="nosotros" className="bs2-section">
      <img src="/store-interior.webp" alt="Local KiKi Fragancia" className="bs2-img" loading="lazy" />
      <div className="bs2-overlay" />
      <div className="bs2-content">
        <p className="bs2-eyebrow">Nuestra historia</p>
        <h2 className="bs2-quote">
          Kiki Fragancia,<br />una perfumería<br />en Caracas
        </h2>
        <p className="bs2-text">
          KiKi Fragancia nació en Caracas con una sola obsesión: traer a Venezuela
          las fragancias originales de las grandes casas del mundo. Cada frasco es
          100% verificado, y nuestro equipo te ayuda a encontrar la que realmente
          va contigo.
        </p>
        <p className="bs2-attr">KiKi Fragancia, Caracas</p>
        <div className="bs2-ctas">
          <Link to="/tienda" className="bs2-btn">Explorar colección</Link>
        </div>
      </div>
    </section>
  )
}
