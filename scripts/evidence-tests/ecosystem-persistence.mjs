import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ECOSYSTEM_IDS,MAX_ECOSYSTEM_IDS,validEcosystemIds } from '../../lib/ecosystem/ids.js'
import { contentInput } from '../../lib/api/validation.js'
import { reportInput } from '../../server/reportValidation.js'
import { emptyReport } from '../../lib/reports/contracts.js'
import { searchInput } from '../../server/publicSearch.js'
import { publicReport } from '../../server/reportRepository.js'

test('migration allowlist and application vocabulary remain identical',()=>{
 const sql=fs.readFileSync('db/migration_010.sql','utf8')
 const section=sql.match(/ids <@ ARRAY\[([\s\S]*?)\]::TEXT\[\]/)[1]
 const ids=[...section.matchAll(/'([^']+)'/g)].map(match=>match[1])
 assert.deepEqual(ids,ECOSYSTEM_IDS)
 assert.ok(sql.includes('cardinality(ids) <= '+MAX_ECOSYSTEM_IDS))
 assert.equal(ECOSYSTEM_IDS.length,new Set(ECOSYSTEM_IDS).size)
 assert.equal(ECOSYSTEM_IDS.length,24)
})
test('classification contracts accept empty, single and multiple stable IDs',()=>{
 for(const ids of [[],['bee'],['anglerfish','cuckoo','bee','raven']]){
  assert.equal(validEcosystemIds(ids),true)
  for(const kind of ['writeups','notes'])assert.deepEqual(contentInput({ecosystem_ids:ids},kind).ecosystem_ids,ids)
  assert.deepEqual(reportInput({...emptyReport(),title:'Synthetic test',ecosystem_ids:ids}).ecosystem_ids,ids)
 }
})
test('null, malformed, duplicate, oversized and unknown IDs fail closed',()=>{
 for(const ids of [null,undefined,'bee',{},['unknown'],['BEE'],['bee','bee'],['bee',null],[['bee']],ECOSYSTEM_IDS.slice(0,7)]){
  assert.equal(validEcosystemIds(ids),false)
  for(const kind of ['writeups','notes'])assert.throws(()=>contentInput({ecosystem_ids:ids},kind))
  if(ids!==undefined)assert.throws(()=>reportInput({...emptyReport(),title:'Synthetic test',public_ecosystem_ids:ids}))
 }
})
test('public report only discloses separately approved public classifications',()=>{
 const row={...emptyReport(),id:'synthetic',published:true,classification:'public',ecosystem_ids:['tiger'],public_ecosystem_ids:['bee']}
 const safe=publicReport(row)
 assert.deepEqual(safe.ecosystem_ids,['bee']);assert.equal(Object.hasOwn(safe,'public_ecosystem_ids'),false)
 assert.equal(JSON.stringify(safe).includes('tiger'),false)
 assert.equal(publicReport({...row,published:false}),null)
 assert.deepEqual(reportInput({title:'Changed'},{...row,published:false}).public_ecosystem_ids,['bee'])
})

test('public search only accepts canonical explicit ecosystem filters',()=>{assert.equal(searchInput({ecosystem:'bee'}).ecosystem,'bee');for(const value of ['unknown',['bee'],null])assert.throws(()=>searchInput({ecosystem:value}))})
