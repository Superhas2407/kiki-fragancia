import test from 'node:test'
import assert from 'node:assert/strict'
import {TIERS,REWARDS_CATALOG,tierForSpend,tierProgress,earnedUnits,pointsFromUnits} from '../src/lib/rewards-tiers.js'
import {parseRewardsStatus} from '../src/lib/rewards.js'
test('exact levels at thresholds and just below',()=>{
 for(const [c,id] of [[0,'classic'],[14999,'classic'],[15000,'gold'],[39999,'gold'],[40000,'black'],[74999,'black'],[75000,'prive']])assert.equal(tierForSpend(c).id,id)
 assert.equal(tierProgress(20000).remainingCents,20000)
 assert.equal(tierProgress(75000).progress,100)
})
test('approved point earnings across the four tiers',()=>{
 assert.deepEqual(TIERS.map(t=>pointsFromUnits(earnedUnits(38000,t.id)).points),[19,25,31,38])
 assert.deepEqual(TIERS.map(t=>pointsFromUnits(earnedUnits(100000,t.id)).points),[50,66,83,100])
})
test('fraction carry is exact and reversal subtracts original units',()=>{
 const first=earnedUnits(900,'classic'),second=earnedUnits(1100,'classic')
 assert.deepEqual(pointsFromUnits(first+second),{points:1,remainder:0})
 assert.deepEqual(pointsFromUnits(first+second-first),pointsFromUnits(second))
 for(const tier of TIERS)assert.equal(earnedUnits(tier.centsPerPoint,tier.id),6000)
})
test('upgrading does not retroactively multiply awards',()=>{
 const old=earnedUnits(15000,'classic'),next=earnedUnits(1500,'gold')
 assert.equal(pointsFromUnits(old+next).points,8)
})
test('invalid amounts and levels never produce points',()=>{
 for(const amount of [-1,0,1.5,10000001,NaN])assert.throws(()=>earnedUnits(amount,'classic'))
 assert.throws(()=>earnedUnits(100,'fake'))
 assert.throws(()=>pointsFromUnits(-1))
})
test('catalog is preview only; status is authoritative and fail closed',()=>{
 assert.deepEqual(REWARDS_CATALOG.map(r=>r.points),[10,25,40,60,80,120,160])
 const payload={enabled:true,policyVersion:2,redemptionEnabled:false,member:{code:'KF-0123456789ABCDEF',balance:3,balanceUnits:18000,qualifyingCents:20000,tier:'gold',history:[]}}
 assert.equal(parseRewardsStatus(payload).member.tier,'gold')
 assert.throws(()=>parseRewardsStatus({...payload,redemptionEnabled:true}))
 assert.throws(()=>parseRewardsStatus({...payload,member:{...payload.member,tier:'black'}}))
 assert.throws(()=>parseRewardsStatus({...payload,member:{...payload.member,balance:4}}))
})


test('reward progress is bounded and only reflects whole verified points',async()=>{
 const {rewardProgress}=await import('../src/lib/rewards-tiers.js')
 assert.deepEqual(rewardProgress(0,25),{reached:false,remaining:25,percent:0})
 assert.deepEqual(rewardProgress(24,25),{reached:false,remaining:1,percent:96})
 assert.deepEqual(rewardProgress(25,25),{reached:true,remaining:0,percent:100})
 assert.deepEqual(rewardProgress(200,25),{reached:true,remaining:0,percent:100})
 assert.throws(()=>rewardProgress(-1,25))
 assert.throws(()=>rewardProgress(24.5,25))
})


test('privileges are cumulative, display-only, and ordered by approved tiers',async()=>{
 const {tierPrivileges}=await import('../src/lib/rewards-tiers.js')
 const classic=tierPrivileges('classic'),gold=tierPrivileges('gold'),black=tierPrivileges('black'),prive=tierPrivileges('prive')
 assert.equal(classic.inherited.length,0)
 assert.equal(classic.next.tier.id,'gold')
 assert.equal(gold.inherited[0].tier.id,'classic')
 assert.deepEqual(black.inherited.map(g=>g.tier.id),['classic','gold'])
 assert.deepEqual(prive.inherited.map(g=>g.tier.id),['classic','gold','black'])
 assert.equal(prive.next,null)
 assert.equal(prive.own.find(b=>b.id==='birthday-detail').title,'Detalle de cumpleaños')
 assert.throws(()=>tierPrivileges('unknown'))
})
