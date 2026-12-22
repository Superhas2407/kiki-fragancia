import test from 'node:test'
import assert from 'node:assert/strict'
import {purchaseItem,checkedLines,validatePurchase,parsePurchaseStatus,currentPurchaseProduct,addPurchasedPerfume,mergePurchasePages} from '../src/lib/purchases.js'
const perfume={id:12,house:'Afnan',name:'Turathi Blue',ml:90}
const line=purchaseItem(perfume,2)
const input={code:'KF-1234567890ABCDEF',receipt:'FACT-123',channel:'store',amount:'45.00',verified:true}
const sale={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',receipt:input.receipt,channel:'store',amountCents:4500,points:0,date:'2026-12-22T12:00:00Z',reversed:false,items:[line]}
const status={enabled:true,code:input.code,purchases:[sale],hasMore:false}
test('receipt includes exact products and explicit verification',()=>{assert.deepEqual(validatePurchase(input,[line]),{p_code:input.code,p_receipt:input.receipt,p_amount_cents:4500,p_channel:'store',p_items:[line]});assert.equal(validatePurchase({...input,verified:false},[line]),null);assert.equal(validatePurchase(input,[]),null)})
test('reject invalid quantities and duplicates',()=>{assert.equal(purchaseItem(perfume,51),null);assert.equal(purchaseItem(perfume,0),null);assert.equal(checkedLines([line,line]),null);assert.equal(purchaseItem({...perfume,id:'bad'}),null)})
test('parse own verified purchase data without assuming points',()=>{assert.deepEqual(parsePurchaseStatus(status),status);assert.deepEqual(parsePurchaseStatus({enabled:false,code:null,purchases:[],hasMore:false}),{enabled:false,code:null,purchases:[],hasMore:false});assert.throws(()=>parsePurchaseStatus({...status,code:null}));assert.throws(()=>parsePurchaseStatus({...status,purchases:[{...sale,amountCents:-5}]}))})
test('reject malformed rows and allow historic rows without line items',()=>{assert.throws(()=>parsePurchaseStatus({...status,purchases:[{...sale,items:[line,line]}]}));assert.equal(parsePurchaseStatus({...status,purchases:[{...sale,items:[]}]}).purchases[0].items.length,0)})
test('re-buy matches the same catalogue identity and volume',()=>{assert.equal(currentPurchaseProduct(line,[perfume]),perfume);assert.equal(currentPurchaseProduct(line,[{...perfume,ml:100}]),null);assert.equal(currentPurchaseProduct(line,[{...perfume,name:'Different'}]),null)})
test('collection adds one explicit recorded item, not client-provided substitution',()=>{const added=addPurchasedPerfume([],sale,{...line,name:'Wrong'});assert.equal(added[0].name,perfume.name);assert.equal(added.length,1);assert.deepEqual(addPurchasedPerfume(added,sale,line),added);assert.deepEqual(addPurchasedPerfume([],{...sale,reversed:true},line),[]);assert.deepEqual(addPurchasedPerfume([],sale,{...line,productId:99}),[])})
test('limit and page merging',()=>{const full=Array.from({length:30},(_,i)=>({id:i+100,house:'Brand',name:'Perfume '+i}));assert.equal(addPurchasedPerfume(full,sale,line).length,30);assert.deepEqual(mergePurchasePages([sale],[sale,{...sale,id:'second'}]).map(x=>x.id),[sale.id,'second'])})
