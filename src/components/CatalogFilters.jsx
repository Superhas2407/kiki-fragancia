import {useEffect,useMemo,useState} from 'react'
import {COLECCIONES} from '../data/colecciones'
import {discoveryOptions,FACETS,normalizeDiscovery} from '../lib/discovery'
import {notesLookup} from '../data/notes-lookup'
import './CatalogFilters.css'

export const SORT_OPTIONS=[
  {label:'Destacados',key:'featured'},{label:'Nombre A – Z',key:'name'},{label:'Nombre Z – A',key:'name-desc'},
  {label:'Precio: menor',key:'price-asc'},{label:'Precio: mayor',key:'price-desc'}
]
const GENDERS=[{value:'',label:'Todos'},{value:'Masculino',label:'Hombre'},{value:'Femenino',label:'Mujer'},{value:'Unisex',label:'Unisex'}]
const CATEGORIES=[{value:'',label:'Todas'},{value:'arabes',label:'Árabes'},{value:'disenador',label:'Diseñador'},{value:'nicho',label:'Nicho'}]
const TYPES=[['Eau de Parfum','EDP'],['Eau de Toilette','EDT'],['Parfum','Parfum'],['Elixir','Elixir'],['Extrait de Parfum','Extrait'],['Eau de Cologne','EDC']]
export function CatalogIcon({name,size=20}){
  const paths={
    filter:<><path d="M4 7h16M4 12h16M4 17h16"/><path d="M8 5v4m8 1v4m-6 1v4"/></>,
    search:<><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.2 4.2"/></>,
    close:<path d="m6 6 12 12M18 6 6 18"/>,
    chevron:<path d="m7 10 5 5 5-5"/>,
    check:<path d="m5 12 4 4 10-10"/>,
    sort:<><path d="M8 4v16M5 7l3-3 3 3M16 20V4m-3 13 3 3 3-3"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
function Section({title,count=0,defaultOpen=false,children}){
  const [open,setOpen]=useState(defaultOpen||count>0)
  const [previousCount,setPreviousCount]=useState(count)
  useEffect(()=>{if(count>0&&previousCount===0)setOpen(true);setPreviousCount(count)},[count,previousCount])
  return <section className="kf-filter-section">
    <button type="button" className="kf-filter-section-trigger" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
      <span>{title}</span>{count>0&&<small>{count}</small>}<CatalogIcon name="chevron" size={17}/>
    </button>
    {open&&<div className="kf-filter-section-content">{children}</div>}
  </section>
}
function Pill({label,active,onClick,count}){
  return <button type="button" className="kf-filter-pill" aria-pressed={active} onClick={onClick}>
    {active&&<CatalogIcon name="check" size={14}/>}<span>{label}</span>{count!==undefined&&<small>{count}</small>}
  </button>
}
function ChoiceList({options,selected,onToggle,placeholder,searchable=false}){
  const [query,setQuery]=useState('')
  const [expanded,setExpanded]=useState(false)
  const matching=options.filter(o=>normalizeDiscovery(o.label).includes(normalizeDiscovery(query)))
  const visible=expanded||query?matching:matching.slice(0,7)
  return <div className="kf-filter-list">
    {searchable&&<div className="kf-filter-search"><CatalogIcon name="search" size={16}/><input type="search" aria-label={placeholder} placeholder={placeholder} value={query} onChange={e=>setQuery(e.target.value)}/></div>}
    <div className="kf-filter-list-items">
      {visible.map(o=><label key={o.value} className="kf-filter-choice">
        <input type="checkbox" checked={selected.includes(o.value)} onChange={()=>onToggle(o.value)}/>
        <span className="kf-filter-checkbox"><CatalogIcon name="check" size={13}/></span>
        <span className="kf-filter-choice-label">{o.label}</span><small>{o.count}</small>
      </label>)}
      {!visible.length&&<p className="kf-filter-mute">Sin coincidencias</p>}
    </div>
    {!query&&matching.length>7&&<button type="button" className="kf-filter-more" onClick={()=>setExpanded(v=>!v)}>{expanded?'Ver menos':'Ver todas ('+matching.length+')'}</button>}
  </div>
}
function PriceFilter({bounds,value,onChange}){
  const [lo,hi]=value
  const [draft,setDraft]=useState([String(lo),String(hi)])
  useEffect(()=>setDraft([String(lo),String(hi)]),[lo,hi])
  const [min,max]=bounds
  if(max<=min)return null
  const pct=v=>Math.max(0,Math.min(100,(v-min)/(max-min)*100))
  function submit(e){
    e.preventDefault()
    const a=draft[0].trim()===''?min:Number(draft[0]),b=draft[1].trim()===''?max:Number(draft[1])
    if(!Number.isFinite(a)||!Number.isFinite(b)||a<min||b>max||b<a)return
    onChange([a,b])
  }
  return <div className="kf-filter-price">
    <div className="kf-filter-range" style={{'--kf-lo':pct(lo)+'%','--kf-hi':pct(hi)+'%'}}>
      <div className="kf-filter-range-track"/>
      <input type="range" aria-label="Precio mínimo en dólares" min={min} max={max} step={1} value={lo} onChange={e=>onChange([Math.min(Number(e.target.value),hi),hi])}/>
      <input type="range" aria-label="Precio máximo en dólares" min={min} max={max} step={1} value={hi} onChange={e=>onChange([lo,Math.max(Number(e.target.value),lo)])}/>
    </div>
    <form className="kf-filter-price-form" onSubmit={submit}>
      <label>Desde <span><b>$</b><input type="number" min={min} max={max} step="any" aria-label="Desde USD" value={draft[0]} onChange={e=>setDraft([e.target.value,draft[1]])}/></span></label>
      <label>Hasta <span><b>$</b><input type="number" min={min} max={max} step="any" aria-label="Hasta USD" value={draft[1]} onChange={e=>setDraft([draft[0],e.target.value])}/></span></label>
      <button type="submit" className="kf-filter-price-apply" disabled={Number(draft[0])>Number(draft[1])}>Aplicar</button>
    </form>
  </div>
}
export function CatalogFilterPanel({mobile=false,pool,discoveryPool,discovery,onToggleDiscovery,selectedMarcas,toggleMarca,selectedTipos,toggleTipo,urlGenero,urlTipo,urlColeccion,setParam,priceRange,priceBounds,setPriceRange,stock,setStock,promos,togglePromos,clearFilters,hasFilters,filterCount,resultCount}){
  const options=useMemo(()=>Object.fromEntries(Object.keys(FACETS).map(key=>[key,discoveryOptions(discoveryPool,key,discovery,notesLookup)])),[discoveryPool,discovery])
  const brands=useMemo(()=>{
    const counts=new Map()
    for(const item of pool)if(item.house)counts.set(item.house,(counts.get(item.house)||0)+1)
    for(const value of selectedMarcas)if(!counts.has(value))counts.set(value,0)
    return [...counts].map(([value,count])=>({value,label:value,count})).sort((a,b)=>a.label.localeCompare(b.label,'es'))
  },[pool,selectedMarcas])
  const types=TYPES.map(([value,label])=>({label,value,count:pool.filter(p=>p.tipo===value).length})).filter(o=>o.count||selectedTipos.includes(o.value))
  return <div className={'kf-filter-panel'+(mobile?' kf-filter-panel-mobile':'')}>
    {!mobile&&<header className="kf-filter-heading"><div><h2><CatalogIcon name="filter" size={21}/>Filtros</h2><p>{resultCount} fragancias{filterCount?' con '+filterCount+(filterCount===1?' filtro':' filtros'):''}</p></div>{hasFilters&&<button type="button" onClick={clearFilters}>Limpiar</button>}</header>}
    <div className="kf-filter-body">
      <Section title="Género" count={urlGenero?1:0} defaultOpen={!mobile}>
        <div className="kf-filter-pills">{GENDERS.map(o=><Pill key={o.value} label={o.label} active={(urlGenero||'')===o.value} onClick={()=>setParam('genero',o.value||null)}/>)}</div>
      </Section>
      <Section title="Categoría" count={urlTipo?1:0} defaultOpen={!mobile}>
        <div className="kf-filter-pills">{CATEGORIES.map(o=><Pill key={o.value} label={o.label} active={(urlTipo||'')===o.value} onClick={()=>setParam('tipo',o.value||null)}/>)}</div>
      </Section>
      <Section title="Precio" count={Number(priceRange[0]>priceBounds[0]||priceRange[1]<priceBounds[1])} defaultOpen>
        <PriceFilter bounds={priceBounds} value={priceRange} onChange={setPriceRange}/>
      </Section>
      <Section title="Disponibilidad" count={Number(stock!=='all')+Number(promos)}>
        <div className="kf-filter-pills">
          <Pill label="En existencia" active={stock==='available'} onClick={()=>setStock(stock==='available'?'all':'available')}/>
          <Pill label="En promoción" active={promos} onClick={togglePromos}/>
          <Pill label="Agotados" active={stock==='sold-out'} onClick={()=>setStock(stock==='sold-out'?'all':'sold-out')}/>
        </div>
      </Section>
      <Section title="Marca" count={selectedMarcas.length}>
        <ChoiceList options={brands} selected={selectedMarcas} onToggle={toggleMarca} searchable placeholder="Buscar marca…"/>
      </Section>
      <div className="kf-filter-group-title">Perfil olfativo</div>
      {Object.entries(FACETS).filter(([key])=>key!=='volumen').map(([key,label])=>options[key].length>0&&<Section key={key} title={label} count={discovery[key].length} defaultOpen={key==='familia'&&!mobile}>
        {key==='familia'||key==='acorde'?<div className="kf-filter-pills">{options[key].map(o=><Pill key={o.value} label={o.label} active={discovery[key].includes(o.value)} onClick={()=>onToggleDiscovery(key,o.value)} count={o.count}/>)}</div>:<ChoiceList options={options[key]} selected={discovery[key]} onToggle={v=>onToggleDiscovery(key,v)} searchable placeholder="Buscar nota…"/>}
      </Section>)}
      <Section title="Ocasión" count={urlColeccion?1:0}>
        <div className="kf-filter-pills"><Pill label="Todas" active={!urlColeccion} onClick={()=>setParam('coleccion',null)}/>{COLECCIONES.map(col=><Pill key={col.key} label={col.titulo} active={urlColeccion===col.key} onClick={()=>setParam('coleccion',col.key)}/>)}</div>
      </Section>
      <div className="kf-filter-group-title">Presentación</div>
      <Section title="Concentración" count={selectedTipos.length}>
        <div className="kf-filter-pills">{types.map(o=><Pill key={o.value} label={o.label} active={selectedTipos.includes(o.value)} count={o.count} onClick={()=>toggleTipo(o.value)}/>)}</div>
      </Section>
      {options.volumen.length>0&&<Section title="Volumen" count={discovery.volumen.length}>
        <div className="kf-filter-pills">{options.volumen.map(o=><Pill key={o.value} label={o.label} active={discovery.volumen.includes(o.value)} count={o.count} onClick={()=>onToggleDiscovery('volumen',o.value)}/>)}</div>
      </Section>}
    </div>
  </div>
}
export function CatalogToolbar({query,setQuery,sort,setSort,count,activeCount,onOpen,stock,setStock,promos,togglePromos,discovery,onToggleDiscovery}){
  const quick=[{label:'En existencia',active:stock==='available',action:()=>setStock(stock==='available'?'all':'available')},{label:'En promoción',active:promos,action:togglePromos},{label:'Frescos',active:discovery.acorde.includes('fresco'),action:()=>onToggleDiscovery('acorde','fresco')},{label:'Dulces',active:discovery.acorde.includes('dulce'),action:()=>onToggleDiscovery('acorde','dulce')},{label:'Amaderados',active:discovery.familia.includes('amaderada'),action:()=>onToggleDiscovery('familia','amaderada')}]
  return <div className="kf-catalog-toolbar">
    <div className="kf-catalog-toolbar-row">
      <div className="kf-catalog-search"><CatalogIcon name="search"/><input type="search" aria-label="Buscar fragancias" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar perfume, marca o nota"/>{query&&<button type="button" aria-label="Limpiar búsqueda" onClick={()=>setQuery('')}><CatalogIcon name="close" size={17}/></button>}</div>
      <button type="button" className="kf-catalog-filter-open" onClick={onOpen}><CatalogIcon name="filter" size={19}/>Filtros{activeCount>0&&<span>{activeCount}</span>}</button>
      <label className="kf-catalog-sort"><CatalogIcon name="sort" size={18}/><span>Ordenar</span><select aria-label="Ordenar fragancias" value={sort} onChange={e=>setSort(e.target.value)}>{SORT_OPTIONS.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select><CatalogIcon name="chevron" size={14}/></label>
    </div>
    <div className="kf-catalog-quick" aria-label="Filtros rápidos">{quick.map(o=><Pill key={o.label} label={o.label} active={o.active} onClick={o.action}/>)}</div>
    <p className="kf-catalog-result-count" role="status">{count} {count===1?'fragancia':'fragancias'}</p>
  </div>
}
