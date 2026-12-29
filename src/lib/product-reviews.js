export const OCCASIONS={dia:'De día',noche:'De noche',diario:'Uso diario',especial:'Ocasiones especiales',calor:'Clima cálido',frio:'Clima fresco'}
export const REVIEW_STATUS={pending:'Pendiente de revisión',approved:'Aprobada',rejected:'No publicada'}
export const validProductId=id=>Number.isSafeInteger(Number(id))&&Number(id)>0
const score=n=>Number.isInteger(n)&&n>=1&&n<=5
const optional=n=>n===null||score(n)
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
const occasions=a=>Array.isArray(a)&&a.length<=5&&a.every(x=>Object.hasOwn(OCCASIONS,x))&&new Set(a).size===a.length
export const emptyReview=()=>({rating:0,duration:null,projection:null,value:null,occasions:[],comment:''})
export function reviewPayload(productId,form){
 if(!validProductId(productId)||!score(form.rating)||![form.duration,form.projection,form.value].every(optional)||!occasions(form.occasions)||typeof form.comment!=='string'||form.comment.length>500)return null
 return {p_product_id:Number(productId),p_rating:form.rating,p_duration:form.duration,p_projection:form.projection,p_value:form.value,p_occasions:form.occasions,p_comment:form.comment.trim()}
}
function parseReview(r){
 if(!uuid(r?.id)||!score(r.rating)||![r.duration,r.projection,r.value].every(optional)||!occasions(r.occasions)||typeof r.comment!=='string'||r.comment.length>500)throw Error('Invalid review')
 return {id:r.id,rating:r.rating,duration:r.duration,projection:r.projection,value:r.value,occasions:r.occasions,comment:r.comment}
}
function metric(m,max){
 if(!Number.isSafeInteger(m?.count)||m.count<0||m.count>max||(!m.count?m.average!==null:!Number.isFinite(m.average)||m.average<1||m.average>5))throw Error('Invalid metric')
 return {count:m.count,average:m.average}
}
export function parsePublicReviews(raw){
 if(raw?.enabled===false)return {enabled:false}
 if(raw?.enabled!==true||!Number.isSafeInteger(raw.count)||raw.count<0||(!raw.count?raw.average!==null:!Number.isFinite(raw.average)||raw.average<1||raw.average>5)||!Array.isArray(raw.reviews)||raw.reviews.length!==Math.min(12,raw.count))throw Error('Invalid review summary')
 const reviews=raw.reviews.map(r=>({...parseReview(r),date:typeof r.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)?r.date:null}))
 if(new Set(reviews.map(r=>r.id)).size!==reviews.length)throw Error('Duplicate reviews')
 return {enabled:true,count:raw.count,average:raw.average,metrics:Object.fromEntries(['duration','projection','value'].map(k=>[k,metric(raw.metrics?.[k],raw.count)])),reviews}
}
export function parseMyReview(raw,id){
 if(typeof raw?.enabled!=='boolean'||typeof raw.eligible!=='boolean'||(!raw.enabled&&raw.eligible))throw Error('Invalid eligibility')
 if(raw.review===null)return {enabled:raw.enabled,eligible:raw.eligible,review:null}
 if(Number(raw.review?.productId)!==Number(id)||!Object.hasOwn(REVIEW_STATUS,raw.review?.status))throw Error('Invalid private review')
 return {enabled:raw.enabled,eligible:raw.eligible,review:{...parseReview(raw.review),status:raw.review.status}}
}
export function parseReviewList(raw){
 if(typeof raw?.enabled!=='boolean'||!Array.isArray(raw.items)||raw.items.length>60)throw Error('Invalid review list')
 const items=raw.items.map(r=>{if(!validProductId(r.productId)||typeof r.eligible!=='boolean'||(r.status!==null&&(!Object.hasOwn(REVIEW_STATUS,r.status)||!score(r.rating)))||(r.status===null&&r.rating!==null))throw Error('Invalid account review');return {productId:Number(r.productId),eligible:r.eligible,status:r.status,rating:r.rating,house:typeof r.house==='string'?r.house:'',name:typeof r.name==='string'?r.name:'',ml:r.ml}})
 if(new Set(items.map(r=>r.productId)).size!==items.length)throw Error('Duplicate product')
 return {enabled:raw.enabled,items}
}
export function parseReviewQueue(raw){
 if(typeof raw?.authorized!=='boolean'||typeof raw.enabled!=='boolean'||!Array.isArray(raw.items)||raw.items.length>50)throw Error('Invalid queue')
 if(!raw.authorized)return {authorized:false,enabled:false,items:[]}
 return {authorized:true,enabled:raw.enabled,items:raw.items.map(r=>{if(!validProductId(r.productId)||!uuid(r.revision)||typeof r.eligible!=='boolean'||!Object.hasOwn(REVIEW_STATUS,r.status))throw Error('Invalid queue entry');return {...parseReview(r),productId:Number(r.productId),revision:r.revision,eligible:r.eligible,status:r.status}})}
}
