const test=require('node:test'),assert=require('node:assert/strict')
const {verify,descriptor}=require('../qa/environment.cjs')
test('actual database proves the randomly owned cluster marker',()=>{assert.equal(verify().marker,descriptor().marker)})
test('wrong marker and inherited libpq options cannot authorize a database',()=>{
 const saved=process.env.PGOPTIONS;process.env.PGOPTIONS="-c neon.qa_instance="+'0'.repeat(64)
 try{assert.throws(()=>verify({...descriptor(),marker:'0'.repeat(64)}),/marker mismatch/)}finally{if(saved===undefined)delete process.env.PGOPTIONS;else process.env.PGOPTIONS=saved}
})
test('outage flag alone cannot bypass verification for mutation tests',()=>{
 process.env.QA_EXPECT_OUTAGE='1'
 try{assert.throws(()=>verify({...descriptor(),marker:'0'.repeat(64)}),/marker mismatch/)}finally{delete process.env.QA_EXPECT_OUTAGE}
})
