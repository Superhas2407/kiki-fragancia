import {useLayoutEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {useIndexProducts} from '../context/SanityProductsContext'
import {toSlug} from '../lib/slugs'
import {norm} from '../lib/search'
import './HeroEditorial.css'

const DESKTOP='/hero/kiki-editorial-desktop.webp'
const MOBILE='/hero/kiki-editorial-mobile.webp'

const FEATURED=[
 {key:'good-girl',name:'Good Girl',house:'Carolina Herrera',search:'Carolina Herrera Good Girl',type:'Eau de Parfum'},
 {key:'khamrah',name:'Khamrah',house:'Lattafa',search:'Lattafa Khamrah',type:'Eau de Parfum'},
 {key:'sauvage',name:'Sauvage',house:'Dior',search:'Dior Sauvage',type:'Eau de Parfum'},
]
function featuredLink(products,item){
 const house=norm(item.house).trim()
 const candidates=products.filter(p=>{
  const name=norm(p.name).trim().replace(new RegExp('^'+house+' '),'')
  return norm(p.house).trim()===house && name===norm(item.name) && norm(p.tipo).trim()===norm(item.type)
 })
 const product=candidates.find(p=>!p.agotado)||candidates[0]
 return product?'/tienda/'+toSlug(product.house,product.name,product.ml):'/tienda?q='+encodeURIComponent(item.search)
}
function FeaturedHotspots({products}){
 return <div className="kf-editorial-hotspots" role="group" aria-label="Fragancias de la campaña">
  {FEATURED.map(item=><Link key={item.key} to={featuredLink(products,item)} className={'kf-editorial-hotspot kf-editorial-hotspot--'+item.key} aria-label={'Descubrir '+item.house+' '+item.name}>
   <span className="kf-editorial-hotspot-dot" aria-hidden="true">+</span><span className="kf-editorial-hotspot-label" aria-hidden="true">{item.name}</span>
  </Link>)}
 </div>
}
function ActionArrow(){
 return <span className="kf-editorial-hero-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></span>
}

export default function Hero(){
 const heroRef=useRef(null)
 const products=useIndexProducts()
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
   <FeaturedHotspots products={products}/>
   </div>
   <div className="kf-editorial-hero-content">
    <h1 id="kf-hero-title"><span className="kf-editorial-hero-phrase">Oler bien deja <span className="kf-editorial-hero-accent">gratos recuerdos</span></span>{' '}<span className="kf-editorial-hero-tail">y con <strong>Kiki Fragancia</strong> no te olvidarán.</span></h1>
    <div className="kf-editorial-hero-actions">
     <Link to="/tienda" className="kf-editorial-hero-cta kf-editorial-hero-primary">Explorar perfumes <ActionArrow/></Link>
     <Link to="/promociones" className="kf-editorial-hero-cta kf-editorial-hero-secondary">Ver promociones <ActionArrow/></Link>
    </div>
   </div>
  </div>
 </section>
}
