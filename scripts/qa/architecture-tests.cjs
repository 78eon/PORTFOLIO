const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {analyze}=require('./architecture.cjs'),{scan}=require('./bundle-boundary.cjs')
test('browser boundary detects transitive Node/database imports and cycles',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'neon-architecture-'))
 try{
  fs.mkdirSync(path.join(root,'components'));fs.mkdirSync(path.join(root,'lib'))
  fs.writeFileSync(path.join(root,'components','Widget.js'),"import {x} from '@/lib/helper'; export default () => <p>{x}</p>")
  fs.writeFileSync(path.join(root,'lib','helper.js'),"import db from './db'; export const x=db")
  fs.writeFileSync(path.join(root,'lib','db.js'),"import pg from 'pg'; export default pg")
  assert.ok(analyze(root).client_server_violations.length)
  fs.mkdirSync(path.join(root,'server'));fs.writeFileSync(path.join(root,'server','index.js'),"export {default} from '../lib/db'")
  fs.writeFileSync(path.join(root,'components','Widget.js'),"import db from '@/server'; export default db")
  assert.ok(analyze(root).client_server_violations.some(chain=>chain.includes('server/index.js')))
  fs.writeFileSync(path.join(root,'lib','helper.js'),"export {x} from './other'")
  fs.writeFileSync(path.join(root,'lib','other.js'),"export {x} from './helper'")
  assert.ok(analyze(root).cycles.length)
 }finally{fs.rmSync(root,{recursive:true,force:true})}
})
test('bundle marker guard rejects a server secret name without printing its value',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'neon-bundle-'))
 try{
  fs.writeFileSync(path.join(root,'bad.js'),'process.env.SESSION_SECRET')
  fs.writeFileSync(path.join(root,'safe.js'),'console.log("safe")')
  assert.deepEqual(scan(root).map(p=>path.basename(p)),['bad.js'])
 }finally{fs.rmSync(root,{recursive:true,force:true})}
})
