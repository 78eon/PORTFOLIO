import test from 'node:test'
import assert from 'node:assert/strict'
import { contentPolicy } from '../../lib/csp.mjs'
test('enforced production scripts are same-origin only without unsafe-inline/eval',()=>{
 const policy=contentPolicy(true)
 assert.match(policy,/(?:^|; )script-src 'self';/)
 assert.match(policy,/script-src-attr 'none'/)
 assert.doesNotMatch(policy,/unsafe-eval/)
 assert.match(policy,/worker-src 'self'; media-src 'none'; object-src 'none'; base-uri 'none'/)
 assert.match(policy,/frame-ancestors 'none'/)
})
test('development allowances and image report candidate are explicit',()=>{
 assert.match(contentPolicy(false),/unsafe-eval/)
 assert.match(contentPolicy(false),/ws: wss:/)
 assert.doesNotMatch(contentPolicy(false),/upgrade-insecure-requests/)
 assert.match(contentPolicy(true,true),/img-src 'self' data: blob: https:\/\/res.cloudinary.com;/)
 assert.match(contentPolicy(true),/img-src 'self' data: blob: https:;/)
})
test('production build guard rejects the inline-bootstrap bundler and accepts Webpack',async()=>{
 const argv=process.argv,env=process.env.NODE_ENV
 try{
  process.env.NODE_ENV='production';process.argv=['node','next','build']
  await assert.rejects(import('../../next.config.mjs?unsupported-build'),/requires the external Webpack bootstrap/)
  process.argv.push('--webpack')
  assert.ok((await import('../../next.config.mjs?supported-build')).default)
 }finally{process.argv=argv;if(env===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=env}
})
