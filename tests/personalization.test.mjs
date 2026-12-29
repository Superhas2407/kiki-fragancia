import test from 'node:test'
import assert from 'node:assert/strict'
import {recordRecent,recentProducts,rankPersonalized,productAffinity} from '../src/lib/personalization.js'
const a={id:1,house:'A',name:'First',precioUSD:30,acordes:['cítrico','fresco','amaderado'],familia:'Cítrica'}
const b={id:2,house:'B',name:'Second',precioUSD:50,acordes:['cítrico','fresco','ámbar'],familia:'Cítrica'}
const c={id:3,house:'C',name:'Third',precioUSD:10,acordes:['dulce','floral'],familia:'Floral'}
const d={...b,id:4,ml:200}
const e={...b,id:5,house:'E',name:'Sold',agotado:true}
const all=[a,b,c,d,e]
test('recent views most recent, deduplicated, bounded',()=>{assert.deepEqual(recordRecent(['1','2'],2),['2','1']);assert.equal(recordRecent(Array.from({length:12},(_,i)=>String(i+1)),50).length,12);assert.deepEqual(recentProducts(['2','1','99'],all,1),[b])})
test('no preferences means no invented recommendations',()=>{assert.deepEqual(rankPersonalized(all,null,[],[]),[])})
test('recommendation uses favorites and excludes owned, same variants and stockouts',()=>{const out=rankPersonalized(all,null,[],[1]);assert.equal(out.length,1);assert.equal(out[0].product.id,2);assert.ok(out[0].reasons[0].includes('First'))})
test('profile matches and eligibility respected',()=>{const out=rankPersonalized(all,{familia:['citrica']},[a],[],{},{},{eligibleIds:[2,3,4]});assert.equal(out.length,1);assert.equal(out[0].product.id,2)})
test('collection similarity offers actual compare target',()=>{const info=productAffinity(b,all,{acorde:['fresco']},[a],[]);assert.equal(info.pref.matches.length,1);assert.equal(info.comparable.id,1);assert.equal(productAffinity(a,all,null,[a],[]).owned,true)})
test('single widespread accord alone is not a recommendation',()=>{const x={...c,acordes:['cítrico','floral']};assert.deepEqual(rankPersonalized([a,x],null,[],[1]),[])})
