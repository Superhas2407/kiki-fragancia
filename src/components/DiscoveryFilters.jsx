import {useMemo, useState} from 'react'
import { FACETS, FAMILIES, discoveryOptions, normalizeDiscovery } from '../lib/discovery'
import { notesLookup } from '../data/notes-lookup'
import './DiscoveryFilters.css'

export function DiscoveryFilters({ pool, filters, onToggle }) {
  const [queries, setQueries] = useState({})
  const options = useMemo(() => Object.fromEntries(Object.keys(FACETS).map(key => [key, discoveryOptions(pool, key, filters, notesLookup)])), [pool, filters])
  return <section className="kf-discovery-filters" aria-label="Filtros de descubrimiento">
    {Object.entries(FACETS).map(([key,label]) => {
      const list = options[key]
      if (!list.length) return null
      const query = normalizeDiscovery(queries[key])
      const visible = list.filter(item => normalizeDiscovery(item.label).includes(query))
      return <details key={key} className="kf-discovery-section">
        <summary>{label}{filters[key]?.length ? ' (' + filters[key].length + ')' : ''}</summary>
        {list.length > 10 && <input type="search" aria-label={'Buscar ' + label.toLowerCase()} placeholder="Buscar…" value={queries[key] || ''} onChange={e=>setQueries(prev=>({...prev,[key]:e.target.value}))}/>}
        <div className="kf-discovery-options">
          {visible.map(item=><label key={item.value}><input type="checkbox" checked={filters[key]?.includes(item.value) || false} onChange={()=>onToggle(key,item.value)}/><span>{item.label}</span><small>{item.count}</small></label>)}
          {!visible.length && <p>No hay coincidencias.</p>}
        </div>
      </details>
    })}
  </section>
}

export function DiscoverySelection({ filters, onToggle, session, onApply, showChips=true }) {
  const [status,setStatus] = useState('')
  const [busy,setBusy] = useState(false)
  const active = Object.entries(filters).flatMap(([key,values])=>values.map(value=>({key,value,label:key==='familia'?(FAMILIES.find(f=>f[0]===value)?.[1]||value):value})))
  const saved = session?.user?.user_metadata?.kiki_discovery_v1
  const hasSaved = saved && Object.keys(FACETS).some(key=>Array.isArray(saved[key]) && saved[key].length)
  async function save() {
    if (!session || busy) return
    setBusy(true); setStatus('')
    try {
      const {updateCustomerMetadata}=await import('../lib/customer-metadata')
      await updateCustomerMetadata(session.user.id,{kiki_discovery_v1:filters})
      setStatus('Preferencias guardadas en tu cuenta.')
    } catch { setStatus('No pudimos guardar tus preferencias. Inténtalo de nuevo.') }
    finally { setBusy(false) }
  }
  if (!session && (!showChips || !active.length)) return null
  return <div className="kf-discovery-selection">
    {showChips && active.length > 0 && <div className="kf-discovery-chips" aria-label="Filtros de descubrimiento activos">{active.map(({key,value,label})=><button type="button" key={key+':'+value} aria-label={'Quitar filtro '+value} onClick={()=>onToggle(key,value)}>{label}{key==='volumen'?' ml':''} ×</button>)}</div>}
    {session && <div className="kf-discovery-profile">
      <strong>Mi selección olfativa</strong>
      <div>
        <button type="button" disabled={!hasSaved || busy} onClick={()=>{onApply(saved);setStatus('Preferencias aplicadas.')}}>Para mí</button>
        <button type="button" disabled={!active.length || busy} onClick={save}>{busy?'Guardando…':'Guardar selección'}</button>
        {hasSaved && <button type="button" disabled={busy} onClick={async()=>{setBusy(true);try{const {updateCustomerMetadata}=await import('../lib/customer-metadata');await updateCustomerMetadata(session.user.id,{kiki_discovery_v1:null});setStatus('Preferencias eliminadas.')}catch{setStatus('No pudimos eliminar las preferencias.')}finally{setBusy(false)}}}>Eliminar guardadas</button>}
      </div>
      {status && <p role="status">{status}</p>}
    </div>}
  </div>
}
