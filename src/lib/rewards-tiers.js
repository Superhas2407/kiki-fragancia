// The ledger uses 6,000 units per point: exact at all four cents-per-point rates.
export const POINT_UNITS = 6000
export const TIERS = Object.freeze([
 Object.freeze({id:'classic',name:'Classic',thresholdCents:0,centsPerPoint:2000}),
 Object.freeze({id:'gold',name:'Gold',thresholdCents:15000,centsPerPoint:1500}),
 Object.freeze({id:'black',name:'Black',thresholdCents:40000,centsPerPoint:1200}),
 Object.freeze({id:'prive',name:'Privé',thresholdCents:75000,centsPerPoint:1000}),
])
export const REWARDS_CATALOG = Object.freeze([
 {points:10,label:'Muestra seleccionada',kind:'gift'},
 {points:25,label:'Descuento de $3',kind:'discount',amount:3},
 {points:40,label:'Descuento de $5',kind:'discount',amount:5},
 {points:60,label:'Decant seleccionado',kind:'gift'},
 {points:80,label:'Descuento de $10',kind:'discount',amount:10},
 {points:120,label:'Descuento de $15',kind:'discount',amount:15},
 {points:160,label:'Descuento de $20',kind:'discount',amount:20},
].map(Object.freeze))
export function tierForSpend(cents){
 if(!Number.isSafeInteger(cents)||cents<0)throw Error('Invalid qualifying spend')
 return TIERS.findLast(t=>cents>=t.thresholdCents)
}
export function tierProgress(cents){
 const tier=tierForSpend(cents),next=TIERS[TIERS.indexOf(tier)+1]??null
 return {tier,next,remainingCents:next?next.thresholdCents-cents:0,progress:next?Math.min(100,Math.floor((cents-tier.thresholdCents)*100/(next.thresholdCents-tier.thresholdCents))):100}
}
export function earnedUnits(amountCents,tierId){
 const tier=TIERS.find(t=>t.id===tierId)
 if(!tier||!Number.isSafeInteger(amountCents)||amountCents<1||amountCents>10000000)throw Error('Invalid purchase')
 return amountCents*(POINT_UNITS/tier.centsPerPoint)
}
export function pointsFromUnits(units){
 if(!Number.isSafeInteger(units)||units<0)throw Error('Invalid point units')
 return {points:Math.floor(units/POINT_UNITS),remainder:units%POINT_UNITS}
}
export function parseTieredMember(m){
 if(!m||!Number.isSafeInteger(m.qualifyingCents)||m.qualifyingCents<0||!Number.isSafeInteger(m.balanceUnits)||m.balanceUnits<0)throw Error('Invalid tier status')
 const progress=tierProgress(m.qualifyingCents)
 const balance=pointsFromUnits(m.balanceUnits)
 if(m.tier!==progress.tier.id||m.balance!==balance.points)throw Error('Inconsistent tier status')
 return {qualifyingCents:m.qualifyingCents,balanceUnits:m.balanceUnits,tier:m.tier}
}

export function rewardProgress(balance,points){
 if(!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(points)||points<1)throw Error('Invalid reward progress')
 return {reached:balance>=points,remaining:Math.max(0,points-balance),percent:Math.min(100,Math.floor(balance*100/points))}
}


// Display-only proposal. No perk grants, coupons or priority actions are issued here.
export const TIER_PRIVILEGES=Object.freeze({
 classic:Object.freeze([
  Object.freeze({id:'points',title:'Acumulación de puntos',description:'Tus compras verificadas generan puntos según tu nivel.'}),
  Object.freeze({id:'history',title:'Historial y recompensas',description:'Consulta tus compras, saldo y metas desde tu cuenta.'})
 ]),
 gold:Object.freeze([
  Object.freeze({id:'early-campaigns',title:'Acceso anticipado a campañas',description:'Opción de conocer promociones seleccionadas antes de su lanzamiento general.'}),
  Object.freeze({id:'new-arrivals',title:'Novedades primero',description:'Avisos de nuevas fragancias y colecciones seleccionadas, si aceptas recibirlos.'})
 ]),
 black:Object.freeze([
  Object.freeze({id:'priority-advice',title:'Asesoría prioritaria',description:'Prioridad en consultas de fragancias durante el horario de atención.'}),
  Object.freeze({id:'restock',title:'Avisos de reposición prioritarios',description:'Recibe avisos de referencias seleccionadas cuando vuelvan a estar disponibles; no implica una reserva.'})
 ]),
 prive:Object.freeze([
  Object.freeze({id:'personal-selection',title:'Selección personalizada',description:'Recomendaciones y novedades elegidas para tu perfil olfativo.'}),
  Object.freeze({id:'birthday-detail',title:'Detalle de cumpleaños',description:'Un detalle especial por definir, sujeto a disponibilidad y condiciones.'})
 ])
})
export function tierPrivileges(tierId){
 const index=TIERS.findIndex(t=>t.id===tierId)
 if(index<0)throw Error('Invalid privilege tier')
 return {
  own:TIER_PRIVILEGES[tierId],
  inherited:TIERS.slice(0,index).map(t=>({tier:t,benefits:TIER_PRIVILEGES[t.id]})),
  next:TIERS[index+1]?{tier:TIERS[index+1],benefit:TIER_PRIVILEGES[TIERS[index+1].id][0]}:null
 }
}
