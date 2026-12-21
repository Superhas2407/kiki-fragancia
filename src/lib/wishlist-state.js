// Never adopt old unscoped storage: it may contain a previous customer's favorites.
export const GUEST_WISHLIST_KEY = 'kiki-wishlist-guest-v2'
export const wishlistScope = session => session === undefined ? 'loading' : session?.user?.id ? 'user:'+session.user.id : 'guest'
export function cleanWishlistIds(values) {
  if (!Array.isArray(values)) return []
  return [...new Set(values.map(value=>typeof value==='number'?value:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN).filter(n=>Number.isSafeInteger(n)&&n>0))]
}
export function wishlistView(scope,snapshot) {
  return snapshot.scope===scope ? snapshot : {scope,ids:[],status:'loading',error:''}
}
export function readGuestWishlist(storage) {
  try { return cleanWishlistIds(JSON.parse(storage.getItem(GUEST_WISHLIST_KEY)||'[]')) } catch {return []}
}
export function writeGuestWishlist(storage,ids) {
  try {storage.setItem(GUEST_WISHLIST_KEY,JSON.stringify(cleanWishlistIds(ids)));return true} catch {return false}
}
