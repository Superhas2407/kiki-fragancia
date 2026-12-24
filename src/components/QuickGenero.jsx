import { Link } from 'react-router-dom'
import './QuickGenero.css'

const COLLECTIONS = [
  { key: 'men', label: 'Hombre', href: '/tienda?genero=Masculino' },
  { key: 'women', label: 'Mujer', href: '/tienda?genero=Femenino' },
  { key: 'unisex', label: 'Unisex', href: '/tienda?genero=Unisex' },
  { key: 'arabs', label: 'Árabes', href: '/tienda?tipo=arabes' },
]

export default function QuickGenero() {
  return (
    <section className="kf-collection-gallery" aria-labelledby="explore-heading">
      <div className="kf-collection-heading">
        <h2 id="explore-heading">Explora la colección</h2>
        <Link to="/tienda" className="kf-collection-all">Ver tienda <span aria-hidden="true">→</span></Link>
      </div>
      <div className="kf-collection-grid">
        {COLLECTIONS.map(({key, label, href}) => (
          <Link key={key} to={href} className="kf-collection-tile" aria-label={'Explorar fragancias · ' + label}>
            <img
              src={'/collection/' + key + '-480.webp'}
              srcSet={'/collection/' + key + '-480.webp 480w, /collection/' + key + '-960.webp 960w'}
              sizes="(max-width: 899px) 47vw, 23vw"
              width="960" height="1200"
              loading="lazy" decoding="async" alt=""
            />
            <div className="kf-collection-caption">
              <span className="kf-collection-name">{label}</span>
              <span className="kf-collection-arrow" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" focusable="false">
                  <path d="M4 12h16m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
