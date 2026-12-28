import {useLayoutEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import './HeroEditorial.css'

const DESKTOP='/hero/kiki-editorial-desktop.webp'
const MOBILE='/hero/kiki-editorial-mobile.webp'

export default function Hero(){
 const heroRef=useRef(null)
 useLayoutEffect(()=>{
  const header=document.querySelector('.kiki-header')
  const hero=heroRef.current
  if(!header||!hero)return
  const measure=()=>hero.style.setProperty('--kf-hero-header-height',header.getBoundingClientRect().height+'px')
  measure()
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null
  observer?.observe(header)
  window.addEventListener('resize',measure)
  return ()=>{observer?.disconnect();window.removeEventListener('resize',measure)}
 },[])
 return <section ref={heroRef} className="kf-editorial-hero" id="kf-landing-hero" aria-labelledby="kf-hero-title">
  <div className="kf-editorial-hero-stage">
   <div className="kf-editorial-hero-media">
   <picture>
    <source media="(max-width: 767px)" srcSet={MOBILE} type="image/webp" width="1122" height="1402"/>
    <img src={DESKTOP} width="1536" height="864" alt="Good Girl de Carolina Herrera, Khamrah de Lattafa y Sauvage de Dior sobre piedra oscura" loading="eager" fetchPriority="high" decoding="async"/>
   </picture>
   </div>
   <div className="kf-editorial-hero-content">
    <h1 id="kf-hero-title"><span className="kf-editorial-hero-phrase">Oler bien deja <span className="kf-editorial-hero-accent">gratos recuerdos</span></span>{' '}<span className="kf-editorial-hero-tail">y con <strong>Kiki Fragancia</strong> no te olvidarán.</span></h1>
    <div className="kf-editorial-hero-actions">
     <Link to="/tienda" className="kf-editorial-hero-cta kf-editorial-hero-primary">Explorar perfumes</Link>
     <Link to="/promociones" className="kf-editorial-hero-cta kf-editorial-hero-secondary">Ver promociones</Link>
    </div>
   </div>
  </div>
 </section>
}
