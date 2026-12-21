import test from 'node:test'
import assert from 'node:assert/strict'
import {COLLECTION_LIMIT,cleanCollection,addToCollection,rateCollection,searchCollectionProducts,collectionInsights,collectionComplements} from '../src/lib/customer-collection.js'
const products=[
{id:1,house:'Dior',name:'Sauvage',ml:100,familia:'Amaderada aromática',acordes:['amaderado','fresco'],precioUSD:100},
{id:2,house:'Dior',name:'Sauvage',ml:200,familia:'Amaderada',acordes:['amaderado'],precioUSD:100},
{id:3,house:'YSL',name:'Y',familia:'Aromática cítrica',acordes:['fresco','cítrico'],precioUSD:100},
{id:4,house:'Other',name:'Perfume',familia:'Floral',acordes:['floral'],precioUSD:100},
{id:5,house:'Other',name:'Sold out',familia:'Cítrica',acordes:['fresco','cítrico'],precioUSD:100,agotado:true},
{id:6,house:'Other',name:'Unknown',familia:'',precioUSD:100}
]
test('collection validates, deduplicates and limits',()=>{
 const one=addToCollection([],products[0]);assert.equal(one.length,1);assert.equal(addToCollection(one,products[0]).length,1)
 assert.equal(cleanCollection([{name:'',house:'Dior'},null]).length,0)
 assert.equal(cleanCollection(Array.from({length:40},(_,i)=>({id:i+1,name:'P'+i,house:'H'}))).length,COLLECTION_LIMIT)
 assert.equal(cleanCollection([{name:'Test',house:'H',rating:10}])[0].rating,0)
 assert.equal(cleanCollection([{name:'Été',house:'H'},{name:'ete',house:'h'}]).length,1)
})
test('rating, removal and manual entry are independent',()=>{
 const one=addToCollection([],products[0]),two=addToCollection(one,{name:'Outside',house:'Other'})
 assert.equal(two.length,2);assert.equal(rateCollection(two,one[0].key,5)[0].rating,5);assert.equal(one[0].rating,0);assert.equal(two[1].id,'')
 assert.equal(rateCollection(two,one[0].key,6)[0].rating,0)
})
test('catalog search handles accents, multiple terms, owned and empty query',()=>{
 const collection=addToCollection([],products[0])
 assert.deepEqual(searchCollectionProducts(products,'diOR SauvÁge',collection).map(p=>p.id),[2])
 assert.equal(searchCollectionProducts(products,'',collection).length,0)
 assert.equal(searchCollectionProducts(products,'YSL Y',[])[0].id,3)
})
test('insights do not invent data for custom or unknown entries',()=>{
 const list=addToCollection(addToCollection(addToCollection([],products[0]),{name:'X',house:'X'}),products[5])
 const i=collectionInsights(list,products);assert.equal(i.total,3);assert.equal(i.matched,2);assert.equal(i.families.covered,1);assert.equal(i.accords.covered,1);assert.equal(i.accords.items.find(x=>x.value==='fresco').count,1)
 assert.equal(collectionInsights([{name:'X',house:'X'}],products).accords.covered,0)
})
test('complements exclude variants of owned perfumes, stockouts, unrelated perfumes',()=>{
 const list=addToCollection([],products[0]);const results=collectionComplements(list,products)
 assert.deepEqual(results.map(r=>r.product.id),[3]);assert.equal(results[0].shared,'fresco');assert.equal(results[0].novel,'Cítrica')
 assert.deepEqual(collectionComplements([],products),[])
})
