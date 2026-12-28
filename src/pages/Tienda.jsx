import { genderPhrase } from '../lib/storefront-copy'
import { useState, useMemo, useEffect, useRef, Component } from 'react'
import {createPortal} from 'react-dom'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import Footer from '../components/Footer'
import { useIndexProducts } from '../context/SanityProductsContext'
import VitrinaCard from '../components/VitrinaCard'
import {PersonalDiscovery} from '../components/PersonalDiscovery'
import './FragranceGuide.css'
import {CompareToolbar,CompareToggle} from '../components/CompareSelector'
import {cleanCompareIds,toggleCompare,COMPARE_LIMIT} from '../lib/product-compare'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { coleccionById } from '../data/colecciones'
import { notesLookup } from '../data/notes-lookup'
import { norm, productMatchesQuery, scoreProduct } from '../lib/search'
import { excludeVariantDuplicates } from '../lib/variants'
import { promotionForProduct } from '../data/store-promotions'
import { usePromotions } from '../context/PromotionsContext'
import { readDiscovery, writeDiscovery, matchesDiscovery, FACETS, FAMILIES, normalizeDiscovery } from '../lib/discovery'
import { DiscoverySelection } from '../components/DiscoveryFilters'
import {CatalogFilterPanel,CatalogToolbar,CatalogIcon,SORT_OPTIONS} from '../components/CatalogFilters'
import SaveSearch from '../components/SaveSearch'
import { readStoreFilters, setStoreParam, toggleStoreParam, clearStoreFilters, parsePriceRange, matchesStock } from '../lib/store-filter-state'
import { acordesByProduct } from '../data/acordes-index'

const PAGE_SIZE = 48

class GridBoundary extends Component {
  constructor(props) { super(props); this.state = { err: null } }
  static getDerivedStateFromError(e) { return { err: e } }
  render() {
    if (this.state.err) return (
      <div style={{ gridColumn: '1/-1', padding: '60px 20px', textAlign: 'center' }}>
        <p style={{ fontFamily: 'var(--font-d)', fontSize: 18, color: 'var(--ink-faint)', fontStyle: 'italic', marginBottom: 8 }}>
          Error al cargar productos
        </p>
        <p style={{ fontFamily: 'var(--font-s)', fontSize: 10, color: 'var(--ink-faint)', letterSpacing: '0.1em', marginBottom: 24 }}>
          {this.state.err?.message || 'Error desconocido'}
        </p>
        <button onClick={() => window.location.reload()} style={{ fontFamily: 'var(--font-s)', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', padding: '12px 28px', border: '1px solid var(--gold)', background: 'transparent', color: 'var(--gold)', cursor: 'pointer' }}>
          Recargar
        </button>
      </div>
    )
    return this.props.children
  }
}

const COLLECTION_TILES = [
  { label: 'Árabes', tipo: 'arabes', img: '/silhouettes/mega-arabes.jpeg' },
  { label: 'Diseñador', tipo: 'disenador', img: '/silhouettes/mega-disenador.jpeg' },
  { label: 'Nicho', tipo: 'nicho', img: '/silhouettes/mega-nicho.jpeg' },
]

const MOBILE_STORE_CATEGORIES = [
  { label: 'Todo',      genero: null,        tipo: null },
  { label: 'Hombre',    genero: 'Masculino', tipo: null },
  { label: 'Mujer',     genero: 'Femenino',  tipo: null },
  { label: 'Unisex',    genero: 'Unisex',    tipo: null },
]


export default function Tienda() {
  const products = useIndexProducts()
  const { theme } = useTheme()
  const promotions = usePromotions()
  const { session } = useAuth()
  // Tienda tiene su propia paleta hardcodeada en JS (no los tokens --bg/--ink de
  // index.css) — antes solo contemplaba dark/warm vía un ternario binario, así que
  // el tema 'halloween' (admin-only, ver ThemeContext.jsx) caía siempre a warm por
  // no ser 'dark'. Ahora es un lookup por los 3 valores posibles de theme.
  const TIENDA_PALETTES = {
    dark: {
      bg: '#0A0A0A', bg2: '#0E0C08', ink: '#F7F2EA',
      inkMute: 'rgba(247,242,234,0.78)', inkFaint: 'rgba(247,242,234,0.66)',
      line: 'rgba(var(--gold-rgb),0.18)', line2: 'rgba(247,242,234,0.07)',
      gold: '#C9A84C', goldInk: '#E8C96A', chip: 'rgba(247,242,234,0.05)',
    },
    warm: {
      bg: '#EAE0CC', bg2: '#F2E9D6', ink: '#1A1208',
      inkMute: 'rgba(35,26,13,0.80)', inkFaint: 'rgba(35,26,13,0.58)',
      line: 'rgba(150,118,52,0.38)', line2: 'rgba(35,26,13,0.15)',
      gold: '#C9A84C', goldInk: '#6B5010', chip: 'rgba(35,26,13,0.07)',
    },
  }
  const C = TIENDA_PALETTES[theme] ?? TIENDA_PALETTES.warm
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [compareIds,setCompareIds]=useState(()=>cleanCompareIds(searchParams.getAll('comparar')))
  const [compareActive,setCompareActive]=useState(()=>searchParams.has('comparar'))
  const toggleComparison=id=>setCompareIds(prev=>toggleCompare(prev,id))
  const discovery = useMemo(() => readDiscovery(searchParams), [searchParams])
  const discoveryCount = Object.values(discovery).reduce((n, v) => n + v.length, 0)
  function applyDiscovery(values) {
    const safe = Object.fromEntries(Object.keys(FACETS).map(key => [key, Array.isArray(values?.[key]) ? [...new Set(values[key].filter(v => typeof v === 'string').map(normalizeDiscovery).filter(Boolean))].slice(0, 30) : []]))
    setSearchParams(writeDiscovery(searchParams, safe), { replace: false })
  }
  function toggleDiscovery(key, value) {
    const current = discovery[key]
    applyDiscovery({...discovery, [key]:current.includes(value) ? current.filter(v => v !== value) : [...current, value]})
  }
  const standard = useMemo(() => readStoreFilters(searchParams), [searchParams])
  const { brands:selectedMarcas, types:selectedTipos, sort:sortBy, stock, promos:soloPromociones, query:searchQuery } = standard
  const setParam = (key,value,replace=false) => setSearchParams(prev=>setStoreParam(prev,key,value),{replace})
  const setSortBy = value => setParam('orden',value==='featured'?null:value)
  const setSearchQuery = value => setParam('q', value.slice(0,160), true)
  const setStock = value => setParam('stock',value==='all'?null:value)
  const togglePromos = () => setSearchParams(prev=>soloPromociones?setStoreParam(setStoreParam(prev,'promos',null),'promo',null):setStoreParam(prev,'promos','1'))
  const toggleMarca = value => setSearchParams(prev=>toggleStoreParam(prev,'marca',value))
  const toggleTipo = value => setSearchParams(prev=>toggleStoreParam(prev,'concentracion',value))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const topRef = useRef(null)
  const mountRef = useRef(true)
  const sentinelRef = useRef(null)
  const filterDrawerRef = useRef(null)
  const profileRef = useRef(null)
  const profileRequested = searchParams.get('perfil') === '1'
  useEffect(() => {
    if (!profileRequested || !session) return
    const frame = requestAnimationFrame(()=>profileRef.current?.scrollIntoView({block:'center',behavior:'smooth'}))
    return ()=>cancelAnimationFrame(frame)
  }, [profileRequested,session?.user?.id])
  useEffect(() => {
    if (!drawerOpen) return
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    filterDrawerRef.current?.querySelector('button')?.focus()
    const keydown = e => {
      if (e.key === 'Escape') { setDrawerOpen(false); return }
      if (e.key !== 'Tab') return
      const nodes = [...(filterDrawerRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), summary') || [])].filter(el=>el.getClientRects().length)
      if (!nodes.length) return
      if (e.shiftKey && document.activeElement===nodes[0]) { e.preventDefault(); nodes.at(-1).focus() }
      else if (!e.shiftKey && document.activeElement===nodes.at(-1)) { e.preventDefault(); nodes[0].focus() }
    }
    document.addEventListener('keydown',keydown)
    const desktop=window.matchMedia('(min-width:1024px)')
    const closeOnDesktop=e=>{if(e.matches)setDrawerOpen(false)}
    desktop.addEventListener('change',closeOnDesktop)
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown',keydown); desktop.removeEventListener('change',closeOnDesktop); previous?.focus?.() }
  }, [drawerOpen])
  const requestedPromotion = searchParams.get('promo') || null
  const urlGenero = searchParams.get('genero') || null
  const urlTipo = searchParams.get('tipo') || null
  const urlColeccion = searchParams.get('coleccion') || null
  const coleccionData = urlColeccion ? coleccionById[urlColeccion] : null
  const discoveryPool = useMemo(() => {
    let pool = products.map(p => Array.isArray(p.acordes) ? p : {...p, acordes:acordesByProduct[p.id] || []})
    if (urlGenero) pool = pool.filter(p => p.genero === urlGenero)
    if (urlTipo) pool = pool.filter(p => p.categoria === urlTipo)
    if (coleccionData) pool = pool.filter(p => coleccionData.ids.includes(p.id))
    return pool
  }, [products,urlGenero,urlTipo,coleccionData])
  const basePool = discoveryPool
  const priceBounds = useMemo(() => {
    const prices = products.map(p => p.precioUSD).filter(v => v > 0)
    return [0, prices.length ? Math.ceil(Math.max(...prices)/5)*5 : 200]
  }, [products])
  const requestedRange = useMemo(()=>parsePriceRange(searchParams,priceBounds),[searchParams,priceBounds])
  const priceRange = [Math.min(priceBounds[1],requestedRange[0]),Math.min(priceBounds[1],requestedRange[1])]
  const isPriceFiltered = requestedRange[0] > priceBounds[0] || requestedRange[1] < priceBounds[1]
  function handlePriceChange(range) {
    setSearchParams(prev=>{
      const params = new URLSearchParams(prev)
      if (range[0] === priceBounds[0] && range[1] === priceBounds[1]) {
        params.delete('precioMin'); params.delete('precioMax')
      } else {
        params.set('precioMin',range[0]); params.set('precioMax',range[1])
      }
      return params
    },{replace:true})
  }
  const clearFilters = () => setSearchParams(prev=>clearStoreFilters(prev,Object.keys(FACETS)),{replace:true})
  const activeFilterCount = discoveryCount + selectedMarcas.length + selectedTipos.length + Number(sortBy!=='featured') + Number(!!urlGenero) + Number(!!urlTipo) + Number(!!urlColeccion) + Number(stock!=='all') + Number(soloPromociones) + Number(isPriceFiltered) + Number(!!searchQuery.trim())
  const hasFilters = activeFilterCount > 0
  const basicChips=[
    ...(urlGenero?[{key:'genero',label:urlGenero,onRemove:()=>setParam('genero',null)}]:[]),
    ...(urlTipo?[{key:'tipo',label:({arabes:'Árabes',disenador:'Diseñador',nicho:'Nicho'})[urlTipo]||urlTipo,onRemove:()=>setParam('tipo',null)}]:[]),
    ...(urlColeccion?[{key:'coleccion',label:coleccionData?.titulo||urlColeccion,onRemove:()=>setParam('coleccion',null)}]:[]),
    ...selectedMarcas.map(m=>({key:'marca:'+m,label:m,onRemove:()=>toggleMarca(m)})),
    ...selectedTipos.map(t=>({key:'concentracion:'+t,label:t,onRemove:()=>toggleTipo(t)})),
    ...(stock!=='all'?[{key:'stock',label:stock==='available'?'En existencia':'Agotados',onRemove:()=>setStock('all')}]:[]),
    ...(isPriceFiltered?[{key:'precio',label:'USD '+requestedRange[0]+'–'+requestedRange[1],onRemove:()=>handlePriceChange(priceBounds)}]:[]),
    ...(searchQuery.trim()?[{key:'query',label:searchQuery,onRemove:()=>setSearchQuery('')}]:[]),
    ...(soloPromociones?[{key:'promo',label:'En promoción',onRemove:()=>setSearchParams(prev=>setStoreParam(setStoreParam(prev,'promos',null),'promo',null))}]:[]),
    ...(sortBy!=='featured'?[{key:'sort',label:SORT_OPTIONS.find(opt=>opt.key===sortBy)?.label||sortBy,onRemove:()=>setSortBy('featured')}]:[]),
  ]
  const terms = useMemo(()=>norm(searchQuery.trim()).split(/\s+/).filter(Boolean),[searchQuery])
  const contextPool = useMemo(() => discoveryPool.filter(p => {
    if (selectedMarcas.length && !selectedMarcas.includes(p.house)) return false
    if (selectedTipos.length && !selectedTipos.includes(p.tipo)) return false
    if (!matchesStock(p,stock)) return false
    if (soloPromociones) {
      const promo=promotionForProduct(p,promotions)
      if (!promo || (requestedPromotion && promo.id!==requestedPromotion)) return false
    }
    if (isPriceFiltered && (!Number.isFinite(p.precioUSD) || p.precioUSD<=0 || p.precioUSD<requestedRange[0] || p.precioUSD>requestedRange[1])) return false
    return !terms.length || productMatchesQuery(terms,[
      norm(p.name),norm(p.house),norm(p.familia),norm(p.notasSalida),norm(p.notasCorazon),norm(p.notasFondo),norm(notesLookup[p.id]),
      norm(Array.isArray(p.acordes)?p.acordes.map(a=>a?.label||a).join(' '):''),
    ])
  }),[discoveryPool,selectedMarcas,selectedTipos,stock,soloPromociones,promotions,requestedPromotion,isPriceFiltered,requestedRange,terms])
  const filtered = useMemo(() => {
    let result=contextPool.filter(p=>matchesDiscovery(p,discovery,notesLookup[p.id]))
    if (!soloPromociones && !discovery.volumen.length) result=excludeVariantDuplicates(result)
    if(sortBy==='featured' && terms.length) result.sort((a,b)=>scoreProduct(terms,b.name,b.house)-scoreProduct(terms,a.name,a.house))
    if(sortBy==='name') result.sort((a,b)=>a.name.localeCompare(b.name))
    if(sortBy==='name-desc') result.sort((a,b)=>b.name.localeCompare(a.name))
    if(sortBy==='price-asc') result.sort((a,b)=>(a.precioUSD||9999)-(b.precioUSD||9999))
    if(sortBy==='price-desc') result.sort((a,b)=>(b.precioUSD||0)-(a.precioUSD||0))
    return result
  },[contextPool,discovery,soloPromociones,terms,sortBy])

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [filtered])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount(c => Math.min(c + PAGE_SIZE, filtered.length))
        }
      },
      { rootMargin: '300px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [filtered.length, visibleCount])

  useEffect(() => {
    if (mountRef.current) { mountRef.current = false; return }
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [urlGenero, urlTipo, urlColeccion])

  const LABEL_MAP   = { Masculino: 'Hombre', Femenino: 'Mujer', Unisex: 'Unisex' }
  const TIPO_MAP    = { arabes: 'Árabes', disenador: 'Diseñador', nicho: 'Nicho' }
  const sectionTitle = TIPO_MAP[urlTipo] && LABEL_MAP[urlGenero]
    ? ({ arabes: 'Fragancias árabes', disenador: 'Fragancias de diseñador', nicho: 'Fragancias de nicho' })[urlTipo] + ' ' + genderPhrase(urlGenero)
    : TIPO_MAP[urlTipo] || LABEL_MAP[urlGenero] || 'Fragancias'

  const panelProps = {pool:basePool,discoveryPool:contextPool,discovery,onToggleDiscovery:toggleDiscovery,selectedMarcas,toggleMarca,selectedTipos,toggleTipo,urlGenero,urlTipo,urlColeccion,setParam,priceRange,priceBounds,setPriceRange:handlePriceChange,stock,setStock,promos:soloPromociones,togglePromos,hasFilters,clearFilters,filterCount:activeFilterCount,resultCount:filtered.length}
  const activeChips=[...basicChips,...Object.entries(discovery).flatMap(([key,values])=>values.map(value=>({key:key+':'+value,label:key==='familia'?FAMILIES.find(f=>f[0]===value)?.[1]||value:key==='volumen'?value+' ml':value,onRemove:()=>toggleDiscovery(key,value)})))]

  const visibleProducts = filtered.slice(0, visibleCount)
  const hasMore = visibleCount < filtered.length

  const BANNER_GENERO = {
    'Masculino': '/BANNERTIENDAHOMBRE.webp',
    'Femenino':  '/BANNERTIENDAMUJER.webp',
    'Unisex':    '/BANNERTIENDAUNISEX.webp',
  }
  const BANNER_TIPO = {
    'arabes':    '/BANNERTIENDAARABE.webp',
    'disenador': '/BANNERTIENDADISENADOR.webp',
    'nicho':     '/BANNERTIENDANICHO.webp',
  }
  const bannerSrc = BANNER_TIPO[urlTipo] || BANNER_GENERO[urlGenero] || '/BANNERTIENDATODOS.webp'

  function selectMobileCategory({ genero, tipo }) {
    const params = new URLSearchParams(searchParams)
    params.delete('genero')
    params.delete('tipo')
    params.delete('coleccion')
    if (genero) params.set('genero', genero)
    if (tipo) params.set('tipo', tipo)
    navigate(params.size ? `/tienda?${params}` : '/tienda')
  }

  return (
    <>
      <div ref={topRef} className="tienda-page" style={{ background: C.bg, minHeight: '100dvh', paddingTop: 'calc(var(--bar-h, 0px) + var(--kiki-header-h, 76px))' }}>
        <div className="tienda-hero" style={{ position: 'relative', width: '100%', height: 'clamp(200px, 28vw, 360px)', overflow: 'hidden' }}>
          <img
            src={bannerSrc}
            alt=""
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
          />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(10,8,4,0.75) 0%, rgba(10,8,4,0.20) 50%, rgba(10,8,4,0.05) 100%)' }} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 'clamp(24px, 4vw, 48px)', gap: 8 }}>
            <h1 className="tienda-hero-title" style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 'clamp(36px, 6vw, 80px)', fontStyle: 'italic', fontWeight: 200, color: 'rgba(247,242,234,0.95)', letterSpacing: '-0.01em', margin: 0, lineHeight: 1 }}>
              {sectionTitle}
            </h1>
            <span className="tienda-hero-count" style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, fontWeight: 400, color: 'rgba(247,242,234,0.50)', letterSpacing: '0.25em', textTransform: 'uppercase' }}>
              {filtered.length} {filtered.length === 1 ? 'fragancia' : 'fragancias'}
            </span>
          </div>
        </div>
        <nav className="tienda-collection-tiles" aria-label="Explorar tipos de fragancias">
          {COLLECTION_TILES.map(collection => (
            <button key={collection.tipo} type="button" className={`tienda-collection-tile${urlTipo === collection.tipo ? ' active' : ''}`}
              aria-pressed={urlTipo === collection.tipo}
              onClick={() => selectMobileCategory({ genero: null, tipo: collection.tipo })}>
              <img src={collection.img} alt="" loading="lazy" />
              <span>{collection.label}</span>
            </button>
          ))}
        </nav>
        <nav className="tienda-mobile-categories tienda-mobile-only" aria-label="Explorar colecciones">
          {MOBILE_STORE_CATEGORIES.map(category => {
            const isActive = urlGenero === category.genero && urlTipo === category.tipo && !urlColeccion
            return (
              <button
                key={category.label}
                type="button"
                className={isActive ? 'active' : ''}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => selectMobileCategory(category)}
              >
                {category.label}
              </button>
            )
          })}
        </nav>
        <div style={{ maxWidth: 1440, margin: '0 auto' }}>
          <div className="tienda-layout">

            {/* === SIDEBAR DESKTOP === */}
            <aside className="tienda-sidebar-desktop">
              <CatalogFilterPanel {...panelProps} />
            </aside>

            {/* === CONTENIDO PRINCIPAL === */}
            <div className="tienda-main">

              <div className="tienda-main-pad">
                <CatalogToolbar query={searchQuery} setQuery={setSearchQuery} sort={sortBy} setSort={setSortBy} count={filtered.length} activeCount={activeFilterCount} onOpen={()=>setDrawerOpen(true)} stock={stock} setStock={setStock} promos={soloPromociones} togglePromos={togglePromos} discovery={discovery} onToggleDiscovery={toggleDiscovery}/>
                <div className="kf-catalog-help">{soloPromociones&&<span>Combos seleccionados con pago en divisas</span>}<Link to="/promociones">Ver promociones</Link><a href="https://wa.me/584149112002?text=Hola%2C%20me%20gustar%C3%ADa%20asesor%C3%ADa%20para%20elegir%20una%20fragancia" target="_blank" rel="noopener noreferrer">Asesoría por WhatsApp</a></div>
              </div>

              {/* Banner colección activa */}
              {coleccionData && (
                <div className="tienda-coleccion-banner tienda-pad">
                  <span>{coleccionData.emoji} {coleccionData.titulo}</span>
                  <a href="/tienda" onClick={e => { e.preventDefault(); navigate('/tienda') }}>
                    Ver toda la tienda ×
                  </a>
                </div>
              )}

              <div ref={profileRef} id="perfil-olfativo" className="tienda-main-pad">
                {hasFilters && <div className="kf-discovery-chips kf-store-active" aria-label="Filtros activos">
                  {activeChips.map(chip=><button type="button" key={chip.key} aria-label={'Quitar '+chip.label} onClick={chip.onRemove}>{chip.label} ×</button>)}
                  <button type="button" onClick={clearFilters}>Limpiar todo</button>
                </div>}
                <DiscoverySelection showChips={false} key={session?.user?.id || 'guest'} filters={discovery} onToggle={toggleDiscovery} onApply={applyDiscovery} session={session} />
                <SaveSearch key={session?.user?.id || 'guest'} session={session} query={searchParams.toString()} />
                <Link to="/descubre" className="kfg-entry"><img src="/hero/ocasion-diario-mobile.webp" alt="" loading="lazy"/><span><strong>Descubre tu próxima fragancia</strong><small>Recomendaciones según tus gustos y presupuesto</small></span><b aria-hidden="true">›</b></Link>
              </div>

              <div className="tienda-main-pad" style={compareActive?{position:"sticky",top:"calc(var(--bar-h,0px) + var(--kiki-header-h,76px))",zIndex:15,background:C.bg}:undefined}><CompareToolbar active={compareActive} setActive={setCompareActive} ids={compareIds} products={products} clear={()=>setCompareIds([])} onRemove={toggleComparison}/></div>

              {!hasFilters&&!compareActive&&!searchQuery&&!urlGenero&&!urlTipo&&!urlColeccion&&<div className="tienda-main-pad"><PersonalDiscovery limit={4}/></div>}
              {/* Grid de productos */}
              <div className="tienda-products-stage tienda-main-pad" style={{ paddingBottom: 80 }}>
                {filtered.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '80px 20px' }}>
                    <p style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 26, color: 'var(--ink-mute)', fontStyle: 'italic', marginBottom: 8 }}>
                      {soloPromociones && promotions.length === 0 ? 'No hay promociones activas por ahora' : soloPromociones ? 'No hay perfumes de promoción con estos filtros' : 'No encontramos esa fragancia'}
                    </p>
                    <p style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 13, color: 'var(--ink-faint)', marginBottom: 28 }}>
                      {soloPromociones && promotions.length === 0 ? 'En este momento no hay ofertas vigentes publicadas. Puedes seguir explorando todos nuestros perfumes.' : 'Intenta con otros filtros'}
                    </p>
                    <button
                      onClick={clearFilters}
                      style={{
                        fontFamily: "'KikiGotham', sans-serif", fontSize: 11,
                        letterSpacing: '0.15em', textTransform: 'uppercase',
                        color: 'var(--gold)', background: 'none',
                        border: '1px solid rgba(var(--gold-rgb),0.35)', padding: '10px 20px', cursor: 'pointer',
                      }}
                    >
                      Ver todas
                    </button>
                  </div>
                ) : (
                  <>
                    <GridBoundary>
                      <div className="vitrina-grid vitrina-grid--mobile-preview">
                        {visibleProducts.map((product, index) => (
                          <div
                            key={product.id}
                            style={{
                              animation: 'vitrina-fadein 0.35s ease both',
                              animationDelay: `${Math.min(index * 0.03, 0.18)}s`,
                            }}
                          >
                            <VitrinaCard
                              modernPreview
                              product={product}
                              promotion={promotionForProduct(product, promotions)}
                              ribbon={null}
                              ribbonVariant={
                                null
                              }
                            />
                            {compareActive&&<CompareToggle product={product} selected={compareIds.includes(String(product.id))} disabled={compareIds.length>=COMPARE_LIMIT} onToggle={toggleComparison}/>}
                          </div>
                        ))}
                      </div>
                    </GridBoundary>

                    {hasMore && <div ref={sentinelRef} style={{ height: 1, marginTop: 40 }} />}

                    {hasMore && (
                      <div style={{ textAlign: 'center', padding: '32px 0', opacity: 0.4 }}>
                        <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                          Cargando más…
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />

      {drawerOpen&&createPortal(<>
        <div className="kf-filter-shade" aria-hidden="true" onClick={()=>setDrawerOpen(false)}/>
        <section className="kf-filter-sheet" ref={filterDrawerRef} role="dialog" aria-modal="true" aria-labelledby="kf-filter-sheet-title">
          <div className="kf-filter-sheet-handle" aria-hidden="true"/>
          <header className="kf-filter-sheet-heading"><div><h2 id="kf-filter-sheet-title">Filtros</h2><p>{activeFilterCount?activeFilterCount+' seleccionados':'Personaliza tu búsqueda'}</p></div><button type="button" className="kf-filter-close" aria-label="Cerrar filtros" onClick={()=>setDrawerOpen(false)}><CatalogIcon name="close" size={21}/></button></header>
          <div className="kf-filter-sheet-scroll"><CatalogFilterPanel {...panelProps} mobile/></div>
          <footer className="kf-filter-sheet-footer">
            <button type="button" className="kf-filter-reset" disabled={!hasFilters} onClick={clearFilters}>Limpiar todo</button>
            <button type="button" className="kf-filter-show-results" onClick={()=>setDrawerOpen(false)}>Ver {filtered.length} {filtered.length===1?'fragancia':'fragancias'}</button>
          </footer>
        </section>
      </>,document.body)}
    </>
  )
}
