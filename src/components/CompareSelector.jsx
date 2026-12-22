import {Link} from 'react-router-dom'
import {resolveProductImage} from '../context/SanityProductsContext'
import {compareUrl,selectedProducts,COMPARE_LIMIT} from '../lib/product-compare'
import './ProductCompare.css'

export function CompareIcon(){return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/><path d="M5.5 8h2m9 0h2"/></svg>}
export function CompareToolbar({active,setActive,ids,products,clear,onRemove}){
  const items=selectedProducts(ids,products)
  return <div className={'kcmp-catalog'+(active?' kcmp-catalog--active':'')}>
    {!active?<button className="kcmp-start" type="button" onClick={()=>setActive(true)}><CompareIcon/> Comparar perfumes <span>›</span></button>:<>
      <div className="kcmp-catalog-top"><div><strong><CompareIcon/> Comparar <span>{items.length}/{COMPARE_LIMIT}</span></strong><small>Selecciona hasta tres fragancias.</small></div><button className="kcmp-text-button" type="button" onClick={()=>{clear();setActive(false)}}>Cancelar</button></div>
      <div className="kcmp-catalog-options"><div className="kcmp-mini-list">{items.map(p=><button type="button" key={p.id} className="kcmp-mini" onClick={()=>onRemove(p.id)} aria-label={'Quitar '+p.name}>{resolveProductImage(p,320)?<img src={resolveProductImage(p,320)} alt=""/>:<CompareIcon/>}<span>{p.name}</span><b aria-hidden="true">×</b></button>)}</div>
      {items.length>=2?<Link className="kcmp-primary" to={compareUrl(ids)}>Comparar {items.length} →</Link>:<button className="kcmp-primary" type="button" disabled>Comparar →</button>}</div>
    </>}
  </div>
}
export function CompareToggle({product,selected,disabled,onToggle}){
  return <button type="button" className={'kcmp-card-toggle'+(selected?' selected':'')} aria-pressed={selected} disabled={disabled&&!selected} onClick={()=>onToggle(product.id)} aria-label={(selected?'Quitar de la comparación: ':'Comparar: ')+product.name}><span aria-hidden="true">{selected?'✓':'+'}</span>{selected?'Seleccionado':'Comparar'}</button>
}
