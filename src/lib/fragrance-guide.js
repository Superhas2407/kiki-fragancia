import {normalizeDiscovery} from './discovery.js'
import {compareTraits,preferenceMatches} from './product-compare.js'
import {cleanCollection} from './customer-collection.js'

export const GUIDE_STYLES=[
 {id:'fresh',label:'Fresco y cítrico',families:['citrica','acuatica','verde'],accords:['fresco','citrico','acuatico','verde']},
 {id:'sweet',label:'Dulce y gourmand',families:['gourmand'],accords:['dulce','avainillado','vainilla','gourmand','caramelo']},
 {id:'wood',label:'Amaderado',families:['amaderada'],accords:['amaderado','madera']},
 {id:'floral',label:'Floral',families:['floral'],accords:['floral','floral blanco']},
 {id:'amber',label:'Ambarado y especiado',families:['ambarada','especiada'],accords:['ambar','ambarado','especiado','especiado calido']},
 {id:'aromatic',label:'Aromático',families:['aromatica','fougere'],accords:['aromatico','fougere']},
 {id:'fruit',label:'Frutal',families:['frutal'],accords:['frutal','afrutado']}
]
const identity=p=>normalizeDiscovery(p.house)+'|'+normalizeDiscovery(p.name)
export function guideSearch(products,query,selected=[]){
 const tokens=normalizeDiscovery(query).split(' ').filter(Boolean),ids=new Set(selected.map(String))
 if(!tokens.length)return []
 return products.filter(p=>p.id!=null&&!ids.has(String(p.id))&&tokens.every(t=>normalizeDiscovery([p.house,p.name,p.tipo].join(' ')).includes(t))).slice(0,7)
}
export function recommendGuide(products,answers,context={},limit=6){
 const {accords={},notes={},profile=null,collection=[],favorites=[]}=context
 const refs=new Set((answers.referenceIds||[]).map(String))
 const entries=answers.personal?cleanCollection(collection):[]
 const own=new Set(entries.map(identity))
 const ownIds=new Set(entries.map(e=>e.id).filter(Boolean))
 const referenceProducts=products.filter(p=>refs.has(String(p.id)))
 const referenceNames=new Set(referenceProducts.map(identity))
 const likedIds=new Set(answers.personal?[...favorites.map(String),...entries.filter(e=>e.rating>=4).map(e=>e.id)]:[])
 const likedAccords=new Set(products.filter(p=>likedIds.has(String(p.id))).flatMap(p=>compareTraits(p,'acorde',accords).map(t=>t.value)))
 const refAccords=new Set(referenceProducts.flatMap(p=>compareTraits(p,'acorde',accords).map(t=>t.value)))
 const styles=GUIDE_STYLES.filter(s=>(answers.styles||[]).includes(s.id))
 const budget=Number(answers.budget)||0,concentration=normalizeDiscovery(answers.concentration||'')
 const results=[]
 for(const p of products){
  const price=Number(p.guidePrice??p.precioUSD)
  if(p.agotado===true||!Number.isFinite(price)||price<=0||(budget>0&&price>budget))continue
  if(answers.gender&&answers.gender!=='all'&&p.genero!==answers.gender&&p.genero!=='Unisex')continue
  if(concentration&&concentration!=='all'&&normalizeDiscovery(p.tipo)!==concentration)continue
  if(referenceNames.has(identity(p))||refs.has(String(p.id))||(answers.personal&&(own.has(identity(p))||ownIds.has(String(p.id)))))continue
  const family=compareTraits(p,'familia',accords,notes),accord=compareTraits(p,'acorde',accords,notes)
  const styleMatches=styles.filter(s=>family.some(t=>s.families.includes(t.value))||accord.some(t=>s.accords.includes(t.value)))
  if(styles.length&&!styleMatches.length)continue
  const reasons=[];let score=styleMatches.length*8
  if(styleMatches.length)reasons.push('Estilo: '+styleMatches.map(s=>s.label).join(', '))
  if((answers.occasion==='day'&&p.cuandoDia===true)||(answers.occasion==='night'&&p.cuandoNoche===true)){score+=4;reasons.push(answers.occasion==='day'?'Uso de día recomendado en catálogo':'Uso nocturno recomendado en catálogo')}
  const shared=accord.filter(t=>refAccords.has(t.value))
  if(shared.length){score+=Math.min(4,shared.length)*3;reasons.push('Comparte acordes con tus referencias: '+shared.slice(0,3).map(t=>t.label).join(', '))}
  if(answers.personal){
   const pref=preferenceMatches(p,profile,accords,notes)
   if(pref.matches.length){score+=Math.min(pref.matches.length,5)*2;reasons.push('Coincide con tu perfil: '+pref.matches.slice(0,3).map(t=>t.label).join(', '))}
   const related=accord.filter(t=>likedAccords.has(t.value))
   if(related.length){score+=Math.min(related.length,3);reasons.push('Acordes de tus favoritos o perfumes bien valorados: '+related.slice(0,3).map(t=>t.label).join(', '))}
  }
  results.push({product:p,score,reasons})
 }
 results.sort((a,b)=>b.score-a.score||Number(a.product.guidePrice??a.product.precioUSD)-Number(b.product.guidePrice??b.product.precioUSD)||String(a.product.id).localeCompare(String(b.product.id)))
 const seen=new Set()
 return results.filter(r=>{const k=identity(r.product);if(seen.has(k))return false;seen.add(k);return true}).slice(0,limit)
}
