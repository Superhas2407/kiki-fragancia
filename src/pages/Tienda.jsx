import { useState, useMemo, useEffect, useRef, Component, useTransition, startTransition } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import Footer from '../components/Footer'
import { useIndexProducts } from '../context/SanityProductsContext'
import VitrinaCard from '../components/VitrinaCard'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { COLECCIONES, coleccionById } from '../data/colecciones'
import { notesLookup } from '../data/notes-lookup'
import { norm, productMatchesQuery, scoreProduct } from '../lib/search'
import { excludeVariantDuplicates } from '../lib/variants'
import { promotionForProduct } from '../data/store-promotions'
import { usePromotions } from '../context/PromotionsContext'
import { readDiscovery, writeDiscovery, matchesDiscovery, FACETS, normalizeDiscovery } from '../lib/discovery'
import { DiscoveryFilters, DiscoverySelection } from '../components/DiscoveryFilters'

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

const SORT_OPTIONS = [
  { label: 'Destacados',    key: 'featured'   },
  { label: 'Nombre A – Z',  key: 'name'       },
  { label: 'Nombre Z – A',  key: 'name-desc'  },
  { label: 'Precio: menor', key: 'price-asc'  },
  { label: 'Precio: mayor', key: 'price-desc' },
]

const FilterIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="4" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="11" y1="18" x2="13" y2="18"/>
  </svg>
)
const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
)
const CloseIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)
const ChevronIcon = ({ open }) => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
    style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
)

function GoldCheckbox({ label, checked, onToggle, count }) {
  return (
    <button
      onClick={onToggle}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        background: 'none', border: 'none', cursor: 'pointer',
        padding: '8px 0', width: '100%', textAlign: 'left',
      }}
    >
      <span style={{
        width: 15, height: 15, flexShrink: 0,
        border: checked ? '1px solid var(--gold)' : '1px solid var(--line)',
        background: checked ? 'var(--gold)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.18s, border-color 0.18s',
      }}>
        {checked && (
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#0A0A0A" strokeWidth="3.5" strokeLinecap="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        )}
      </span>
      <span style={{
        fontFamily: "'KikiGotham', sans-serif", fontSize: 13, fontWeight: checked ? 400 : 300,
        color: checked ? 'var(--ink)' : 'var(--ink-mute)',
        letterSpacing: '0.03em', flex: 1, transition: 'color 0.18s',
      }}>
        {label}
      </span>
      {count !== undefined && (
        <span style={{
          fontFamily: "'KikiGotham', sans-serif", fontSize: 11,
          color: checked ? 'var(--gold)' : 'var(--ink-faint)', transition: 'color 0.18s',
        }}>
          {count}
        </span>
      )}
    </button>
  )
}

const TIPO_OPTIONS = [
  { label: 'EDP',              value: 'Eau de Parfum'     },
  { label: 'EDT',              value: 'Eau de Toilette'   },
  { label: 'Parfum',           value: 'Parfum'            },
  { label: 'Elixir',           value: 'Elixir'            },
  { label: 'Extrait de Parfum',value: 'Extrait de Parfum' },
  { label: 'EDC',              value: 'Eau de Cologne'    },
]

const GENERO_OPTIONS = [
  { key: null,        label: 'Todos' },
  { key: 'Masculino', label: 'Hombre' },
  { key: 'Femenino',  label: 'Mujer' },
  { key: 'Unisex',    label: 'Unisex' },
]

const CATEGORIA_OPTIONS = [
  { key: 'arabes',    label: 'Árabes' },
  { key: 'disenador', label: 'Diseñador' },
  { key: 'nicho',     label: 'Nicho' },
]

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

function SidebarSection({ title, open, onToggle, children }) {
  return (
    <div style={{ borderBottom: '1px solid var(--line2)' }}>
      <button
        onClick={onToggle}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', background: 'none', border: 'none', cursor: 'pointer',
          padding: '16px 0', color: 'var(--ink)',
        }}
      >
        <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
          {title}
        </span>
        <ChevronIcon open={open} />
      </button>
      {open && <div style={{ paddingBottom: 16 }}>{children}</div>}
    </div>
  )
}

function PriceRangeSlider({ min, max, value, onChange, step = 5 }) {
  const [lo, hi] = value
  const pct = v => ((v - min) / (max - min)) * 100

  return (
    <div style={{ paddingBottom: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: "'KikiGotham', sans-serif", fontSize: 11, letterSpacing: '0.04em', color: 'var(--ink-mute)', marginBottom: 14 }}>
        <span>${lo}</span>
        <span>${hi}{hi >= max ? '+' : ''}</span>
      </div>
      <div className="price-slider-track-wrap">
        <div className="price-slider-track" />
        <div
          className="price-slider-fill"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
        />
        <input
          type="range" min={min} max={max} step={step} value={lo}
          className="price-slider-input"
          onChange={e => onChange([Math.min(Number(e.target.value), hi - step), hi])}
        />
        <input
          type="range" min={min} max={max} step={step} value={hi}
          className="price-slider-input"
          onChange={e => onChange([lo, Math.max(Number(e.target.value), lo + step)])}
        />
      </div>
    </div>
  )
}

function DesktopSidebar({ discoveryProps, urlGenero, urlTipo, urlColeccion, navigate, selectedMarcas, toggleMarca, selectedTipos, toggleTipo, hasFilters, clearFilters, basePool, priceRange, setPriceRange, priceBounds, isAdmin, soloAgotados, setSoloAgotados }) {
  const [open, setOpen] = useState({ genero: true, categoria: true, concentracion: false, precio: true, marca: false, ocasion: false, estado: true })
  const toggle = k => setOpen(s => ({ ...s, [k]: !s[k] }))

  const marcas = useMemo(() => [...new Set(basePool.map(p => p.house))].sort(), [basePool])

  function navGenero(key) {
    const p = new URLSearchParams()
    if (urlTipo) p.set('tipo', urlTipo)
    if (key) p.set('genero', key)
    if (urlColeccion) p.set('coleccion', urlColeccion)
    navigate(p.toString() ? `/tienda?${p}` : '/tienda')
  }

  function navCategoria(key) {
    const p = new URLSearchParams()
    if (urlTipo !== key) p.set('tipo', key)
    if (urlGenero) p.set('genero', urlGenero)
    if (urlColeccion) p.set('coleccion', urlColeccion)
    navigate(p.toString() ? `/tienda?${p}` : '/tienda')
  }

  return (
    <div className="tienda-sidebar-filters">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: 16, marginBottom: 4, borderBottom: '1px solid var(--line2)' }}>
        <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 18, fontWeight: 200, fontStyle: 'italic', letterSpacing: '0.04em', color: 'var(--ink)' }}>
          Filtrar
        </span>
        {hasFilters && (
          <button onClick={clearFilters} style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--gold)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            Limpiar
          </button>
        )}
      </div>

      {/* Género */}
      <SidebarSection title="Género" open={open.genero} onToggle={() => toggle('genero')}>
        {GENERO_OPTIONS.map(({ key, label }) => {
          const active = urlGenero === key
          return (
            <button
              key={label}
              onClick={() => navGenero(key)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'none', border: 'none', cursor: 'pointer', padding: '8px 0' }}
            >
              <span style={{
                width: 7, height: 7, borderRadius: '50%', flexShrink: 0, transition: 'all 0.18s',
                background: active ? 'var(--gold)' : 'transparent',
                border: `1px solid ${active ? 'var(--gold)' : 'var(--line)'}`,
                boxShadow: active ? '0 0 0 2px rgba(var(--gold-rgb),0.18)' : 'none',
              }} />
              <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 13, fontWeight: active ? 400 : 300, color: active ? 'var(--ink)' : 'var(--ink-mute)', letterSpacing: '0.03em', transition: 'color 0.18s' }}>
                {label}
              </span>
            </button>
          )
        })}
      </SidebarSection>

      {/* Categoría */}
      <SidebarSection title="Categoría" open={open.categoria} onToggle={() => toggle('categoria')}>
        {CATEGORIA_OPTIONS.map(({ key, label }) => (
          <GoldCheckbox
            key={key}
            label={label}
            checked={urlTipo === key}
            onToggle={() => navCategoria(key)}
            count={basePool.filter(p => p.categoria === key).length}
          />
        ))}
      </SidebarSection>

      {/* Estado — solo admin */}
      {isAdmin && (
        <SidebarSection title="Estado" open={open.estado} onToggle={() => toggle('estado')}>
          <GoldCheckbox
            label="Solo agotados"
            checked={soloAgotados}
            onToggle={() => setSoloAgotados(v => !v)}
            count={basePool.filter(p => p.agotado).length}
          />
        </SidebarSection>
      )}
      {/* Concentración */}
      <SidebarSection title="Concentración" open={open.concentracion} onToggle={() => toggle('concentracion')}>
        {TIPO_OPTIONS.filter(opt => basePool.some(p => p.tipo === opt.value)).map(opt => (
          <GoldCheckbox
            key={opt.value}
            label={opt.label}
            checked={selectedTipos.includes(opt.value)}
            onToggle={() => toggleTipo(opt.value)}
            count={basePool.filter(p => p.tipo === opt.value).length}
          />
        ))}
      </SidebarSection>

      {/* Por ocasión */}
      <SidebarSection title="Por ocasión" open={open.ocasion} onToggle={() => toggle('ocasion')}>
        <select
          value={urlColeccion || ''}
          onChange={e => {
            const p = new URLSearchParams()
            if (urlTipo) p.set('tipo', urlTipo)
            if (urlGenero) p.set('genero', urlGenero)
            if (e.target.value) p.set('coleccion', e.target.value)
            navigate(p.toString() ? `/tienda?${p}` : '/tienda')
          }}
          style={{
            width: '100%',
            fontFamily: "'KikiGotham', sans-serif", fontSize: 11, fontWeight: 300,
            color: urlColeccion ? 'var(--ink)' : 'var(--ink-mute)',
            background: 'var(--raised)', border: '1px solid var(--line)',
            padding: '8px 10px', cursor: 'pointer', outline: 'none',
          }}
        >
          <option value="">Todas las ocasiones</option>
          {COLECCIONES.map(col => (
            <option key={col.key} value={col.key}>{col.emoji} {col.titulo}</option>
          ))}
        </select>
      </SidebarSection>

      {/* Precio */}
      {priceBounds[0] < priceBounds[1] && (
        <SidebarSection title="Precio" open={open.precio} onToggle={() => toggle('precio')}>
          <PriceRangeSlider
            min={priceBounds[0]} max={priceBounds[1]}
            value={priceRange}
            onChange={setPriceRange}
          />
        </SidebarSection>
      )}

      <DiscoveryFilters {...discoveryProps} />

      {/* Marca */}
      <SidebarSection title="Marca" open={open.marca} onToggle={() => toggle('marca')}>
        {marcas.map(m => (
          <GoldCheckbox
            key={m}
            label={m}
            checked={selectedMarcas.includes(m)}
            onToggle={() => toggleMarca(m)}
            count={basePool.filter(p => p.house === m).length}
          />
        ))}
      </SidebarSection>
    </div>
  )
}

function FilterPanel({ discoveryProps, sortBy, setSortBy, selectedMarcas, toggleMarca, selectedTipos, toggleTipo, hasFilters, clearFilters, productPool, urlTipo, urlGenero, navigate, urlColeccion, priceRange, setPriceRange, priceBounds, isAdmin, soloAgotados, setSoloAgotados }) {
  const marcas = useMemo(() => {
    const set = new Set(productPool.map(p => p.house))
    return [...set].sort()
  }, [productPool])

  function countFor(house) {
    return productPool.filter(p => p.house === house).length
  }

  function countForTipo(tipo) {
    return productPool.filter(p => p.tipo === tipo).length
  }

  function navGenero(key) {
    const p = new URLSearchParams()
    if (urlTipo) p.set('tipo', urlTipo)
    if (key) p.set('genero', key)
    if (urlColeccion) p.set('coleccion', urlColeccion)
    navigate(p.toString() ? `/tienda?${p}` : '/tienda')
  }

  function RadioItem({ label, value }) {
    const active = sortBy === value
    return (
      <button
        onClick={() => startTransition(() => setSortBy(value))}
        style={{
          display: 'flex', alignItems: 'center', gap: 12,
          background: 'none', border: 'none', cursor: 'pointer',
          padding: '6px 0', width: '100%', textAlign: 'left',
        }}
      >
        <span style={{
          width: 15, height: 15, flexShrink: 0,
          border: active ? '1px solid var(--gold)' : '1px solid var(--line)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'border-color 0.18s',
        }}>
          {active && <span style={{ width: 6, height: 6, background: 'var(--gold)' }}/>}
        </span>
        <span style={{
          fontFamily: "'KikiGotham', sans-serif", fontSize: 12, fontWeight: active ? 400 : 300,
          color: active ? 'var(--ink)' : 'var(--ink-mute)', transition: 'color 0.18s',
        }}>
          {label}
        </span>
      </button>
    )
  }

  const sectionLabel = (text) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
      <span style={{ width: 18, height: 1, background: 'var(--gold)', flexShrink: 0 }}/>
      <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--gold)' }}>
        {text}
      </span>
    </div>
  )

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{
          fontFamily: "'KikiGotham', sans-serif", fontSize: 22,
          fontWeight: 300, color: 'var(--ink)', fontStyle: 'italic', margin: 0,
        }}>
          Filtrar
        </h2>
        {hasFilters && (
          <button onClick={clearFilters} style={{
            fontFamily: "'KikiGotham', sans-serif", fontSize: 9,
            letterSpacing: '0.15em', textTransform: 'uppercase',
            color: 'var(--gold)', background: 'none', border: 'none', cursor: 'pointer', padding: 0,
          }}>
            Limpiar
          </button>
        )}
      </div>

      {/* Género — solo en mobile drawer */}
      <div style={{ marginBottom: 24 }}>
        {sectionLabel('Género')}
        {GENERO_OPTIONS.map(({ key, label }) => {
          const active = urlGenero === key
          return (
            <button key={label} onClick={() => navGenero(key)}
              style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', background: 'none', border: 'none', cursor: 'pointer', padding: '8px 0' }}>
              <span style={{
                width: 7, height: 7, borderRadius: '50%', flexShrink: 0, transition: 'all 0.18s',
                background: active ? 'var(--gold)' : 'transparent',
                border: `1px solid ${active ? 'var(--gold)' : 'var(--line)'}`,
              }} />
              <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 13, fontWeight: active ? 400 : 300, color: active ? 'var(--ink)' : 'var(--ink-mute)', letterSpacing: '0.03em' }}>
                {label}
              </span>
            </button>
          )
        })}
      </div>

      <div style={{ borderTop: '1px solid var(--line2)', paddingTop: 20, marginBottom: 0 }}>
        {sectionLabel('Ordenar')}
        {SORT_OPTIONS.map(opt => <RadioItem key={opt.key} label={opt.label} value={opt.key}/>)}
      </div>

      <div style={{ paddingTop: 24, marginTop: 24, borderTop: '1px solid var(--line2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <span style={{ width: 18, height: 1, background: 'var(--gold)', flexShrink: 0 }}/>
          <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--gold)' }}>
            Por ocasión
          </span>
        </div>
        <select
          value={urlColeccion || ''}
          onChange={e => {
            const p = new URLSearchParams()
            if (urlTipo) p.set('tipo', urlTipo)
            if (urlGenero) p.set('genero', urlGenero)
            if (e.target.value) p.set('coleccion', e.target.value)
            navigate(p.toString() ? `/tienda?${p}` : '/tienda')
          }}
          style={{
            width: '100%',
            fontFamily: "'KikiGotham', sans-serif", fontSize: 12, fontWeight: 300,
            color: urlColeccion ? 'var(--ink)' : 'var(--ink-mute)',
            background: 'var(--raised)', border: '1px solid var(--line)',
            padding: '9px 12px', cursor: 'pointer', outline: 'none',
            letterSpacing: '0.03em',
          }}
        >
          <option value="">Todas las ocasiones</option>
          {COLECCIONES.map(col => (
            <option key={col.key} value={col.key}>{col.emoji} {col.titulo}</option>
          ))}
        </select>
      </div>

      <div style={{ paddingTop: 24, marginTop: 24, borderTop: '1px solid var(--line2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ width: 18, height: 1, background: 'var(--gold)', flexShrink: 0 }}/>
          <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--gold)' }}>
            Categoría
          </span>
        </div>
        {[
          { key: 'arabes',    label: 'Árabes' },
          { key: 'nicho',     label: 'Nicho' },
          { key: 'disenador', label: 'Diseñador' },
        ].map(({ key, label }) => (
          <GoldCheckbox
            key={key}
            label={label}
            checked={urlTipo === key}
            onToggle={() => {
              const p = new URLSearchParams()
              if (urlTipo !== key) p.set('tipo', key)
              if (urlGenero) p.set('genero', urlGenero)
              if (urlColeccion) p.set('coleccion', urlColeccion)
              navigate(p.toString() ? `/tienda?${p}` : '/tienda')
            }}
            count={productPool.filter(p => p.categoria === key).length}
          />
        ))}
      </div>

      {isAdmin && (
        <div style={{ paddingTop: 24, marginTop: 24, borderTop: '1px solid var(--line2)' }}>
          {sectionLabel('Estado')}
          <GoldCheckbox
            label="Solo agotados"
            checked={soloAgotados}
            onToggle={() => setSoloAgotados(v => !v)}
            count={productPool.filter(p => p.agotado).length}
          />
        </div>
      )}
      <div style={{ paddingTop: 24, marginTop: 24, borderTop: '1px solid var(--line2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ width: 18, height: 1, background: 'var(--gold)', flexShrink: 0 }}/>
          <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--gold)' }}>
            Concentración
          </span>
        </div>
        {TIPO_OPTIONS.filter(opt => countForTipo(opt.value) > 0).map(opt => (
          <GoldCheckbox
            key={opt.value}
            label={opt.label}
            checked={selectedTipos.includes(opt.value)}
            onToggle={() => toggleTipo(opt.value)}
            count={countForTipo(opt.value)}
          />
        ))}
      </div>

      {priceBounds[0] < priceBounds[1] && (
        <div style={{ paddingTop: 24, marginTop: 24, borderTop: '1px solid var(--line2)' }}>
          {sectionLabel('Precio')}
          <PriceRangeSlider
            min={priceBounds[0]} max={priceBounds[1]}
            value={priceRange}
            onChange={setPriceRange}
          />
        </div>
      )}

      <DiscoveryFilters {...discoveryProps} />
      <div style={{ paddingTop: 24, marginTop: 24, borderTop: '1px solid var(--line2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ width: 18, height: 1, background: 'var(--gold)', flexShrink: 0 }}/>
          <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.28em', textTransform: 'uppercase', color: 'var(--gold)' }}>
            Marca
          </span>
        </div>
        {marcas.map(m => (
          <GoldCheckbox
            key={m}
            label={m}
            checked={selectedMarcas.includes(m)}
            onToggle={() => toggleMarca(m)}
            count={countFor(m)}
          />
        ))}
      </div>
    </div>
  )
}

export default function Tienda() {
  const products = useIndexProducts()
  const { theme } = useTheme()
  const promotions = usePromotions()
  const { session } = useAuth()
  const isAdmin = !!session
  // Tienda tiene su propia paleta hardcodeada en JS (no los tokens --bg/--ink de
  // index.css) — antes solo contemplaba dark/warm vía un ternario binario, así que
  // el tema 'halloween' (admin-only, ver ThemeContext.jsx) caía siempre a warm por
  // no ser 'dark'. Ahora es un lookup por los 3 valores posibles de theme.
  const TIENDA_PALETTES = {
    dark: {
      bg: '#0A0A0A', bg2: '#0E0C08', ink: '#F7F2EA',
      inkMute: 'rgba(247,242,234,0.5)', inkFaint: 'rgba(247,242,234,0.3)',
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
  const [, startTransition] = useTransition()
  const [sortBy, setSortBy]           = useState('featured')
  const [selectedMarcas, setSelectedMarcas] = useState([])
  const [selectedTipos, setSelectedTipos]   = useState([])
  const [soloAgotados, setSoloAgotados]     = useState(false)
  const [soloPromociones, setSoloPromociones] = useState(() => searchParams.get('promos') === '1')
  const [drawerOpen, setDrawerOpen]   = useState(false)
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '')
  const [priceRange, setPriceRange]   = useState(() => {
    const lo = parseInt(searchParams.get('precioMin'))
    const hi = parseInt(searchParams.get('precioMax'))
    return (lo >= 0 && hi > 0) ? [lo, hi] : [0, 9999]
  })
  const [searchFocused, setSearchFocused] = useState(false)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const topRef    = useRef(null)
  const mountRef  = useRef(true)
  const sentinelRef = useRef(null)

  const requestedPromotion = searchParams.get('promo') || null
  const urlGenero     = searchParams.get('genero')     || null
  const urlTipo       = searchParams.get('tipo')       || null
  const urlColeccion  = searchParams.get('coleccion')  || null
  const coleccionData = urlColeccion ? coleccionById[urlColeccion] : null

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '')
  }, [searchParams.get('q')])

  // A click on the homepage promotion banner updates the URL. Keep the
  // selected promotion filter in sync even when React reuses this route.
  useEffect(() => {
    setSoloPromociones(searchParams.get('promos') === '1')
  }, [searchParams.get('promos')])

  useEffect(() => {
    setSelectedMarcas([])
    setSelectedTipos([])
    setPriceRange([0, 9999])
  }, [urlGenero, urlTipo])

  const toggleMarca = v => startTransition(() => setSelectedMarcas(p => p.includes(v) ? p.filter(x => x !== v) : [...p, v]))
  const toggleTipo  = v => startTransition(() => setSelectedTipos(p  => p.filter(x => x !== v).concat(p.includes(v) ? [] : [v])))

  const discoveryPool = useMemo(() => {
    let pool = products
    if (urlGenero)     pool = pool.filter(p => p.genero === urlGenero)
    if (urlTipo)       pool = pool.filter(p => p.categoria === urlTipo)
    if (coleccionData) pool = pool.filter(p => coleccionData.ids.includes(p.id))
    return pool
  }, [products, urlGenero, urlTipo, coleccionData])
  // Selecting a volume must expose the actual matching presentation.
  const basePool = useMemo(() => soloPromociones || discovery.volumen.length ? discoveryPool : excludeVariantDuplicates(discoveryPool), [discoveryPool, soloPromociones, discovery.volumen.length])

  const priceBounds = useMemo(() => {
    const prices = basePool.map(p => p.precioUSD).filter(v => v > 0)
    if (!prices.length) return [0, 200]
    return [Math.floor(Math.min(...prices) / 5) * 5, Math.ceil(Math.max(...prices) / 5) * 5]
  }, [basePool])

  useEffect(() => {
    const lo = parseInt(searchParams.get('precioMin'))
    const hi = parseInt(searchParams.get('precioMax'))
    if (lo >= 0 && hi > 0 && lo >= priceBounds[0] && hi <= priceBounds[1]) {
      setPriceRange([lo, hi])
    } else {
      setPriceRange(priceBounds)
    }
  }, [priceBounds[0], priceBounds[1]])

  function handlePriceChange(newRange) {
    setPriceRange(newRange)
    const params = new URLSearchParams(searchParams)
    if (newRange[0] === priceBounds[0] && newRange[1] === priceBounds[1]) {
      params.delete('precioMin')
      params.delete('precioMax')
    } else {
      params.set('precioMin', newRange[0])
      params.set('precioMax', newRange[1])
    }
    setSearchParams(params, { replace: true })
  }

  const isPriceFiltered = priceRange[0] > priceBounds[0] || priceRange[1] < priceBounds[1]
  const hasFilters = discoveryCount > 0 || selectedMarcas.length > 0 || selectedTipos.length > 0 || sortBy !== 'featured' || isPriceFiltered || soloAgotados || soloPromociones
  const clearFilters = () => {
    setSortBy('featured'); setSelectedMarcas([]); setSelectedTipos([]); setSoloAgotados(false); setSoloPromociones(false)
    setPriceRange(priceBounds)
    const params = new URLSearchParams(searchParams)
    params.delete('precioMin'); params.delete('precioMax'); params.delete('promos'); params.delete('promo')
    Object.keys(FACETS).forEach(key => params.delete(key))
    setSearchParams(params, { replace: true })
  }
  const activeFilterCount = discoveryCount + selectedMarcas.length + selectedTipos.length + (sortBy !== 'featured' ? 1 : 0) + (urlTipo ? 1 : 0) + (urlColeccion ? 1 : 0) + (soloAgotados ? 1 : 0) + (soloPromociones ? 1 : 0)

  const filtered = useMemo(() => {
    let result = basePool.filter(p => matchesDiscovery(p, discovery, notesLookup[p.id]))
    if (selectedMarcas.length) result = result.filter(p => selectedMarcas.includes(p.house))
    if (selectedTipos.length)  result = result.filter(p => selectedTipos.includes(p.tipo))
    if (isAdmin && soloAgotados) result = result.filter(p => p.agotado)
    if (soloPromociones) result = result.filter(p => {
      const promotion = promotionForProduct(p, promotions)
      return !!promotion && (!requestedPromotion || promotion.id === requestedPromotion)
    })
    if (isPriceFiltered) result = result.filter(p => (p.precioUSD || 0) >= priceRange[0] && (p.precioUSD || 0) <= priceRange[1])
    if (searchQuery.trim()) {
      const terms = norm(searchQuery.trim()).split(/\s+/).filter(Boolean)
      result = result.filter(p => productMatchesQuery(terms, [
        norm(p.name),
        norm(p.house),
        norm(p.familia),
        norm(p.notasSalida), norm(p.notasCorazon), norm(p.notasFondo),
        norm(notesLookup[p.id]),
        norm(Array.isArray(p.acordes) ? p.acordes.map(a => a?.label || a).join(' ') : ''),
      ]))
      if (sortBy === 'featured') {
        result.sort((a, b) => scoreProduct(terms, b.name, b.house) - scoreProduct(terms, a.name, a.house))
      }
    }
    if (sortBy === 'name')       result.sort((a, b) => a.name.localeCompare(b.name))
    if (sortBy === 'name-desc')  result.sort((a, b) => b.name.localeCompare(a.name))
    if (sortBy === 'price-asc')  result.sort((a, b) => (a.precioUSD || 9999) - (b.precioUSD || 9999))
    if (sortBy === 'price-desc') result.sort((a, b) => (b.precioUSD || 0) - (a.precioUSD || 0))
    return result
  }, [basePool, discovery, selectedMarcas, selectedTipos, soloAgotados, soloPromociones, requestedPromotion, promotions, isAdmin, searchQuery, sortBy, priceRange, priceBounds])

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
  }, [sortBy, selectedMarcas, searchQuery, urlGenero])

  const LABEL_MAP   = { Masculino: 'Hombre', Femenino: 'Mujer', Unisex: 'Unisex' }
  const TIPO_MAP    = { arabes: 'Árabes', disenador: 'Diseñador', nicho: 'Nicho' }
  const sectionTitle = [
    urlTipo   ? TIPO_MAP[urlTipo]     : null,
    urlGenero ? LABEL_MAP[urlGenero]  : null,
  ].filter(Boolean).join(' · ') || 'Fragancias'

  const discoveryProps = { pool: discoveryPool, filters: discovery, onToggle: toggleDiscovery }
  const filterProps = { discoveryProps, sortBy, setSortBy, selectedMarcas, toggleMarca, selectedTipos, toggleTipo, hasFilters, clearFilters, productPool: basePool, urlTipo, urlGenero, navigate, urlColeccion, priceRange, setPriceRange: handlePriceChange, priceBounds, isAdmin, soloAgotados, setSoloAgotados }
  const sidebarProps = { discoveryProps, urlGenero, urlTipo, urlColeccion, navigate, selectedMarcas, toggleMarca, selectedTipos, toggleTipo, hasFilters, clearFilters, basePool, priceRange, setPriceRange: handlePriceChange, priceBounds, isAdmin, soloAgotados, setSoloAgotados }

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
              <DesktopSidebar {...sidebarProps} />
            </aside>

            {/* === CONTENIDO PRINCIPAL === */}
            <div className="tienda-main">

              {/* Barra superior — desktop */}
              <div className="tienda-topbar-desktop tienda-main-pad">
                <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 12, color: 'var(--ink-mute)', letterSpacing: '0.05em' }}>
                  {filtered.length} {filtered.length === 1 ? 'fragancia' : 'fragancias'}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 9, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--ink-faint)' }}>
                    Ordenar
                  </span>
                  <select
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value)}
                    style={{
                      fontFamily: "'KikiGotham', sans-serif", fontSize: 11, fontWeight: 300,
                      color: 'var(--ink)', background: 'var(--raised)',
                      border: '1px solid var(--line)', padding: '6px 10px',
                      cursor: 'pointer', outline: 'none', letterSpacing: '0.03em',
                    }}
                  >
                    {SORT_OPTIONS.map(opt => <option key={opt.key} value={opt.key}>{opt.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Barra Filtrar | Ordenar — mobile */}
              <div className="tienda-mobile-bar tienda-mobile-only">
                <button
                  className="tienda-mobile-bar-btn"
                  onClick={() => setDrawerOpen(true)}
                >
                  <FilterIcon />
                  <span>Filtrar</span>
                  {activeFilterCount > 0 && (
                    <span className="tienda-mobile-bar-badge">{activeFilterCount}</span>
                  )}
                </button>
                <div className="tienda-mobile-bar-sep" />
                <div className="tienda-mobile-bar-sort">
                  <span className="tienda-mobile-bar-sort-label">Ordenar</span>
                  <ChevronIcon open={false} />
                  <select
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value)}
                    className="tienda-mobile-bar-sort-select"
                  >
                    {SORT_OPTIONS.map(opt => <option key={opt.key} value={opt.key}>{opt.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Conteo — mobile */}
              <div className="tienda-mobile-context tienda-mobile-only">
                <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 11, color: 'var(--ink-faint)', letterSpacing: '0.05em' }}>
                  {filtered.length} {filtered.length === 1 ? 'fragancia' : 'fragancias'}
                  {sectionTitle !== 'Fragancias' && ` · ${sectionTitle}`}
                </span>
              </div>

              {/* Promociones reales: filtro separado de precios individuales en divisas */}
              <div className="tienda-promo-row tienda-main-pad">
                <button
                  type="button"
                  className="tienda-promo-toggle"
                  aria-pressed={soloPromociones}
                  onClick={() => {
                    const next = !soloPromociones
                    setSoloPromociones(next)
                    const params = new URLSearchParams(searchParams)
                    if (next) params.set('promos', '1')
                    else { params.delete('promos'); params.delete('promo') }
                    setSearchParams(params, { replace: true })
                  }}
                >En promoción</button>
                <span className="tienda-promo-note">Combos seleccionados · Pago en divisas</span>
                <Link to="/promociones" className="tienda-promo-all">Ver promociones</Link>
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

              {/* Buscador */}
              <div
                className="tienda-pad tienda-search-desktop"
                style={{ marginBottom: 28, animation: 'vitrina-fadein 0.4s cubic-bezier(0.22,1,0.36,1) 0.1s both' }}
              >
                <div style={{
                  display: 'flex', alignItems: 'center',
                  border: `1px solid ${searchFocused ? 'var(--gold)' : 'rgba(var(--gold-rgb),0.3)'}`,
                  background: 'var(--raised)', padding: '0 16px', gap: 12,
                  transition: 'border-color 0.2s',
                }}>
                  <span style={{ color: searchFocused ? 'var(--gold)' : 'var(--ink-faint)', display: 'flex', flexShrink: 0, transition: 'color 0.2s' }}>
                    <SearchIcon />
                  </span>
                  <input
                    type="text"
                    placeholder="Buscar por perfume, marca o nota…"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    style={{
                      flex: 1, fontFamily: "'KikiGotham', sans-serif", fontSize: 13, fontWeight: 300,
                      color: 'var(--ink)', background: 'none', border: 'none', outline: 'none',
                      padding: '12px 0', letterSpacing: '0.02em',
                    }}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-faint)', display: 'flex', padding: 4 }}
                      aria-label="Limpiar búsqueda"
                    >
                      <CloseIcon />
                    </button>
                  )}
                </div>
              </div>

              <div className="tienda-main-pad"><DiscoverySelection key={session?.user?.id || 'guest'} filters={discovery} onToggle={toggleDiscovery} onApply={applyDiscovery} session={session} /></div>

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

      {/* Backdrop drawer (mobile) */}
      <div
        onClick={() => setDrawerOpen(false)}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.6)',
          zIndex: 99,
          opacity: drawerOpen ? 1 : 0,
          pointerEvents: drawerOpen ? 'auto' : 'none',
          transition: 'opacity 0.25s ease',
        }}
      />

      {/* Drawer de filtros (mobile) */}
      <div
        style={{
          position: 'fixed', top: 0, left: 0, bottom: 0,
          width: 300, maxWidth: '88vw',
          background: C.bg, zIndex: 100,
          display: 'flex', flexDirection: 'column',
          transform: drawerOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform 0.32s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 20px', height: 60,
          borderBottom: '1px solid var(--line2)', flexShrink: 0,
        }}>
          <span style={{ fontFamily: "'KikiGotham', sans-serif", fontSize: 22, fontStyle: 'italic', color: 'var(--ink)', fontWeight: 300 }}>
            Filtros
          </span>
          <button
            onClick={() => setDrawerOpen(false)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ink-mute)', padding: 4, display: 'flex' }}
          >
            <CloseIcon />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 20px' }}>
          <FilterPanel {...filterProps} />
        </div>

        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--line2)', flexShrink: 0 }}>
          <button
            onClick={() => setDrawerOpen(false)}
            style={{
              width: '100%', background: 'var(--gold)', color: '#0A0A0A', border: 'none',
              padding: 14, fontFamily: "'KikiGotham', sans-serif",
              fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase',
              fontWeight: 300, cursor: 'pointer',
            }}
          >
            Ver {filtered.length} resultados
          </button>
        </div>
      </div>
    </>
  )
}
