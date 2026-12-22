import {normalizeDiscovery} from './discovery.js'
import {compareTraits,preferenceMatches} from './product-compare.js'
import {cleanCollection} from './customer-collection.js'
import {productWear} from '../data/wear-index.js'

export const GUIDE_STYLES=[
 {id:'fresh',label:'Fresco y cítrico',families:['citrica','acuatica','verde'],accords:['fresco','citrico','acuatico','verde','marino']},
 {id:'sweet',label:'Dulce y gourmand',families:['gourmand'],accords:['dulce','avainillado','vainilla','gourmand','caramelo']},
 {id:'wood',label:'Amaderado',families:['amaderada'],accords:['amaderado','madera']},
 {id:'floral',label:'Floral',families:['floral'],accords:['floral','floral blanco']},
 {id:'amber',label:'Ambarado y especiado',families:['ambarada','especiada'],accords:['ambar','ambarado','especiado','especiado calido','calido especiado','oriental','oud']},
 {id:'aromatic',label:'Aromático',families:['aromatica','fougere'],accords:['aromatico','fougere']},
 {id:'fruit',label:'Frutal',families:['frutal'],accords:['frutal','afrutado']}
]
const identity=p=>normalizeDiscovery(p.house)+'|'+normalizeDiscovery(p.name)
export function guideSearch(products,query,selected=[]){
 const tokens=normalizeDiscovery(query).split(' ').filter(Boolean),ids=new Set(selected.map(String))
 if(!tokens.length)return []
 return products.filter(p=>p.id!=null&&!ids.has(String(p.id))&&tokens.every(t=>normalizeDiscovery([p.house,p.name,p.tipo].join(' ')).includes(t))).slice(0,7)
}
const STYLE_NOTES={
 fresh:/\b(bergamota|limon|lima|pomelo|toronja|mandarina|naranja|yuzu|citron|menta|notas marinas|notas acuaticas|neroli)\b/,
 sweet:/\b(vainilla|caramelo|chocolate|praline|haba tonka|miel|azucar)\b/,
 wood:/\b(cedro|sandalo|vetiver|oud|madera|pachuli|guayaco)\b/,
 floral:/\b(rosa|jazmin|tuberosa|iris|violeta|peonia|florales|magnolia|gardenia|orchidea)\b/,
 amber:/\b(ambar|incienso|canela|cardamomo|pimienta|clavo|mirra|resinas|azafran)\b/,
 aromatic:/\b(lavanda|romero|salvia|menta|albahaca|tomillo|enebro|geranio)\b/,
 fruit:/\b(manzana|piña|pina|pera|durazno|melocoton|frambuesa|fresa|cereza|mango|ciruela|grosella|lichi)\b/
}
const FAMILY_RAW={
 fresh:/\b(fresh|fresc\w*|citr\w*|marin\w*|acuat\w*|aquat\w*|verde|green)\b/,
 sweet:/\b(gourmand|dulce|sweet|avainill\w*|vanil\w*)\b/,
 wood:/\b(wood\w*|amader\w*|oud)\b/,
 floral:/\b(floral\w*)\b/,
 amber:/\b(ambar\w*|amber\w*|oriental\w*|especiad\w*|spicy|spice)\b/,
 aromatic:/\b(aromat\w*|fougere)\b/,
 fruit:/\b(frut\w*|fruit\w*|afrut\w*)\b/
}
function styleEvidence(style,p,family,accord,notes){
 const familyMatch=family.some(t=>style.families.includes(t.value))||FAMILY_RAW[style.id].test(normalizeDiscovery(p.familia))
 const matching=accord.map((t,i)=>({...t,i})).filter(t=>style.accords.includes(t.value))
 const dominant=matching.filter(t=>t.i<2),noteMatches=notes.filter(t=>STYLE_NOTES[style.id].test(t.value))
 // A common citrus top note alone never makes a fragrance citrus-dominant.
 if(!familyMatch&&!dominant.length&&matching.length<2)return null
 // If the accord list contradicts the family label, do not rank the family
 // as a match. For missing accords, require supporting notes instead.
 if(accord.length&&!matching.length)return null
 if(!accord.length&&(!familyMatch||!noteMatches.length))return null
 // A secondary accord alone does not outweigh a conflicting family.
 const raw=normalizeDiscovery(p.familia)
 const conflict=style.id==='fresh'&&!familyMatch&&/\b(gourmand|dulce|sweet|avainill\w*|vanil\w*|ambar\w*|oriental\w*)\b/.test(raw)
 if(conflict&&!dominant.length)return null
 let score=(familyMatch?10:0)+dominant.reduce((sum,t)=>sum+(t.i===0?9:7),0)+Math.min(2,matching.length-dominant.length)*2+Math.min(3,noteMatches.length)*2
 if(conflict)score-=8
 return {style,score:Math.max(1,score),familyMatch,matching,notes:noteMatches}
}
const overlap=(traits,ref)=>{const set=new Set(ref.map(x=>x.value)),shared=traits.filter(x=>set.has(x.value));return {shared,ratio:shared.length/(new Set([...traits.map(x=>x.value),...set]).size||1)}}
const NIGHT_DEPTH=new Set(['amaderado','ambar','calido especiado','oud','amoscado','almizclado','cuero','incienso','balsamico','avainillado','ahumado','especiado'])
const houseKey=p=>normalizeDiscovery(p.house)
const priceOf=p=>Number(p.guidePrice??p.precioUSD)
function chooseDiverse(ranked,budget,limit){
 // Quality first. When comparable candidates exist, avoid repeating a house
 // or concentrating the selection in the same price band.
 const selected=[],used=new Map(),usedBands=new Map(),seen=new Set()
 const band=p=>budget>0?Math.min(2,Math.floor(priceOf(p)/budget*3)):Math.floor(priceOf(p)/30)
 while(selected.length<limit){
  const remaining=ranked.filter(r=>!seen.has(identity(r.product)))
  if(!remaining.length)break
  const best=remaining[0].score
  const candidates=remaining.filter(r=>r.score>=best-9)
  let chosen=null,chosenValue=-Infinity
  for(const r of candidates){
   const value=r.score-(used.get(houseKey(r.product))||0)*15-(usedBands.get(band(r.product))||0)*3
   if(value>chosenValue){chosen=r;chosenValue=value}
  }
  selected.push(chosen);seen.add(identity(chosen.product))
  const h=houseKey(chosen.product),b=band(chosen.product)
  used.set(h,(used.get(h)||0)+1);usedBands.set(b,(usedBands.get(b)||0)+1)
 }
 return selected
}
export function recommendGuide(products,answers,context={},limit=6){
 const {accords={},notes={},profile=null,collection=[],favorites=[]}=context
 const refs=new Set((answers.referenceIds||[]).map(String))
 const entries=answers.personal?cleanCollection(collection):[]
 const own=new Set(entries.map(identity)),ownIds=new Set(entries.map(e=>e.id).filter(Boolean))
 const referenceProducts=products.filter(p=>refs.has(String(p.id))),referenceNames=new Set(referenceProducts.map(identity))
 const likedIds=new Set(answers.personal?[...favorites.map(String),...entries.filter(e=>e.rating>=4).map(e=>e.id)]:[])
 const likedAccords=new Set(products.filter(p=>likedIds.has(String(p.id))).flatMap(p=>compareTraits(p,'acorde',accords).map(t=>t.value)))
 const referenceTraits=referenceProducts.map(p=>({p,accords:compareTraits(p,'acorde',accords),notes:compareTraits(p,'nota',accords,notes)}))
 const styles=GUIDE_STYLES.filter(s=>(answers.styles||[]).includes(s.id))
 const budget=Number(answers.budget)||0,concentration=normalizeDiscovery(answers.concentration||'')
 const results=[]
 for(const p of products){
  const price=priceOf(p)
  if(p.agotado===true||!Number.isFinite(price)||price<=0||(budget>0&&price>budget))continue
  if(answers.gender&&answers.gender!=='all'&&p.genero!==answers.gender&&p.genero!=='Unisex')continue
  if(concentration&&concentration!=='all'&&normalizeDiscovery(p.tipo)!==concentration)continue
  if(referenceNames.has(identity(p))||refs.has(String(p.id))||(answers.personal&&(own.has(identity(p))||ownIds.has(String(p.id)))))continue
  const wear=productWear(p),requested=answers.occasion==='day'?'day':answers.occasion==='night'?'night':null
  // Explicit occasion is a hard requirement: unknown and false are not matches.
  if(requested&&wear[requested]!==true)continue
  const family=compareTraits(p,'familia',accords,notes),accord=compareTraits(p,'acorde',accords,notes),noteTraits=compareTraits(p,'nota',accords,notes)
  const evidence=styles.map(s=>styleEvidence(s,p,family,accord,noteTraits)).filter(Boolean).sort((a,b)=>b.score-a.score)
  if(styles.length&&!evidence.length)continue
  const depth=accord.filter(t=>NIGHT_DEPTH.has(t.value))
  const officialNight=p.cuandoNoche===true
  // For a fresh evening scent, require a richer accord profile unless the
  // current Sanity document explicitly recommends nighttime use.
  if(requested==='night'&&styles.some(s=>s.id==='fresh')&&!officialNight&&!depth.length)continue
  const reasons=[];let score=(evidence[0]?.score||0)+Math.min(2,Math.max(0,evidence.length-1))*2
  if(requested){
   const explicit=requested==='night'?p.cuandoNoche===true:p.cuandoDia===true
   score+=explicit?12:4
   if(requested==='night'&&styles.some(s=>s.id==='fresh')&&depth.length){
    score+=Math.min(depth.length,2)*11+(depth.some(t=>['ambar','calido especiado','oud','cuero','incienso','ahumado'].includes(t.value))?6:0)
    reasons.push('Para noche: perfil fresco con '+depth.slice(0,2).map(t=>t.label).join(', ')+'. Uso nocturno según ficha.')
   }else reasons.push(requested==='night'?'Uso nocturno según ficha':'Uso de día según ficha')
  }
  if(evidence.length){
   const e=evidence[0],specific=[...e.matching.slice(0,2).map(t=>t.label),...e.notes.slice(0,2).map(t=>t.label)]
   reasons.push(e.style.label+': '+(specific.length?specific.join(', '):p.familia))
  }
  const matches=referenceTraits.map(ref=>({ref,a:overlap(accord,ref.accords),n:overlap(noteTraits,ref.notes)})).sort((x,y)=>(y.a.ratio*3+y.n.ratio)-(x.a.ratio*3+x.n.ratio))
  const match=matches[0]
  if(match&&(match.a.shared.length||match.n.shared.length)){
   score+=match.a.ratio*16+match.n.ratio*5
   const common=match.a.shared.length?match.a.shared:match.n.shared
   reasons.push('En común con '+match.ref.p.name+': '+common.slice(0,3).map(t=>t.label).join(', '))
  }
  if(answers.personal){
   const pref=preferenceMatches(p,profile,accords,notes)
   if(pref.matches.length){score+=Math.min(pref.matches.length,5)*1.5;reasons.push('Coincide con tu perfil: '+pref.matches.slice(0,3).map(t=>t.label).join(', '))}
   const related=accord.filter(t=>likedAccords.has(t.value))
   if(related.length){score+=Math.min(related.length,3);reasons.push('Acordes de tus favoritos o perfumes bien valorados: '+related.slice(0,3).map(t=>t.label).join(', '))}
  }
  // Data coverage is a small tiebreak, not a fabricated quality score.
  score+=Math.min(4,accord.length)*.2+Math.min(8,noteTraits.length)*.05
  results.push({product:p,score,reasons})
 }
 results.sort((a,b)=>b.score-a.score||String(a.product.id).localeCompare(String(b.product.id),'es',{numeric:true}))
 return chooseDiverse(results,budget,limit)
}
