// Shared discovery vocabulary. Never infer a family from a perfume name.
export const FAMILIES = [
  ['floral', 'Floral', /\bfloral\w*\b/],
  ['amaderada', 'Amaderada', /\b(?:amader\w*|wood\w*)\b/],
  ['aromatica', 'Aromática', /\b(?:aromat\w*)\b/],
  ['citrica', 'Cítrica', /\b(?:citric\w*|citrus)\b/],
  ['frutal', 'Frutal', /\b(?:afrut\w*|frut\w*|fruit\w*)\b/],
  ['ambarada', 'Ambarada / oriental', /\b(?:ambar\w*|amber\w*|oriental\w*)\b/],
  ['gourmand', 'Gourmand', /\bgourmand\w*\b/],
  ['chipre', 'Chipre', /\b(?:chipre|chypre)\b/],
  ['fougere', 'Fougère', /\bfougere\b/],
  ['acuatica', 'Acuática', /\b(?:acuat\w*|aquat\w*|marin\w*)\b/],
  ['especiada', 'Especiada', /\b(?:especiad\w*|spicy|spice)\b/],
  ['cuero', 'Cuero', /\b(?:cuero|leather)\b/],
  ['verde', 'Verde', /\b(?:verde|green)\b/],
]
export const normalizeDiscovery = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')
export const FACETS = { familia: 'Familia olfativa', acorde: 'Acordes', nota: 'Notas', volumen: 'Volumen' }
function strings(value) {
  return (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []).filter(v => typeof v === 'string' && v.trim()).map(v => v.trim())
}
export function discoveryValues(product, facet, noteFallback = '') {
  if (facet === 'familia') {
    const family = normalizeDiscovery(product.familia)
    return FAMILIES.filter(([, , pattern]) => pattern.test(family)).map(([value, label]) => ({ value, label }))
  }
  if (facet === 'volumen') return Number.isFinite(product.ml) && product.ml > 0 ? [{ value: String(product.ml), label: product.ml + ' ml' }] : []
  const directNotes = [...strings(product.notasSalida), ...strings(product.notasCorazon), ...strings(product.notasFondo)]
  const labels = facet === 'acorde'
    ? (Array.isArray(product.acordes) ? product.acordes.map(a => typeof a === 'string' ? a : a?.label).filter(v => typeof v === 'string') : [])
    : facet === 'nota' ? (directNotes.length ? directNotes : strings(noteFallback)) : []
  const unique = new Map()
  for (const label of labels) {
    const value = normalizeDiscovery(label)
    if (value && !unique.has(value)) unique.set(value, { value, label: label.trim() })
  }
  return [...unique.values()]
}
export function readDiscovery(params) {
  return Object.fromEntries(Object.keys(FACETS).map(key => [key, [...new Set(params.getAll(key).map(normalizeDiscovery).filter(Boolean))].slice(0, 30)]))
}
export function matchesDiscovery(product, filters, notes = '', except = '') {
  return Object.keys(FACETS).every(facet => {
    if (facet === except || !filters[facet]?.length) return true
    return discoveryValues(product, facet, notes).some(item => filters[facet].includes(item.value))
  })
}
export function discoveryOptions(products, facet, filters, lookup = {}) {
  const counts = new Map()
  for (const product of products) {
    if (!matchesDiscovery(product, filters, lookup[product.id], facet)) continue
    for (const item of discoveryValues(product, facet, lookup[product.id])) {
      const current = counts.get(item.value)
      if (current) current.count++
      else counts.set(item.value, { ...item, count: 1 })
    }
  }
  for (const value of filters[facet] || []) {
    if (!counts.has(value)) counts.set(value, { value, label: FAMILIES.find(f => facet === 'familia' && f[0] === value)?.[1] || (facet === 'volumen' ? value + ' ml' : value), count: 0 })
  }
  return [...counts.values()].sort((a, b) => facet === 'volumen' ? Number(a.value) - Number(b.value) : b.count - a.count || a.label.localeCompare(b.label, 'es'))
}
export function writeDiscovery(params, filters) {
  const next = new URLSearchParams(params)
  for (const key of Object.keys(FACETS)) {
    next.delete(key)
    for (const value of filters[key] || []) next.append(key, value)
  }
  return next
}
