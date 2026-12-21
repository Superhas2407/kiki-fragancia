import assert from 'node:assert/strict'
import { getRetailPrice, formatBs } from '../src/lib/retail-prices.js'
import { calculateCartPromotions } from '../src/lib/cart-promotions.js'
import { readFileSync } from 'node:fs'
import { getComboSelection, adjustComboSelection } from '../src/lib/combo-selection.js'
import { sanitizePromotions, buildPromotionCards } from '../src/data/store-promotions.js'
const home=readFileSync('src/pages/Landing.jsx','utf8')
const promo=readFileSync('src/components/BlackFridaySection.jsx','utf8')
const styles=readFileSync('src/index.css','utf8')
const app=readFileSync('src/App.jsx','utf8')
const header=readFileSync('src/components/Header.jsx','utf8')
const bottom=readFileSync('src/components/BottomNav.jsx','utf8')
const ann=readFileSync('src/components/AnnouncementBar.jsx','utf8')
const provider=readFileSync('src/context/PromotionsContext.jsx','utf8')
const api=readFileSync('api/promotions.js','utf8')
assert.match(provider,/fetch\('\/api\/promotions'/)
assert.match(api,/active == true/)
assert.match(api,/useCdn: false/)
assert.match(api,/no-store/)
assert.doesNotMatch(api,/token\s*:/)
const store=readFileSync('src/pages/Tienda.jsx','utf8')
assert.doesNotMatch(home,/landing-sticky-cta|showingPromos/)
assert.match(home,/<Hero\s*\/>\s*<BlackFridaySection\s*\/>\s*<QuickGenero\s*\/>/)
assert.match(promo,/if\s*\(!campaigns\.length && !full\)\s*return null/)
assert.match(promo,/buildPromotionCards\(products, promotions\)/)
assert.match(promo,/resolveProductImage\(p, 480\)/)
assert.match(promo,/Armar combo/)
assert.match(promo,/priceText/)
assert.match(promo,/aria-pressed=\{activeFilter === value\}/)
assert.match(app,/path="\/promociones" element=\{<PromotionsPage/)
assert.match(header,/to="\/promociones" className="header-promo-link" aria-current=/)
assert.match(bottom,/to="\/promociones" className=\{\x60bottom-nav-item bottom-nav-promos/)
assert.match(header,/mobile-account-sheet/)
assert.match(header,/mobile-header-actions/)
assert.doesNotMatch(header,/className=\{\x60kiki-mobile-menu/)
assert.doesNotMatch(bottom,/signOut/)
assert.match(ann,/ann-mobile-content/)
assert.match(promo,/usePromotionsStatus/)
assert.match(ann,/promotions\.length > 0/)
assert.doesNotMatch(ann,/Black Friday/)
assert.match(store,/promotion\.id === requestedPromotion/)
assert.doesNotMatch(promo,/promo-campaign--featured|shown\[0\]/)
assert.match(promo,/shown\.map\(campaign => <CampaignCard/)
assert.match(promo,/<details className="promo-campaign-details">/)
assert.match(styles,/\.promo-campaign-grid \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
assert.match(styles,/\.promo-campaign-photos \{ height: clamp\(117px, 34vw, 173px\)/)
assert.match(styles,/\.promo-campaign-grid/)
assert.match(styles,/@media \(max-width: 767px\)/)
assert.doesNotMatch(promo,/<img[^>]+logo/i)
const now='2026-12-19T12:00:00Z'
const rows=[
 {id:'combo',name:'Combo',active:true,count:3,priceUSD:60,productIds:[1,2,3]},
 {id:'one',name:'Especial',active:true,count:1,priceUSD:20,productIds:[4]},
 {id:'sold-out',name:'Agotado',active:true,count:2,priceUSD:50,productIds:[5]},
 {id:'expired',name:'Vencido',active:true,count:2,priceUSD:50,productIds:[6],endsAt:'2026-12-01'},
 {id:'inactive',name:'Inactiva',active:false,count:2,priceUSD:50,productIds:[7]},
 {id:'missing',name:'Sin producto',active:true,count:2,priceUSD:50,productIds:[99]}
]
const products=[{id:1},{id:2,agotado:true},{id:3},{id:4},{id:5,agotado:true},{id:6},{id:7}]
const cards=buildPromotionCards(products,sanitizePromotions(rows,now))
assert.deepEqual(cards.map(p=>p.id),['combo','one'])
assert.deepEqual(cards[0].products.map(p=>p.id),[1,3])
assert.equal(cards[0].price,60)
assert.equal(cards[0].count,3)
assert.deepEqual(buildPromotionCards(products,[]),[])
assert.deepEqual(buildPromotionCards([],sanitizePromotions(rows,now)),[])
console.log('Promotions showcase: above-the-fold entry, responsive cards, exact campaign route, live eligibility, no expired/disabled/sold-out offers.')

const comboPage=readFileSync('src/pages/ArmarCombo.jsx','utf8')
const card=readFileSync('src/components/VitrinaCard.jsx','utf8')
assert.match(comboPage,/combo-mobile-summary/)
assert.match(comboPage,/ComboBuilder key=\{promoId\}/)
assert.match(comboPage,/adjustComboSelection\(prev, eligible/)
assert.doesNotMatch(comboPage,/setCurrency|Cambia a REF/)
assert.match(comboPage,/Exclusivo en divisas/)
assert.match(comboPage,/verified\.total !== promo\.count/)
assert.match(card,/vitrina-status-chip--combo/)
assert.match(card,/vitrina-status-chip--sold/)
assert.match(card,/Precio individual/)
let selection={}
const eligible=[{id:1},{id:2}]
selection=adjustComboSelection(selection,eligible,1,1,2)
selection=adjustComboSelection(selection,eligible,1,1,2)
selection=adjustComboSelection(selection,eligible,2,1,2)
assert.equal(getComboSelection(selection,eligible).total,2)
assert.deepEqual(selection,{1:2})
selection=adjustComboSelection(selection,eligible,1,-1,2)
selection=adjustComboSelection(selection,eligible,2,1,2)
assert.deepEqual(selection,{1:1,2:1})
assert.equal(getComboSelection(selection,[{id:1}]).total,1)
assert.deepEqual(adjustComboSelection(selection,[{id:1}],2,1,2),{1:1})
console.log('Combo selection caps, repeats, removal and live eligibility validated.')

assert.match(header,/mobile-theme-toggle/)
assert.match(header,/Cambiar a modo claro/)
assert.match(ann,/ann-mobile-track/)
assert.match(ann,/MobileTicker showPromos/)
assert.match(styles,/@keyframes kiki-mobile-ticker/)
assert.match(styles,/animation: kiki-mobile-ticker 42s linear infinite/)
assert.match(styles,/:root:not\(\[data-theme='warm'\]\) \.combo-builder/)

assert.doesNotMatch(header,/onClick=\{\(\) => setCurrency|mobile-header-currency|header-currency-mobile/)
assert.match(card,/COMBO · DIVISAS/)
assert.match(card,/PROMO DIVISAS/)
assert.match(card,/formatBs\(minPrice, tasa\)/)
const detail=readFileSync('src/pages/ProductDetail.jsx','utf8')
const cart=readFileSync('src/components/CartDrawer.jsx','utf8')
assert.match(detail,/Pago en bolívares/)
assert.match(cart,/formatBs\(pricing.subtotal, tasa\)/)
assert.match(cart,/Total en divisas/)

// The single-promo amount is never used as the Bs base.
const normal={id:1,precioUSD:40,quantity:2}
const special={id:'special', active:true, count:1, price:30, productIds:[1], name:'Especial'}
assert.deepEqual(getRetailPrice(normal,special,1000),{base:40,usd:30,bs:formatBs(40,1000),special:true})
assert.equal(getRetailPrice(normal,{...special,count:2},1000).usd,40)
assert.equal(formatBs(40,null),'Bs. a confirmar')
assert.equal(calculateCartPromotions([normal],'usd',[special]).total,60)
assert.equal(calculateCartPromotions([normal],'bs',[special]).total,80)
console.log('Dual prices: individual campaign amount in divisas and undiscounted bolivar base verified.')

assert.match(card,/vitrina-status-chip--divisa/)
assert.match(detail,/pd-note-layer/)
assert.match(detail,/pd-accord-meter/)
assert.match(detail,/pd-wear-option/)
assert.match(detail,/pd-related--retail/)
assert.match(detail,/const notasSinEtapa/)
assert.doesNotMatch(detail,/ACORDES_POR_PRODUTO_FALLBACK|DEFAULT_CUANDO/)
const retailRate=readFileSync('api/retail-rate.js','utf8')
assert.match(retailRate,/tasaManual/)
assert.doesNotMatch(retailRate,/token\s*:|dolarapi/)
