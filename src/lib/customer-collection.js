import {discoveryValues,normalizeDiscovery} from './discovery.js'

export const COLLECTION_LIMIT=30
const trim=(v,max)=>typeof v==='string'?v.trim().slice(0,max):''
const identity=(house,name)=>normalizeDiscovery(house)+'|'+normalizeDiscovery(name)
export function cleanCollection(value){
  if(!Array.isArray(value))return []
  const result=[],keys=new Set()
  for(const item of value){
    if(!item||typeof item!=='object')continue
    const name=trim(item.name,80),house=trim(item.house,48)
    if(!name||!house)continue
    const id=item.id==null?'':String(item.id).slice(0,48)
    const key=id?'p:'+id:'m:'+identity(house,name)
    if(keys.has(key))continue
    const rating=Number.isInteger(item.rating)&&item.rating>=1&&item.rating<=5?item.rating:0
    const ml=Number.isFinite(item.ml)&&item.ml>0&&item.ml<=1000?item.ml:null
    keys.add(key);result.push({key,id,name,house,ml,rating})
    if(result.length===COLLECTION_LIMIT)break
  }
  return result
}
export function addToCollection(value,product){
  const items=cleanCollection(value),[entry]=cleanCollection([product])
  if(!entry||items.length>=COLLECTION_LIMIT||items.some(x=>x.key===entry.key))return items
  return [...items,entry]
}
export function rateCollection(value,key,rating){
  return cleanCollection(cleanCollection(value).map(x=>x.key===key?{...x,rating}:x))
}
export function searchCollectionProducts(products,query,collection,limit=8){
  const tokens=normalizeDiscovery(query).split(' ').filter(Boolean)
  if(!tokens.length)return []
  const owned=new Set(cleanCollection(collection).map(x=>x.id).filter(Boolean))
  return products.filter(p=>p.id!=null&&!owned.has(String(p.id))&&tokens.every(t=>normalizeDiscovery([p.house,p.name,p.tipo,p.ml].join(' ')).includes(t))).slice(0,limit)
}
const traits=(p,facet,accordLookup)=>discoveryValues(facet==='acorde'&&!Array.isArray(p.acordes)?{...p,acordes:accordLookup[p.id]||[]}:p,facet)
export function collectionInsights(collection,products,accordLookup={}){
  const items=cleanCollection(collection),byId=new Map(products.map(p=>[String(p.id),p]))
  const known=items.filter(x=>x.id&&byId.has(x.id)).map(x=>byId.get(x.id))
  const counts=(facet)=>{
    const map=new Map();let covered=0
    for(const p of known){
      const list=traits(p,facet,accordLookup)
      if(list.length)covered++
      for(const t of list){const previous=map.get(t.value);map.set(t.value,{...t,count:(previous?.count||0)+1})}
    }
    return {covered,items:[...map.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'es'))}
  }
  return {total:items.length,matched:known.length,families:counts('familia'),accords:counts('acorde')}
}
export function collectionComplements(collection,products,accordLookup={},limit=4){
  const items=cleanCollection(collection),insight=collectionInsights(items,products,accordLookup)
  if(!insight.families.covered&&!insight.accords.covered)return []
  const owned=new Set(items.map(x=>identity(x.house,x.name)))
  const ownedIds=new Set(items.map(x=>x.id).filter(Boolean))
  const families=new Set(insight.families.items.map(t=>t.value)),accords=new Set(insight.accords.items.map(t=>t.value))
  const ranked=[]
  for(const p of products){
    if(p.agotado===true||!(Number(p.precioUSD)>0)||owned.has(identity(p.house,p.name))||ownedIds.has(String(p.id)))continue
    const family=traits(p,'familia',accordLookup),accord=traits(p,'acorde',accordLookup)
    const related=accord.filter(t=>accords.has(t.value)),newFamilies=family.filter(t=>!families.has(t.value)),newAccords=accord.filter(t=>!accords.has(t.value))
    if(!related.length||(!newFamilies.length&&!newAccords.length))continue
    const novel=newFamilies.length?newFamilies[0]:newAccords[0]
    ranked.push({product:p,shared:related[0].label,novel:novel.label,score:Math.min(related.length,3)*2+Math.min(newAccords.length,3)+newFamilies.length*3})
  }
  ranked.sort((a,b)=>b.score-a.score||String(a.product.id).localeCompare(String(b.product.id)))
  const seen=new Set()
  return ranked.filter(x=>{const k=identity(x.product.house,x.product.name);if(seen.has(k))return false;seen.add(k);return true}).slice(0,limit)
}
