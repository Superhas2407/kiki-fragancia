import {useState} from 'react'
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
import {toSlug} from '../lib/slugs'
import {cleanCompareIds,toggleCompare,selectedProducts,compareUrl,compareSearch,compareTraits,preferenceMatches,collectionOverlap,pairwiseAccords,COMPARE_LIMIT} from '../lib/product-compare'
import {CompareIcon} from '../components/CompareSelector'
import Footer from '../components/Footer'
import '../components/ProductCompare.css'

const url=p=>'/tienda/'+toSlug(p.house,p.name,p.ml)
const notAvailable='Sin información'
const traits=(p,facet)=>compareTraits(p,facet,acordesByProduct,notesLookup)
const labels=values=>values.map(t=>t.label).join(' · ')
const strings=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()):typeof v==='string'?v.split(',').map(x=>x.trim()).filter(Boolean):[]
function Photo({p}){const src=resolveProductImage(p,320);return <div className="kcmp-photo">{src?<img src={src} alt={p.name} loading="lazy"/>:<CompareIcon/>}</div>}
function Chips({items}){return items.length?<div className="kcmp-chips">{items.map(t=><span key={t.value}>{t.label}</span>)}</div>:<span className="kcmp-missing">{notAvailable}</span>}
function Notes({p}){
  const groups=[['Salida',p.notasSalida],['Corazón',p.notasCorazon],['Fondo',p.notasFondo]].map(([title,v])=>[title,strings(v)]).filter(([,v])=>v.length)
  return groups.length?<div className="kcmp-notes">{groups.map(([title,v])=><div key={title}><small>{title}</small><span>{v.join(', ')}</span></div>)}</div>:<Chips items={traits(p,'nota')}/>
}
function Wear({p}){
  const options=[['Día',p.cuandoDia],['Noche',p.cuandoNoche],['Época seca',p.cuandoEpocaSeca],['Época lluviosa',p.cuandoLluviosa]].filter(([,v])=>typeof v==='boolean')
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
export default function ComparePage(){
  const products=useIndexProducts(),{session}=useAuth(),promotions=usePromotions(),rate=useTasaCambio()
  const [params,setParams]=useSearchParams(),[query,setQuery]=useState('')
  const ids=cleanCompareIds(params.getAll('comparar'))
  const selected=selectedProducts(ids,products)
  const results=compareSearch(products,query,ids)
  const differences=pairwiseAccords(selected,acordesByProduct)
  const meta=session?.user?.user_metadata||{}
  function update(next){setParams(new URLSearchParams(next.map(id=>['comparar',id])),{replace:true})}
  function add(id){update(toggleCompare(ids,id));setQuery('')}
  const rows=[
    ['Precio individual',p=>{const price=getRetailPrice(p,promotionForProduct(p,promotions),rate);return price.base>0?<div className="kcmp-price"><strong>REF: {price.usd}</strong>{price.special&&<small>Oferta en divisas</small>}<span>{price.bs}</span></div>:<span className="kcmp-missing">Consultar precio</span>}],
    ['Disponibilidad',p=><span className={'kcmp-stock'+(p.agotado?' sold':'')}>{p.agotado?'Agotado':'Disponible en catálogo'}</span>],
    ['Concentración',p=>p.tipo||notAvailable],
    ['Volumen',p=>p.ml>0?p.ml+' ml':notAvailable],
    ['Género',p=>p.genero||notAvailable],
    ['Familia olfativa',p=>p.familia||notAvailable],
    ['Acordes',p=><Chips items={traits(p,'acorde')}/>],
    ['Notas',p=><Notes p={p}/>],
    ['Cuándo usarlo',p=><Wear p={p}/>],
    ...(session?[['Para ti',p=><Personal p={p} profile={meta.kiki_discovery_v1} collection={meta.kiki_collection_v1} products={products}/>]]:[])
  ]
  return <><Helmet><title>Comparar perfumes | Kiki Fragancia</title><meta name="robots" content="noindex,follow"/></Helmet><main className="kcmp-page">
    <Link className="kcmp-back" to={compareUrl(ids,'/tienda')}>← Volver al catálogo</Link>
    <header className="kcmp-heading"><div><h1>Comparar fragancias</h1><p>Descubre qué las hace diferentes.</p></div>{ids.length>0&&<button type="button" className="kcmp-text-button" onClick={()=>update([])}>Limpiar comparación</button>}</header>
    {ids.length>selected.length&&<div className="kcmp-notice">Algunas fragancias ya no están disponibles en el catálogo. <button type="button" onClick={()=>update(selected.map(p=>String(p.id)))}>Quitar referencias no encontradas</button></div>}
    {ids.length<COMPARE_LIMIT&&<div className="kcmp-picker"><label htmlFor="kcmp-search">{selected.length?'Añadir otra fragancia':'Selecciona tus fragancias'}</label><input id="kcmp-search" type="search" value={query} maxLength={100} placeholder="Buscar nombre o marca" onChange={e=>setQuery(e.target.value)}/>
      {query.trim()&&<div className="kcmp-results">{results.length?results.map(p=><button type="button" key={p.id} onClick={()=>add(p.id)}><Photo p={p}/><span><strong>{p.name}</strong><small>{p.house}{p.ml?' · '+p.ml+' ml':''}</small></span><b aria-hidden="true">+</b></button>):<p>No encontramos coincidencias nuevas.</p>}</div>}
    </div>}
    {!selected.length?<div className="kcmp-empty"><CompareIcon/><h2>Elige hasta tres perfumes</h2><p>Busca por marca o nombre para empezar.</p></div>:<>
      {selected.length<2&&<p className="kcmp-notice">Añade al menos una fragancia más para comparar diferencias.</p>}
      {selected.length===3&&<p className="kcmp-scroll-hint">Desliza la tabla para ver todas las fragancias →</p>}
      <div className="kcmp-table-wrap" tabIndex={0} role="region" aria-label="Tabla comparativa de fragancias">
        <table className={'kcmp-table kcmp-table--'+selected.length}><thead><tr><th scope="col" className="kcmp-row-label">Fragancia</th>{selected.map(p=><th scope="col" key={p.id}><button type="button" className="kcmp-remove" aria-label={'Quitar '+p.name} onClick={()=>update(ids.filter(x=>x!==String(p.id)))}>×</button><Link to={url(p)} className="kcmp-product"><Photo p={p}/><small>{p.house}</small><strong>{p.name}</strong></Link><Link className="kcmp-detail-link" to={url(p)}>Ver perfume →</Link></th>)}</tr></thead><tbody>{rows.map(([label,render])=><tr key={label}><th scope="row" className="kcmp-row-label">{label}</th>{selected.map(p=><td key={p.id}>{render(p)}</td>)}</tr>)}</tbody></table>
      </div><p className="kcmp-footnote">Precios individuales del catálogo. Las ofertas del día y combos se consultan en el detalle. La disponibilidad puede variar.</p>
      {differences.length>0&&<section className="kcmp-differences"><h2>Diferencias olfativas</h2><div className="kcmp-pairs">{differences.map(({a,b,known,shared,onlyA,onlyB})=><article key={a.id+'-'+b.id}><h3>{a.name} <span>vs.</span> {b.name}</h3>{known?<><div><small>En común</small><span>{labels(shared)||'No hay acordes registrados en común'}</span></div><div><small>Destaca en {a.name}</small><span>{labels(onlyA)||'Sin acordes exclusivos registrados'}</span></div><div><small>Destaca en {b.name}</small><span>{labels(onlyB)||'Sin acordes exclusivos registrados'}</span></div></>:<p>Faltan datos de acordes para esta comparación.</p>}</article>)}</div></section>}
      {!session&&<div className="kcmp-personal-cta"><div><h2>¿Cuál encaja mejor contigo?</h2><p>Con tu perfil y colección tendrás coincidencias personalizadas.</p></div><Link className="kcmp-primary" to="/mi-cuenta">Mi cuenta →</Link></div>}
    </>}
  </main><Footer/></>
}
