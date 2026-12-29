import {formatBs} from './retail-prices.js'
import {calculateCartPromotions} from './cart-promotions.js'
import {promotionForProduct} from '../data/store-promotions.js'
export const CONTACT_NUMBER='584149112002'
export const STORE_URL='https://kikifragancia.com'
const clean=s=>String(s??'').replace(/[\r\n\t]+/g,' ').replace(/[*_~`]/g,'').trim()
const positive=n=>Number.isFinite(Number(n))&&Number(n)>0
const money=n=>'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:2})
export function productName(p){
 const house=clean(p.house),name=clean(p.name)
 const full=(name.toLocaleLowerCase('es')===house.toLocaleLowerCase('es')||name.toLocaleLowerCase('es').startsWith(house.toLocaleLowerCase('es')+' '))?name:[house,name].filter(Boolean).join(' ')
 return [full,positive(p.ml)?p.ml+' ml':'',clean(p.tipo)].filter(Boolean).join(' · ')
}
export function whatsappLink(text,ref='',recipient=CONTACT_NUMBER){
 return 'https://wa.me/'+recipient+'?text='+encodeURIComponent(text)+(ref?'&ref='+encodeURIComponent(ref):'')
}
export const contactMessage=(topic='general')=>({
 general:'¡Hola, Kiki Fragancia! Estuve explorando su tienda online y me gustaría recibir asesoría para elegir una fragancia.',
 footer:'¡Hola, Kiki Fragancia! Les escribo desde su tienda online. Tengo una consulta y me gustaría recibir atención.',
 terms:'¡Hola, Kiki Fragancia! Estoy revisando los términos y condiciones de la tienda online y tengo una duda sobre mi compra.',
 gift:'¡Hola, Kiki Fragancia! Busco una fragancia para regalar a mi papá. ¿Me ayudan a elegir según mi presupuesto?'
}[topic]||'¡Hola, Kiki Fragancia! Me gustaría recibir asesoría de la tienda online.')
// The live stock query is authoritative only if one unique record explicitly states the flag.
export function contactProduct(product,rows){
 const hits=Array.isArray(rows)?rows.filter(r=>Number(r?.id)===Number(product.id)):[]
 const row=hits.length===1?hits[0]:null
 const state=row?.agotado===true?'sold':row?.agotado===false?'available':product.agotado===true?'soldCatalog':'unknown'
 return {...product,contactState:state,contactPrice:positive(row?.precioUSD)?Number(row.precioUSD):null}
}
export function stockText(p){
 return p.contactState==='sold'?'Agotado en el catálogo':p.contactState==='soldCatalog'?'Figura agotado; reposición a confirmar':p.contactState==='available'?'Disponible en catálogo (sujeto a confirmación)':'Disponibilidad por confirmar'
}
const sold=p=>['sold','soldCatalog'].includes(p.contactState)
export function productPrice(p,rate,promotions=[],daily=null){
 if(sold(p)||!positive(p.contactPrice))return null
 const base=p.contactPrice, promo=p.contactState==='available'?promotionForProduct({...p,agotado:false},promotions):null
 const dailyPrice=p.contactState==='available'&&Number(daily?.id)===Number(p.id)&&positive(daily.precio)?Math.min(base,Number(daily.precio)):base
 const usd=promo?.count===1?Math.min(dailyPrice,promo.price):dailyPrice
 return {usd,bs:formatBs(base,rate),special:usd<base,combo:promo?.count>=2?promo:null}
}
function priceText(pr){
 return pr?'Precio estimado: '+money(pr.usd)+' en divisas'+(pr.special?' (precio especial)':'')+' / '+pr.bs+(pr.combo?'\nPromoción: '+clean(pr.combo.name)+' · '+pr.combo.count+' por '+money(pr.combo.price)+' en divisas. Sujeto a condiciones.':''):'Precio a confirmar'
}
export function productConsultation(p,url,rate,promotions=[],daily=null,quantity=1){
 const name=productName(p),pr=productPrice(p,rate,promotions,daily)
 return ['¡Hola, Kiki Fragancia! '+(sold(p)?'Vi esta fragancia agotada en su catálogo.':'Me interesa esta fragancia de su tienda online.'),'','*'+name+'*','Estado: '+stockText(p),...(!sold(p)?[priceText(pr),'Cantidad: '+Math.max(1,Math.floor(Number(quantity)||1))]:[]),'',sold(p)?'¿Saben cuándo podría volver a estar disponible o me recomiendan una alternativa?':'¿Me confirman disponibilidad y precio final?',url].join('\n')
}
export function productShare(p,url,rate,promotions=[],daily=null){
 const title=productName(p),pr=productPrice(p,rate,promotions,daily)
 return {title,text:['Mira esta fragancia en Kiki Fragancia:','',title,'Estado: '+stockText(p),...(!sold(p)?[priceText(pr)]:[]),'','Consulta el estado actualizado en la tienda:'].join('\n'),url}
}
export function shareText(data){return [data.text,data.url].filter(Boolean).join('\n')}
export function cartQuote(items,promotions=[]){
 const eligible=items.filter(p=>p.contactState==='available'&&positive(p.contactPrice)).map(p=>({...p,agotado:false,precioUSD:p.contactPrice}))
 const excluded=items.length-eligible.length
 return {...calculateCartPromotions(eligible,'usd',promotions),eligible,excluded}
}
export function cartConsultation(items,rate,promotions=[],urlFor){
 const q=cartQuote(items,promotions)
 const lines=items.map(p=>['• '+productName(p)+' ×'+p.quantity,'  '+stockText(p),...(!sold(p)&&positive(p.contactPrice)?['  Precio individual estimado: '+money(p.contactPrice)+' / '+formatBs(p.contactPrice,rate)]:[]),'  '+urlFor(p)].join('\n'))
 const byId=new Map(q.eligible.map(item=>[String(item.id),item]))
 const offers=q.applied.length?['','*Promociones estimadas en divisas*',...q.applied.map(p=>'• '+clean(p.label)+': '+p.count+' por '+money(p.price)+(p.count>1?'\n  '+p.products.map(id=>byId.get(String(id))).filter(Boolean).map(productName).join(' + '):''))]:[]
 const totals=q.eligible.length?['','*'+(q.excluded?'Subtotal de artículos con disponibilidad indicada':'Total estimado')+'*','Divisas: '+money(q.total),'Bolívares: '+formatBs(q.subtotal,rate),'Promociones exclusivas en divisas.']:[]
 return ['¡Hola, Kiki Fragancia! Preparé una selección en su tienda online y quisiera consultar mi pedido.','','*Mi selección*',...lines,...offers,...totals,...(q.excluded?['','Hay artículos agotados o pendientes de verificar; no están incluidos en los importes anteriores.']:[]),'','¿Me confirman existencias, precio final y opciones de entrega?'].join('\n')
}
export function comboConsultation(promo,chosen=[]){
 const models=new Map()
 for(const {product} of chosen)if(product&&product.agotado!==true&&!models.has(String(product.id)))models.set(String(product.id),product)
 const lines=[...models.values()].slice(0,promo.count).map(product=>'• '+productName(product)+' ×1')
 return ['¡Hola, Kiki Fragancia! Me interesa esta promoción de su tienda online.','','*'+clean(promo.name)+'*',promo.count+' fragancias diferentes por '+money(promo.price)+' · Exclusivo en divisas',...(lines.length?['','Mi selección:',...lines]:[]),'','¿Me confirman los modelos disponibles y las condiciones de la promoción?',STORE_URL+'/promociones/'+encodeURIComponent(promo.id)].join('\n')
}
