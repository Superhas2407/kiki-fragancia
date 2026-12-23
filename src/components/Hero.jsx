import {Link} from 'react-router-dom'
import './HeroEditorial.css'

const DESKTOP='/hero/kiki-editorial-desktop.webp'
const MOBILE='/hero/kiki-editorial-mobile.webp'

export default function Hero(){
 return <section className="kf-editorial-hero" id="kf-landing-hero" aria-labelledby="kf-hero-title">
  <div className="kf-editorial-hero-stage">
   <picture className="kf-editorial-hero-media">
    <source media="(max-width: 767px)" srcSet={MOBILE} type="image/webp" width="1122" height="1402"/>
    <img src={DESKTOP} width="1536" height="864" alt="Good Girl de Carolina Herrera, Khamrah de Lattafa y Sauvage de Dior sobre piedra oscura" loading="eager" fetchPriority="high" decoding="async"/>
   </picture>
   <div className="kf-editorial-hero-content">
    <h1 id="kf-hero-title">Encuentra<br className="kf-hero-desktop-break"/> tu esencia.</h1>
    <p>Descubre tu próxima fragancia.</p>
    <div className="kf-editorial-hero-actions">
     <Link to="/tienda" className="kf-editorial-hero-cta kf-editorial-hero-primary">Explorar tienda <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg></Link>
     <Link to="/promociones" className="kf-editorial-hero-cta kf-editorial-hero-secondary">Ver promociones</Link>
    </div>
   </div>
  </div>
 </section>
}
