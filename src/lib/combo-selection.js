// Selection is always resolved against the current eligible products.
export function getComboSelection(selection = {}, eligible = []) {
  const chosen = eligible.flatMap(product => {
    const quantity = Math.max(0, Math.floor(Number(selection[product.id]) || 0))
    return quantity > 0 ? [{ product, quantity }] : []
  })
  const quantities = Object.fromEntries(chosen.map(({product, quantity}) => [product.id, quantity]))
  return { chosen, quantities, total: chosen.reduce((sum, item) => sum + item.quantity, 0) }
}
export function adjustComboSelection(selection, eligible, id, delta, count) {
  const { quantities, total } = getComboSelection(selection, eligible)
  if (!eligible.some(product => String(product.id) === String(id))) return quantities
  if (delta !== 1 && delta !== -1) return quantities
  if (delta > 0 && total >= count) return quantities
  const next = Math.max(0, (quantities[id] || 0) + delta)
  if (next) quantities[id] = next
  else delete quantities[id]
  return quantities
}
