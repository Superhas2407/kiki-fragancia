import assert from 'node:assert/strict'
import { readDiscovery, writeDiscovery, matchesDiscovery, discoveryOptions, discoveryValues } from '../src/lib/discovery.js'
import { products } from '../src/data/products-index.js'
import { notesLookup } from '../src/data/notes-lookup.js'
const empty = readDiscovery(new URLSearchParams())
const filter = readDiscovery(new URLSearchParams('familia=floral&familia=amaderada&nota=vainilla'))
const p={id:1,familia:'Floral Amaderado',notasSalida:['Vainilla','Vainilla'],acordes:[{label:'Dulce',pct:80}],ml:100}
assert.deepEqual(discoveryValues(p,'familia').map(x=>x.value),['floral','amaderada'])
assert(matchesDiscovery(p,filter))
assert(!matchesDiscovery({...p,notasSalida:['Limón']},filter))
assert(matchesDiscovery({...p,familia:'Woody',notasSalida:null},filter,'Vainilla'))
assert(!matchesDiscovery({familia:null},filter,'Vainilla'))
assert.equal(discoveryOptions([p], 'nota', empty)[0].count,1)
assert.equal(discoveryValues(p,'acorde')[0].value,'dulce')
assert.equal(discoveryValues(p,'volumen')[0].value,'100')
assert.equal(writeDiscovery(new URLSearchParams('promos=1'),filter).get('promos'),'1')
assert.deepEqual(readDiscovery(writeDiscovery(new URLSearchParams(),filter)),filter)
assert(products.length > 600)
const mapped=products.filter(p=>discoveryValues(p,'familia').length).length
assert(mapped > products.length * .8)
assert(products.some(p=>matchesDiscovery(p,filter,notesLookup[p.id])))
console.log('Discovery: Pruebas correctas; familias normalizadas:', mapped, '/', products.length)
