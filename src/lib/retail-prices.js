// Public retail amounts: the exchange rate itself is not displayed.
// The Sanity product reference is the non-promotional bolivar basis.
export function formatBs(base, rate) {
  const amount = Number(base), exchange = Number(rate)
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(exchange) || exchange <= 0) return 'Bs. a confirmar'
  return 'Bs. ' + Math.round(amount * exchange).toLocaleString('es-VE')
}
export function getRetailPrice(product, promotion, rate) {
  const base = Number(product?.precioUSD) || 0
  const special = promotion?.count === 1 && Number(promotion.price) > 0 && Number(promotion.price) < base
  const usd = special ? Number(promotion.price) : base
  return { base, usd, bs: formatBs(base, rate), special }
}
