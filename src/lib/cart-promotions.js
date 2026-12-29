import { promotionForProduct } from '../data/store-promotions.js'

// El total es una referencia en USD; el método de pago se decide por separado.
// Todos los productos deben venir del catálogo actualizado antes de calcular.
export function calculateCartPromotions(items, currency = 'usd', promotions = []) {
  const lines = Array.isArray(items) ? items : []
  const subtotal = lines.reduce((sum, p) => sum + Math.max(0, Number(p.precioUSD) || 0) * Math.max(0, Math.floor(Number(p.quantity) || 0)), 0)
  if (currency !== 'usd') return { subtotal, total: subtotal, savings: 0, applied: [] }
  const applied = []
  let savings = 0
  for (const promo of promotions.filter(p => p.active)) {
    const eligible = lines.filter(p => promotionForProduct(p, promotions)?.id === promo.id)
    const units = eligible.flatMap(p => Array.from({ length: Math.min(1000, Math.max(0, Math.floor(Number(p.quantity) || 0))) }, () => ({
      id: p.id, amount: Math.max(0, Number(p.precioUSD) || 0),
    })))
    units.sort((a, b) => b.amount - a.amount)
    if (promo.count === 1) {
      for (const unit of units) {
        if (unit.amount <= promo.price) continue
        const discount = unit.amount - promo.price
        savings += discount
        applied.push({ id: promo.id, label: promo.name, count: 1, price: promo.price, savings: discount, conditions: promo.conditions || '', products: [unit.id] })
      }
      continue
    }
    // A model can contribute at most one unit to each complete combo.
    const byModel = new Map()
    for (const unit of units) {
      const key = String(unit.id)
      if (!byModel.has(key)) byModel.set(key, [])
      byModel.get(key).push(unit)
    }
    const buckets = [...byModel.values()]
    // Find the maximum number of complete groups of distinct models.
    let low = 0, high = Math.floor(units.length / promo.count)
    while (low < high) {
      const mid = Math.ceil((low + high) / 2)
      const usable = buckets.reduce((sum, bucket) => sum + Math.min(mid, bucket.length), 0)
      if (usable >= mid * promo.count) low = mid
      else high = mid - 1
    }
    const count = low
    if (!count) continue
    // Choose the most valuable eligible units while respecting the per-model cap.
    const selected = buckets.flatMap(bucket => bucket.slice(0, count))
      .sort((a,b) => b.amount - a.amount).slice(0, count * promo.count)
    const selectedByModel = new Map()
    for (const unit of selected) {
      const key = String(unit.id)
      if (!selectedByModel.has(key)) selectedByModel.set(key, [])
      selectedByModel.get(key).push(unit)
    }
    const groups = Array.from({length: count}, () => ({units: [], total: 0}))
    // Give each model to different groups, keeping group sizes balanced.
    for (const modelUnits of selectedByModel.values()) {
      const targets = [...groups].sort((a,b) => a.units.length - b.units.length || a.total - b.total)
      modelUnits.forEach((unit,i) => {
        targets[i].units.push(unit)
        targets[i].total += unit.amount
      })
    }
    for (const {units: group} of groups) {
      if (group.length !== promo.count || new Set(group.map(u => String(u.id))).size !== promo.count) continue
      const original = group.reduce((sum, unit) => sum + unit.amount, 0)
      // No aumentar el precio si un combo cuesta más que sus productos sueltos.
      if (original < promo.price) continue
      const discount = original - promo.price
      savings += discount
      applied.push({ id: promo.id, label: promo.name, count: promo.count, price: promo.price, savings: discount, conditions: promo.conditions || '', products: group.map(u => u.id) })
    }
  }
  return { subtotal, total: Math.max(0, subtotal - savings), savings, applied }
}
