// URL is the canonical state of public store filters.
export const STORE_FILTER_KEYS = ['genero','tipo','coleccion','marca','concentracion','precioMin','precioMax','q','orden','stock','promos','promo']
const SORTS = new Set(['featured','name','name-desc','price-asc','price-desc'])
const unique = values => [...new Set(values.filter(Boolean))].slice(0,50)
export function readStoreFilters(params) {
  const sort = params.get('orden')
  return {
    brands: unique(params.getAll('marca')),
    types: unique(params.getAll('concentracion')),
    sort: SORTS.has(sort) ? sort : 'featured',
    query: (params.get('q') || '').slice(0,160),
    stock: params.get('stock') === 'available' ? 'available' : params.get('stock') === 'sold-out' ? 'sold-out' : 'all',
    promos: params.get('promos') === '1',
  }
}
export function setStoreParam(params,key,value) {
  const next=new URLSearchParams(params)
  next.delete(key)
  if (Array.isArray(value)) for(const item of unique(value)) next.append(key,item)
  else if (value != null && value !== '') next.set(key,String(value))
  return next
}
export function toggleStoreParam(params,key,value) {
  const values=params.getAll(key)
  return setStoreParam(params,key,values.includes(value)?values.filter(v=>v!==value):[...values,value])
}
export function parsePriceRange(params,bounds) {
  const parse=(key,def)=> {
    const raw=params.get(key)
    if (raw===null || raw.trim()==='') return def
    const n=Number(raw)
    return Number.isFinite(n)&&n>=0?n:def
  }
  const lo=parse('precioMin',bounds[0]),hi=parse('precioMax',bounds[1])
  return lo<=hi?[lo,hi]:bounds
}
export function clearStoreFilters(params, discoveryKeys=[]) {
  const next=new URLSearchParams(params)
  for(const key of [...STORE_FILTER_KEYS,...discoveryKeys]) next.delete(key)
  return next
}
export function matchesStock(product,stock) {
  return stock==='available' ? product.agotado === false || product.agotado == null : stock==='sold-out' ? product.agotado === true : true
}
