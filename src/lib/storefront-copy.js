// Display-only formatting for storefront metadata.
const listFormat = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' })
export const formatLabels = values => listFormat.format(values.filter(Boolean).map(String))
export function genderPhrase(gender) {
  return ({ Masculino: 'para hombre', Femenino: 'para mujer', Unisex: 'unisex' })[gender] || gender || ''
}
export function formatPresentation(product, { useFamily = false } = {}) {
  const { ml, tipo, familia, genero } = product
  if (!ml && !tipo && !familia && !genero) return ''
  const name = useFamily ? 'Fragancia' : (tipo || 'Fragancia')
  return [name, ml ? 'de ' + ml + ' ml' : '', useFamily && familia ? 'de perfil ' + familia.toLocaleLowerCase('es') : '', genderPhrase(genero)].filter(Boolean).join(' ')
}
