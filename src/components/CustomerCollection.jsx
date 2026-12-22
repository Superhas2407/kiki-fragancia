import {useMemo,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {resolveProductImage} from '../context/SanityProductsContext'
import {mutateCustomerCollection} from '../lib/customer-collection-write'
import {acordesByProduct} from '../data/acordes-index'
import {toSlug} from '../lib/slugs'
import {COLLECTION_LIMIT,cleanCollection,addToCollection,rateCollection,searchCollectionProducts,collectionInsights,collectionComplements} from '../lib/customer-collection'
import './CustomerCollection.css'

const productUrl=p=>'/tienda/'+toSlug(p.house,p.name,p.ml)
function BottleIcon(){return <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3h6v4H9zM10 7v2m4-2v2M7 9h10a3 3 0 0 1 3 3v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a3 3 0 0 1 3-3z"/><path d="M9 14h6v3H9z"/></svg>}
function Photo({product}){const src=product&&resolveProductImage(product,320);return <div className="kc-photo">{src?<img src={src} alt={product.name} loading="lazy"/>:<BottleIcon/>}</div>}
function TraitList({title,data}){
  if(!data.covered)return null
  return <div className="kc-traits"><h3>{title}</h3><p>{data.covered} perfumes con información disponible</p>
    {data.items.slice(0,5).map((t,i)=><div className="kc-trait" key={t.value}><span>{t.label}</span><span className="kc-trait-track"><span style={{width:(100*t.count/data.covered)+'%',background:['#a48758','#74816b','#ad985b','#927b75','#a69c85'][i]}}/></span><small>{t.count}/{data.covered}</small></div>)}
  </div>
}
export default function CustomerCollection({session,products}){
  const collection=cleanCollection(session.user.user_metadata?.kiki_collection_v1)
  const [query,setQuery]=useState(''),[adding,setAdding]=useState(false),[manual,setManual]=useState(false),[house,setHouse]=useState(''),[name,setName]=useState('')
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(false)
  const lock=useRef(false)
  const byId=useMemo(()=>new Map(products.map(p=>[String(p.id),p])),[products])
  const results=searchCollectionProducts(products,query,collection)
  const insight=collectionInsights(collection,products,acordesByProduct)
  const complements=collectionComplements(collection,products,acordesByProduct)
  const full=collection.length>=COLLECTION_LIMIT
  async function save(transform,message){
    if(lock.current)return false
    lock.current=true;setBusy(true);setStatus('');setError(false)
    try{const result=await mutateCustomerCollection(session.user.id,transform);setStatus(result.changed?message:'No hay cambios que guardar.');return result.changed}
    catch{setError(true);setStatus('No pudimos guardar el cambio. Inténtalo de nuevo.');return false}
    finally{lock.current=false;setBusy(false)}
  }
  async function add(product){
    if(full)return
    const next=addToCollection(collection,product)
    if(next.length===collection.length){setError(true);setStatus('Este perfume ya está en tu colección.');return}
    if(await save(current=>addToCollection(current,product),'Perfume agregado a tu colección.')){setQuery('');setHouse('');setName('');setManual(false);setAdding(false)}
  }
  return <section className="kf-account-section kc-collection" id="coleccion">
    <div className="kf-account-section-head"><div><h2>Mi colección</h2>{collection.length>0&&<p className="kc-count">{collection.length} {collection.length===1?'fragancia':'fragancias'}</p>}</div><button className="kf-account-link" type="button" aria-expanded={adding} disabled={full||busy} onClick={()=>{setAdding(!adding);setManual(false);setStatus('')}}>{adding?'Cerrar':'+ Agregar perfume'}</button></div>
    {!collection.length&&!adding&&<div className="kc-empty"><div className="kc-empty-image"><img src="/hero/ocasion-diario-mobile.webp" alt="" loading="lazy"/></div><div><BottleIcon/><h3>Tu armario de fragancias</h3><p>Reúne los perfumes que tienes, califícalos y descubre tu estilo olfativo.</p><button type="button" className="kf-account-link" onClick={()=>setAdding(true)}>Añadir mi primer perfume</button></div></div>}
    {full&&<p>Tu colección alcanzó el límite de {COLLECTION_LIMIT} fragancias de esta versión.</p>}
    {adding&&<div className="kc-picker">
      <label htmlFor="kc-query">Busca por nombre o marca</label>
      <input autoFocus id="kc-query" type="search" placeholder="Ej. Dior Sauvage" maxLength={100} value={query} onChange={e=>setQuery(e.target.value)} disabled={busy}/>
      {query.trim()&&<div className="kc-results">{results.length?results.map(p=><button type="button" key={p.id} className="kc-result" disabled={busy||full} onClick={()=>add(p)}><Photo product={p}/><span><strong>{p.name}</strong><small>{p.house}{p.ml?' · '+p.ml+' ml':''}</small></span><span className="kc-plus" aria-label="Agregar">+</span></button>):<p>No encontramos coincidencias nuevas en el catálogo.</p>}</div>}
      <button type="button" className="kc-inline-button" aria-expanded={manual} disabled={busy} onClick={()=>setManual(!manual)}>{manual?'Ocultar registro manual':'¿No está en el catálogo? Agregar manualmente'}</button>
      {manual&&<form className="kc-manual" onSubmit={e=>{e.preventDefault();add({name,house})}}><label>Marca<input value={house} maxLength={48} required disabled={busy} onChange={e=>setHouse(e.target.value)} placeholder="Marca del perfume"/></label><label>Nombre<input value={name} maxLength={80} required disabled={busy} onChange={e=>setName(e.target.value)} placeholder="Nombre de la fragancia"/></label><button type="submit" className="kf-account-link" disabled={busy||full||!name.trim()||!house.trim()}>Guardar perfume</button><p>Los perfumes registrados manualmente no se incluyen en el análisis olfativo sin datos verificados.</p></form>}
    </div>}
    {status&&<p className={error?'kc-error':'kc-status'} role={error?'alert':'status'}>{status}</p>}
    {collection.length>0&&<div className="kc-grid">{collection.map(item=>{const p=byId.get(item.id);return <article className="kc-card" key={item.key}>
      {p?<Link to={productUrl(p)}><Photo product={p}/></Link>:<Photo/>}
      <div className="kc-card-body"><small>{p?.house||item.house}{(p?.ml||item.ml)?' · '+(p?.ml||item.ml)+' ml':''}</small>{p?<Link to={productUrl(p)} className="kc-product-name">{p.name}</Link>:<strong className="kc-product-name">{item.name}</strong>}
      <label className="kc-rating">Mi valoración<select aria-label={'Valoración de '+item.name} value={item.rating} disabled={busy} onChange={e=>{const rating=Number(e.target.value);save(current=>rateCollection(current,item.key,rating),'Valoración guardada.')}}><option value={0}>Sin valorar</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} de 5 {'★'.repeat(n)}</option>)}</select></label>
      <button className="kc-inline-button" type="button" disabled={busy} onClick={()=>save(current=>current.filter(x=>x.key!==item.key),'Perfume eliminado de tu colección.')}>Quitar</button></div>
    </article>})}</div>}
    {collection.length>0&&<div className="kc-insights"><div className="kc-insights-title"><h3>Tu estilo olfativo</h3><p>Basado en las fragancias de tu colección con datos registrados.</p></div>
      {insight.families.covered||insight.accords.covered?<><div className="kc-traits-grid"><TraitList title="Familias olfativas" data={insight.families}/><TraitList title="Acordes predominantes" data={insight.accords}/></div><p className="kc-explanation">Los valores indican cuántos perfumes comparten cada característica; una fragancia puede tener varias.</p></>:<p>Añade perfumes del catálogo con información olfativa para descubrir los rasgos que más se repiten.</p>}
    </div>}
    {!!complements.length&&<div className="kc-complements"><div className="kf-account-section-head"><div><h2>Complementa tu colección</h2><p className="kc-count">Acordes que conoces y otros por descubrir.</p></div><Link className="kf-account-text-link" to="/tienda">Ver tienda →</Link></div><div className="kc-grid">{complements.map(({product,shared,novel})=><article className="kc-card" key={product.id}><Link to={productUrl(product)}><Photo product={product}/></Link><div className="kc-card-body"><small>{product.house}</small><Link to={productUrl(product)} className="kc-product-name">{product.name}</Link><small>En común: {shared}</small><small>Por descubrir: {novel}</small></div></article>)}</div></div>}
  </section>
}
