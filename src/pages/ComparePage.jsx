import { formatLabels } from '../lib/storefront-copy'
import {useEffect,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {Helmet} from 'react-helmet-async'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {useAuth} from '../context/AuthContext'
import {usePromotions} from '../context/PromotionsContext'
import {promotionForProduct} from '../data/store-promotions'
import {useTasaCambio} from '../hooks/useTasaCambio'
import {getRetailPrice} from '../lib/retail-prices'
import {notesLookup} from '../data/notes-lookup'
import {acordesByProduct} from '../data/acordes-index'
import {productWear} from '../data/wear-index'
import {toSlug} from '../lib/slugs'
import {cleanCompareIds,toggleCompare,selectedProducts,compareUrl,compareSearch,compareTraits,preferenceMatches,collectionOverlap,comparisonView,comparePairKey,COMPARE_LIMIT} from '../lib/product-compare'
import {CompareIcon} from '../components/CompareSelector'
import Footer from '../components/Footer'
import '../components/ProductCompare.css'

const url=p=>'/tienda/'+toSlug(p.house,p.name,p.ml)
const notAvailable='Sin información'
const traits=(p,facet)=>compareTraits(p,facet,acordesByProduct,notesLookup)
const labels=values=>formatLabels(values.map(t=>t.label))
const strings=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()):typeof v==='string'?v.split(',').map(x=>x.trim()).filter(Boolean):[]
function Photo({p}){const src=resolveProductImage(p,320);return <div className="kcmp-photo">{src?<img src={src} alt={p.name} loading="lazy"/>:<CompareIcon/>}</div>}
function Chips({items}){return items.length?<div className="kcmp-chips">{items.map(t=><span key={t.value}>{t.label}</span>)}</div>:<span className="kcmp-missing">{notAvailable}</span>}
function Notes({p}){
  const groups=[['Salida',p.notasSalida],['Corazón',p.notasCorazon],['Fondo',p.notasFondo]].map(([title,v])=>[title,strings(v)]).filter(([,v])=>v.length)
  return groups.length?<div className="kcmp-notes">{groups.map(([title,v])=><div key={title}><small>{title}</small><span>{v.join(', ')}</span></div>)}</div>:<Chips items={traits(p,'nota')}/>
}
function Wear({p}){
  const wear=productWear(p),options=[['Día',wear.day],['Noche',wear.night],['Época seca',wear.dry],['Época lluviosa',wear.rain]].filter(([,v])=>typeof v==='boolean')
  return options.length?<div className="kcmp-notes">{options.map(([label,v])=><div key={label}><small>{label}</small><span>{v?'Recomendado':'Menos destacado'}</span></div>)}</div>:<span className="kcmp-missing">{notAvailable}</span>
}
function Personal({p,profile,collection,products}){
  const affinity=preferenceMatches(p,profile,acordesByProduct,notesLookup)
  const overlap=collectionOverlap(p,collection,products,acordesByProduct)
  return <div className="kcmp-personal">
    <div><small>Tu perfil olfativo</small>{!affinity.preferred?<Link to="/mi-cuenta">Crear mi perfil</Link>:!affinity.covered?<span>Sin datos comparables</span>:<><strong>{affinity.matches.length} de {affinity.covered} preferencias evaluables</strong>{affinity.matches.length>0&&<span>{labels(affinity.matches)}</span>}{affinity.covered<affinity.preferred&&<small>Algunas preferencias no tienen datos.</small>}</>}</div>
    <div><small>Tu colección</small>{overlap.owned?<strong>Ya tienes esta fragancia</strong>:overlap.closest?<><strong>En común con {overlap.closest.name}</strong><span>{labels(overlap.closest.shared)}</span></>:<span>{Array.isArray(collection)&&collection.length?'Sin acordes comunes identificados con perfumes registrados en el catálogo.':'Añade perfumes a tu colección para comparar.'}</span>}</div>
  </div>
}
const shortName=p=>p.name.toLowerCase().startsWith(p.house.toLowerCase()+' ')?p.name.slice(p.house.length+1):p.name
const accents=['#B28E55','#72907F','#8B83A4']
const pairKey=comparePairKey
function useCompact(){
  const [compact,setCompact]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:700px)').matches)
  useEffect(()=>{const q=window.matchMedia('(max-width:700px)'),update=()=>setCompact(q.matches);update();q.addEventListener('change',update);return ()=>q.removeEventListener('change',update)},[])
  return compact
}
function ProductCard({p,accent,promotions,rate,onRemove}){
  const price=getRetailPrice(p,promotionForProduct(p,promotions),rate)
  return <article className="kcmp-showcase" style={{'--accent':accent}}>
    <div className="kcmp-photo-wrap"><Link to={url(p)} aria-label={'Ver '+p.name}><Photo p={p}/></Link><button type="button" className="kcmp-remove" aria-label={'Quitar '+p.name} onClick={()=>onRemove(p.id)}>×</button></div>
    <div className="kcmp-showcase-content"><span className="kcmp-brand">{p.house}</span><h2><Link to={url(p)}>{shortName(p)}</Link></h2>
      <span className={'kcmp-stock-pill'+(p.agotado?' sold':'')}><i aria-hidden="true"/>{p.agotado?'Agotado':'Disponible'}</span>
      {price.base>0?<div className="kcmp-price"><strong>REF: {price.usd}</strong><span>{price.bs}</span>{price.special&&<small>Oferta individual en divisas</small>}</div>:<span className="kcmp-missing">Consultar precio</span>}
      <div className="kcmp-product-meta"><span>{p.tipo||'Concentración no registrada'}</span><span>{p.ml>0?p.ml+' ml':'Volumen no registrado'}</span><span>{p.genero||'Género no registrado'}</span></div>
      <Link className="kcmp-detail-cta" to={url(p)}>Ver perfume</Link>
    </div>
  </article>
}
function Section({title,subtitle,items,accentFor,render,kind=''}){
  return <section className={'kcmp-section '+kind}><header><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</header>
    <div className="kcmp-columns" style={{'--compare-columns':items.length}}>{items.map(p=><article className="kcmp-info-card" key={p.id} style={{'--accent':accentFor(p)}}><h3><i aria-hidden="true"/>{shortName(p)}</h3>{render(p)}</article>)}</div>
  </section>
}
function Difference({pair,accentFor}){
  const {a,b,known,shared,onlyA,onlyB}=pair
  return <article className="kcmp-diff"><div className="kcmp-versus"><span style={{'--accent':accentFor(a)}}><i/>{shortName(a)}</span><span className="kcmp-vs">vs.</span><span style={{'--accent':accentFor(b)}}><i/>{shortName(b)}</span></div>
    {known?<><div className="kcmp-common"><span className="kcmp-diff-label">Acordes en común</span>{shared.length?<Chips items={shared}/>:<p>No tienen acordes registrados en común.</p>}</div><div className="kcmp-diff-sides">
      <div style={{'--accent':accentFor(a)}}><strong>Solo en {shortName(a)}</strong>{onlyA.length?<Chips items={onlyA}/>:<p>Sin acordes exclusivos registrados.</p>}</div>
      <div style={{'--accent':accentFor(b)}}><strong>Solo en {shortName(b)}</strong>{onlyB.length?<Chips items={onlyB}/>:<p>Sin acordes exclusivos registrados.</p>}</div></div></>:<p>No hay suficientes datos de acordes para distinguir estas fragancias.</p>}
  </article>
}
export default function ComparePage(){
  const products=useIndexProducts(),{session}=useAuth(),promotions=usePromotions(),rate=useTasaCambio()
  const [params,setParams]=useSearchParams(),[query,setQuery]=useState(''),[pickerOpen,setPickerOpen]=useState(false),[pair,setPair]=useState('')
  const compact=useCompact(),ids=cleanCompareIds(params.getAll('comparar')),selected=selectedProducts(ids,products)
  const {allPairs,activePair,visible,differences,hidden}=comparisonView(selected,compact,pair,acordesByProduct)
  const accentFor=p=>accents[Math.max(0,selected.findIndex(x=>x.id===p.id))%accents.length]
  const results=compareSearch(products,query,ids),meta=session?.user?.user_metadata||{}
  function update(next){setParams(new URLSearchParams(next.map(id=>['comparar',id])),{replace:true});setPair('')}
  function add(id){update(toggleCompare(ids,id));setQuery('');setPickerOpen(false)}
  const remove=id=>update(ids.filter(x=>x!==String(id)))
  const available=selected.filter(p=>!p.agotado).length
  return <><Helmet><title>Comparar perfumes | Kiki Fragancia</title><meta name="robots" content="noindex,follow"/></Helmet><main className="kcmp-page kcmp-editorial">
    <Link className="kcmp-back" to={compareUrl(ids,'/tienda')}>← Volver al catálogo</Link>
    <header className="kcmp-heading"><div><h1>Comparar fragancias</h1>{selected.length>0?<p>{selected.length} {selected.length===1?'fragancia seleccionada':'fragancias seleccionadas'}; {available} {available===1?'está disponible':'están disponibles'}</p>:<p>Elige dos o tres perfumes para descubrir sus diferencias.</p>}</div>{ids.length>0&&<button type="button" className="kcmp-text-button" onClick={()=>{update([]);setQuery('');setPickerOpen(true)}}>Limpiar</button>}</header>
    {ids.length>selected.length&&<div className="kcmp-notice">Algunas fragancias ya no están disponibles en el catálogo. <button type="button" onClick={()=>update(selected.map(p=>String(p.id)))}>Quitar referencias no encontradas</button></div>}
    {ids.length<COMPARE_LIMIT&&<div className="kcmp-picker">
      {selected.length>0&&!pickerOpen?<button type="button" className="kcmp-add-trigger" onClick={()=>setPickerOpen(true)}><span aria-hidden="true">+</span> Añadir fragancia <small>{selected.length}/{COMPARE_LIMIT}</small></button>:<>
      <div className="kcmp-picker-title"><label htmlFor="kcmp-search">{selected.length?'Añadir otra fragancia':'Selecciona tus fragancias'}</label>{selected.length>0&&<button type="button" className="kcmp-text-button" onClick={()=>{setPickerOpen(false);setQuery('')}}>Cerrar</button>}</div><input id="kcmp-search" type="search" value={query} maxLength={100} placeholder="Buscar por nombre o marca" onChange={e=>setQuery(e.target.value)}/>
      {query.trim()&&<div className="kcmp-results">{results.length?results.map(p=><button type="button" key={p.id} onClick={()=>add(p.id)}><Photo p={p}/><span><strong>{p.name}</strong><small>{p.house}{p.ml?' ('+p.ml+' ml)':''}</small></span><b aria-hidden="true">+</b></button>):<p>No encontramos coincidencias nuevas.</p>}</div>}</>}
    </div>}
    {!selected.length?<div className="kcmp-empty"><CompareIcon/><h2>Elige tus fragancias</h2><p>Busca por marca o nombre, o selecciona perfumes directamente en la tienda.</p><Link className="kcmp-primary" to="/tienda">Explorar catálogo</Link></div>:<>
      {selected.length===1&&<p className="kcmp-notice">Añade otra fragancia para comparar sus características.</p>}
      {compact&&selected.length===3&&<section className="kcmp-pair-picker" aria-label="Elegir dos fragancias para comparar"><h2>¿Cuáles quieres ver juntos?</h2><div className="kcmp-pair-options">{allPairs.map(p=><button type="button" key={pairKey(p.a,p.b)} className={pairKey(p.a,p.b)===pairKey(activePair.a,activePair.b)?'active':''} aria-pressed={pairKey(p.a,p.b)===pairKey(activePair.a,activePair.b)} onClick={()=>setPair(pairKey(p.a,p.b))}><span style={{'--accent':accentFor(p.a)}}><i/>{shortName(p.a)}</span><span className="kcmp-pair-vs">vs.</span><span style={{'--accent':accentFor(p.b)}}><i/>{shortName(p.b)}</span></button>)}</div><p>Compara dos a la vez sin desplazar la pantalla.</p></section>}
      <div className="kcmp-columns kcmp-showcase-grid" style={{'--compare-columns':visible.length}}>{visible.map(p=><ProductCard key={p.id} p={p} accent={accentFor(p)} promotions={promotions} rate={rate} onRemove={remove}/>)}</div>
      {hidden&&<div className="kcmp-third"><span>También seleccionaste <strong>{shortName(hidden)}</strong></span><button type="button" className="kcmp-text-button" onClick={()=>remove(hidden.id)}>Quitar</button></div>}
      <p className="kcmp-footnote">Precios individuales del catálogo. Consulta ofertas y disponibilidad en cada ficha.</p>
      <Section title="Identidad olfativa" items={visible} accentFor={accentFor} render={p=><><div className="kcmp-family"><small>Familia olfativa</small><strong>{p.familia||notAvailable}</strong></div><div className="kcmp-accord-block"><small>Acordes principales</small><Chips items={traits(p,'acorde')}/></div></>}/>
      {differences.length>0&&<section className="kcmp-section kcmp-differences"><header><h2>Diferencias entre acordes</h2><p>Compara los acordes registrados, sin estimaciones.</p></header><div className="kcmp-pairs">{differences.map(p=><Difference key={pairKey(p.a,p.b)} pair={p} accentFor={accentFor}/>)}</div></section>}
      <Section title="Sus notas" items={visible} accentFor={accentFor} render={p=><Notes p={p}/>}/>
      <Section title="Cuándo llevarlas" items={visible} accentFor={accentFor} render={p=><Wear p={p}/>}/>
      {session?<Section title="Afinidad con tu perfil" subtitle="Coincidencias de tu perfil y colección." items={visible} accentFor={accentFor} render={p=><Personal p={p} profile={meta.kiki_discovery_v1} collection={meta.kiki_collection_v1} products={products}/>}/>:<div className="kcmp-personal-cta"><div><h2>Compara según tus preferencias</h2><p>Descubre coincidencias con tu perfil y colección.</p></div><Link className="kcmp-primary" to="/mi-cuenta">Mi cuenta</Link></div>}
    </>}
  </main><Footer/></>
}
