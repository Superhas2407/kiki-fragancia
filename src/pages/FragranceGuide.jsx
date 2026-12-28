import { formatLabels } from '../lib/storefront-copy'
import {useMemo,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {Helmet} from 'react-helmet-async'
import {useAuth} from '../context/AuthContext'
import {useWishlist} from '../context/WishlistContext'
import {useIndexProducts,resolveProductImage} from '../context/SanityProductsContext'
import {usePromotions} from '../context/PromotionsContext'
import {promotionForProduct} from '../data/store-promotions'
import {useTasaCambio} from '../hooks/useTasaCambio'
import {getRetailPrice} from '../lib/retail-prices'
import {notesLookup} from '../data/notes-lookup'
import {acordesByProduct} from '../data/acordes-index'
import {toSlug} from '../lib/slugs'
import {compareUrl,toggleCompare,COMPARE_LIMIT} from '../lib/product-compare'
import {GUIDE_STYLES,guideSearch,recommendGuide} from '../lib/fragrance-guide'
import Footer from '../components/Footer'
import './FragranceGuide.css'

const INITIAL={occasion:'all',gender:'all',budget:0,styles:[],concentration:'all',referenceIds:[],personal:true}
const STEPS=['Ocasión','Presupuesto','Estilo','Concentración','Referencias']
const OCCASIONS=[['day','De día','/hero/ocasion-diario-mobile.webp'],['night','De noche','/hero/ocasion-salir-mobile.webp'],['all','Cualquier momento','/hero/unisex-mobile.webp']]
const productUrl=p=>'/tienda/'+toSlug(p.house,p.name,p.ml)
function Photo({p}){const src=resolveProductImage(p,320);return <div className="kfg-photo">{src?<img src={src} alt={p.name} loading="lazy"/>:<span>{p.house}</span>}</div>}
function Option({selected,onClick,children}){return <button type="button" className={'kfg-option'+(selected?' selected':'')} aria-pressed={selected} onClick={onClick}>{children}{selected&&<span className="kfg-check" aria-hidden="true">✓</span>}</button>}
const QUESTIONS=['¿Cuándo quieres usar tu fragancia?','¿Cuánto quieres invertir?','¿Qué tipo de aromas te atraen?','¿Prefieres alguna concentración?','¿Qué perfumes te gustan?']
export default function FragranceGuide(){
 const products=useIndexProducts(),{session}=useAuth(),wish=useWishlist(),promotions=usePromotions(),rate=useTasaCambio()
 const [answers,setAnswers]=useState(INITIAL),[step,setStep]=useState(0),[query,setQuery]=useState(''),[compare,setCompare]=useState([])
 const panel=useRef(null)
 const meta=session?.user?.user_metadata||{}
 const priced=useMemo(()=>products.map(p=>({...p,guidePrice:getRetailPrice(p,promotionForProduct(p,promotions),null).usd})),[products,promotions])
 const results=useMemo(()=>step===5?recommendGuide(priced,{...answers,personal:!!session&&answers.personal},{profile:meta.kiki_discovery_v1,collection:meta.kiki_collection_v1,favorites:session&&wish.status==='ready'?wish.ids:[],accords:acordesByProduct,notes:notesLookup}):[],[step,priced,answers,session,meta.kiki_discovery_v1,meta.kiki_collection_v1,wish.ids,wish.status])
 const references=answers.referenceIds.map(id=>products.find(p=>String(p.id)===String(id))).filter(Boolean)
 const found=guideSearch(products,query,answers.referenceIds)
 function set(key,value){setAnswers(prev=>({...prev,[key]:value}))}
 function move(n){setStep(n);setCompare([]);requestAnimationFrame(()=>panel.current?.scrollIntoView({block:'start',behavior:'smooth'}))}
 function reset(){setAnswers(INITIAL);setQuery('');move(0)}
 function addReference(id){if(answers.referenceIds.length>=3)return;set('referenceIds',[...answers.referenceIds,String(id)]);setQuery('')}
 return <><Helmet><title>Descubre tu fragancia | Kiki Fragancia</title></Helmet><main className="kfg-page">
 <Link className="kfg-back" to="/tienda">← Volver a la tienda</Link>
 <header className="kfg-hero"><div><h1>Asistente de fragancias</h1><p>Encuentra perfumes de acuerdo con tus gustos y presupuesto.</p></div><div className="kfg-hero-img"><img src="/hero/unisex-mobile.webp" alt=""/></div></header>
 <section className="kfg-panel" ref={panel} aria-label="Asistente de fragancias">
 {step<5?<><div className="kfg-progress" aria-label={'Paso '+(step+1)+' de '+STEPS.length}><div><strong>{STEPS[step]}</strong><span>{step+1} de {STEPS.length}</span></div><div className="kfg-progress-track">{STEPS.map((s,i)=><span key={s} className={i<=step?'filled':''}/>)}</div></div>
 <h2>{QUESTIONS[step]}</h2>
 {step===0&&<><div className="kfg-occasions">{OCCASIONS.map(([id,label,img])=><button type="button" key={id} className={'kfg-occasion'+(answers.occasion===id?' selected':'')} aria-pressed={answers.occasion===id} onClick={()=>set('occasion',id)}><img src={img} alt=""/><span>{label}</span>{answers.occasion===id&&<b aria-hidden="true">✓</b>}</button>)}</div>
 <h3>¿Para quién buscas?</h3><div className="kfg-options kfg-options--four">{[['all','Sin preferencia'],['Masculino','Hombre'],['Femenino','Mujer'],['Unisex','Unisex']].map(([id,label])=><Option key={id} selected={answers.gender===id} onClick={()=>set('gender',id)}>{label}</Option>)}</div>
 {session&&<label className="kfg-personal-toggle"><input type="checkbox" checked={answers.personal} onChange={e=>set('personal',e.target.checked)}/><span><strong>Usar mis gustos guardados</strong><small>Incluye perfil, favoritos y perfumes bien valorados de tu colección. No modifica tus datos.</small></span></label>}</>}
 {step===1&&<><p>Presupuesto individual para pagos en divisas.</p><div className="kfg-options">{[[35,'Hasta $35'],[60,'Hasta $60'],[100,'Hasta $100'],[150,'Hasta $150'],[200,'Hasta $200'],[0,'Sin límite']].map(([value,label])=><Option key={value} selected={answers.budget===value} onClick={()=>set('budget',value)}>{label}</Option>)}</div></>}
 {step===2&&<><p>Elige uno o varios estilos. Si no estás seguro, elige cualquiera.</p><div className="kfg-options">{GUIDE_STYLES.map(s=><Option key={s.id} selected={answers.styles.includes(s.id)} onClick={()=>set('styles',answers.styles.includes(s.id)?answers.styles.filter(x=>x!==s.id):[...answers.styles,s.id])}>{s.label}</Option>)}<Option selected={!answers.styles.length} onClick={()=>set('styles',[])}>Cualquier estilo</Option></div></>}
 {step===3&&<><p>La concentración no garantiza duración ni intensidad; escoge la presentación que prefieres.</p><div className="kfg-options">{[['all','Sin preferencia'],['Eau de Toilette','Eau de Toilette (EDT)'],['Eau de Parfum','Eau de Parfum (EDP)'],['Parfum','Parfum'],['Extrait de Parfum','Extrait de Parfum']].map(([id,label])=><Option key={id} selected={answers.concentration===id} onClick={()=>set('concentration',id)}>{label}</Option>)}</div></>}
 {step===4&&<><p>Opcional. Añade hasta tres fragancias para buscar acordes en común, sin recomendarte la misma referencia.</p>
 <div className="kfg-reference-list">{references.map(p=><button key={p.id} type="button" onClick={()=>set('referenceIds',answers.referenceIds.filter(id=>id!==String(p.id)))}><Photo p={p}/><span>{p.name}</span><b aria-hidden="true">×</b></button>)}</div>
 {answers.referenceIds.length<3&&<><label className="kfg-search-label" htmlFor="kfg-search">Buscar perfume</label><input className="kfg-search" id="kfg-search" placeholder="Marca o nombre" type="search" value={query} maxLength={100} onChange={e=>setQuery(e.target.value)}/>{query.trim()&&<div className="kfg-found">{found.length?found.map(p=><button type="button" key={p.id} onClick={()=>addReference(p.id)}><Photo p={p}/><span><strong>{p.name}</strong><small>{p.house}</small></span><b aria-hidden="true">+</b></button>):<p>No encontramos otras coincidencias.</p>}</div>}</>}</>}
 <div className="kfg-actions">{step>0?<button type="button" className="kfg-secondary" onClick={()=>move(step-1)}>← Atrás</button>:<Link to="/tienda" className="kfg-secondary">Salir</Link>}<button type="button" className="kfg-primary" onClick={()=>move(step+1)}>{step===4?'Ver recomendaciones':'Continuar'} →</button></div></>
 :<><div className="kfg-result-head"><div><h2>{results.length?'Tu selección de fragancias':'No encontramos coincidencias'}</h2><p>{results.length?'Seleccionadas por afinidad con tus respuestas, con opciones de distintas marcas y precios.':'No encontramos perfumes que cumplan todos tus criterios con los datos disponibles. Prueba otra ocasión, estilo, presupuesto o concentración.'}</p></div><button type="button" className="kfg-secondary" onClick={reset}>Empezar de nuevo</button></div>
 <div className="kfg-summary"><button type="button" onClick={()=>move(0)}>{answers.occasion==='day'?'De día':answers.occasion==='night'?'De noche':'Cualquier momento'}</button><button type="button" onClick={()=>move(1)}>{answers.budget?'Hasta $'+answers.budget:'Sin límite'}</button><button type="button" onClick={()=>move(2)}>{answers.styles.length?formatLabels(GUIDE_STYLES.filter(s=>answers.styles.includes(s.id)).map(s=>s.label)):'Cualquier estilo'}</button><button type="button" onClick={()=>move(3)}>{answers.concentration==='all'?'Cualquier concentración':answers.concentration}</button></div>
 {results.length>0&&<><div className="kfg-compare-bar"><span>Selecciona hasta tres para comparar <strong>{compare.length}/{COMPARE_LIMIT}</strong></span>{compare.length>=2?<Link className="kfg-primary" to={compareUrl(compare)}>Comparar</Link>:<button type="button" className="kfg-primary" disabled>Comparar</button>}</div><div className="kfg-results-grid">{results.map(({product:p,reasons},index)=>{const price=getRetailPrice(p,promotionForProduct(p,promotions),rate),selected=compare.includes(String(p.id));return <article className="kfg-result-card" key={p.id}><Link to={productUrl(p)}><Photo p={p}/></Link><div className="kfg-result-body">{index===0&&<span className="kfg-relevance">Primera opción por afinidad</span>}<small>{p.house}{p.ml?' ('+p.ml+' ml)':''}</small><Link to={productUrl(p)} className="kfg-product-name">{p.name.toLowerCase().startsWith(p.house.toLowerCase()+' ')?p.name.slice(p.house.length+1):p.name}</Link><div className="kfg-price"><strong>REF: {price.usd}</strong><span>{price.bs}</span></div>{reasons.length?<ul>{reasons.slice(0,3).map(r=><li key={r}>{r}</li>)}</ul>:<p>Disponible dentro de los criterios seleccionados.</p>}<Link to={productUrl(p)} className="kfg-detail">Ver fragancia</Link><button type="button" className={'kfg-result-compare'+(selected?' selected':'')} aria-pressed={selected} disabled={!selected&&compare.length>=COMPARE_LIMIT} onClick={()=>setCompare(old=>toggleCompare(old,p.id))}>{selected?'✓ Seleccionado':'+ Comparar'}</button></div></article>})}</div><p className="kfg-caveat">Precios individuales de catálogo y promociones individuales en divisas; confirma disponibilidad y otras ofertas en la ficha. Las recomendaciones se basan en los acordes, notas y usos registrados en las fichas; no garantizan duración ni que el perfume sea de tu gusto.</p></>}
 {!results.length&&<button type="button" className="kfg-primary" onClick={()=>move(1)}>Ajustar mis respuestas</button>}</>}
 </section></main><Footer/></>
}
