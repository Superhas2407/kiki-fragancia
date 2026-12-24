// One unit of each eligible model per combo; separate combos are independent.
export function getComboSelection(selection = {}, eligible = []) {
  const seen = new Set()
  const chosen = eligible.flatMap(product => {
    const id = String(product.id)
    if (product.agotado === true || seen.has(id)) return []
    seen.add(id)
    return Number(selection[id]) > 0 ? [{ product, quantity: 1 }] : []
  })
  const quantities = Object.fromEntries(chosen.map(({product}) => [product.id, 1]))
  return { chosen, quantities, total: chosen.length }
}
export function adjustComboSelection(selection, eligible, id, delta, count) {
  const { quantities, total } = getComboSelection(selection, eligible)
  if (!eligible.some(product => String(product.id) === String(id) && product.agotado !== true)) return quantities
  if (delta !== 1 && delta !== -1) return quantities
  if (delta === 1 && total < count && !quantities[id]) quantities[id] = 1
  if (delta === -1) delete quantities[id]
  return quantities
}
