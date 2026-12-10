require('../qa/environment.cjs').verify()
const test = require('node:test')
const assert = require('node:assert/strict')
const { createHmac } = require('node:crypto')
const db = require('../../lib/db').default
const auth = require('../../lib/authGuard')
const { rateLimit, getIP } = require('../../lib/rateLimit')
const { adminRedirect } = require('../../lib/adminRedirect')
const { renderMarkdown } = require('../../lib/md')
const { publicRecord } = require('../../lib/evidence/content')
const { publicCertification, validCertificationUrls } = require('../../lib/certificationSecurity')
const login = require('../../pages/api/auth/check').default
const logout = require('../../pages/api/auth/logout').default
const { contentRoute } = require('../../lib/evidence/contentRoute')
const { authorize } = require('../../lib/evidence/request')
const request = (body = {}, token, method = 'POST') => ({ body, method, query: {}, cookies: { admin_session: token }, headers: { host: 'localhost:3199', origin: 'http://localhost:3199', 'content-type': 'application/json' }, socket: { remoteAddress: '127.0.0.1' } })
function response() {
  return { statusCode: 200, headers: {}, setHeader(k,v) { this.headers[k] = v }, status(c) { this.statusCode=c; return this }, json(v) { this.body=v; return this }, end() { return this } }
}
async function call(handler, req) { const res=response(); await handler(req,res); return res }
const digest = token => createHmac('sha256', process.env.SESSION_SECRET).update(token).digest('hex')

test('isolated security regressions', async t => {
  const url = new URL(process.env.DATABASE_URL || 'http://invalid')
  assert.equal(process.env.QA_DISPOSABLE, '1')
  assert.equal(url.hostname, '127.0.0.1')
  assert.ok(url.pathname.startsWith('/neon_security_'))
  const baseline = await db.query('SELECT token_hash FROM admin_sessions')
  const createdTokens=[]; const contentIds=[]
  async function token() { const v=await auth.makeToken(); createdTokens.push(digest(v)); return v }
  try {
    await t.test('password success, incorrect, absent and malformed credentials', async () => {
      assert.equal(await auth.verifyPassword('disposable-test-password'), true)
      for (const p of ['', null, {}, [], 12, 'wrong', 'a'.repeat(1025)]) assert.equal(await auth.verifyPassword(p), false)
    })
    await t.test('rotated random identifiers, tampering and missing cookies', async () => {
      const first=await token(), second=await token()
      assert.notEqual(first,second)
      assert.equal(await auth.checkAuth(request({},first)),true)
      assert.equal(await auth.checkAuth(request({},first.slice(0,-1)+'z')),false)
      assert.equal(await auth.checkAuth(request()),false)
      assert.equal(await auth.checkAuth(request({},'a'.repeat(64)+'.1234567890.sig')),false)
      const stored = await db.query('SELECT token_hash FROM admin_sessions WHERE token_hash=$1',[digest(first)])
      assert.notEqual(stored.rows[0].token_hash, first)
    })
    await t.test('absolute and idle expiration enforced by database', async () => {
      for (const field of ['expires_at','last_seen_at']) {
        const value=await token()
        await db.query(`UPDATE admin_sessions SET ${field}=NOW()-INTERVAL '25 hours' WHERE token_hash=$1`,[digest(value)])
        assert.equal(await auth.checkAuth(request({},value)),false)
      }
    })
    await t.test('individual revocation and credential rotation invalidate sessions', async () => {
      const a=await token(), b=await token()
      await auth.revokeSession(request({},a))
      assert.equal(await auth.checkAuth(request({},a)),false)
      assert.equal(await auth.checkAuth(request({},b)),true)
      const original=process.env.ADMIN_PASSWORD_HASH
      process.env.ADMIN_PASSWORD_HASH=original.replace('ab'.repeat(16),'ef'.repeat(16))
      assert.equal(await auth.checkAuth(request({},b)),false)
      process.env.ADMIN_PASSWORD_HASH=original
    })
    await t.test('login creates HttpOnly session, rejects bad input and cross-origin requests', async () => {
      await db.query("DELETE FROM rate_limits WHERE ip='auth:127.0.0.1'")
      for (const password of [undefined, {}, 'wrong']) assert.equal((await call(login,request({password}))).statusCode,password==='wrong'?401:400)
      const cross=request({password:'disposable-test-password'});cross.headers.origin='https://evil.invalid'
      assert.equal((await call(login,cross)).statusCode,403)
      const res=await call(login,request({password:'disposable-test-password'}))
      assert.equal(res.statusCode,200)
      assert.match(res.headers['Set-Cookie'],/HttpOnly.*SameSite=Strict/)
      const value=res.headers['Set-Cookie'].match(/admin_session=([a-f0-9]+)/)[1];createdTokens.push(digest(value))
      assert.equal(await auth.checkAuth(request({},value)),true)
      const out=await call(logout,request({},value))
      assert.equal(out.statusCode,200);assert.match(out.headers['Set-Cookie'],/Max-Age=0/)
      assert.equal(await auth.checkAuth(request({},value)),false)
    })
    await t.test('authentication throttles, isolates contact counters and fails closed', async () => {
      const key='security-regression'
      await db.query('DELETE FROM rate_limits WHERE ip IN ($1,$2)', ['auth:'+key,'contact:'+key])
      const counts=await Promise.all(Array.from({length:7},()=>rateLimit(key,{scope:'auth',max:5,windowMs:60000})))
      assert.equal(counts.filter(Boolean).length,2)
      assert.equal(await rateLimit(key,{scope:'contact',max:3,windowMs:60000}),false)
      await db.query("UPDATE rate_limits SET reset_at=NOW()-INTERVAL '1 second' WHERE ip=$1",['auth:'+key])
      assert.equal(await rateLimit(key,{scope:'auth',max:5,windowMs:60000}),false)
      const original=db.query;db.query=async()=>{throw new Error('simulated outage')}
      try {
        await assert.rejects(rateLimit(key,{scope:'auth',max:5,windowMs:60000}))
        assert.equal((await call(login,request({password:'disposable-test-password'}))).statusCode,503)
        assert.equal(await auth.checkAuth(request({},'a'.repeat(64))),false)
      } finally {db.query=original}
      await db.query('DELETE FROM rate_limits WHERE ip IN ($1,$2)', ['auth:'+key,'contact:'+key])
      await db.query("UPDATE rate_limits SET count=5 WHERE ip='auth:127.0.0.1'")
      assert.equal((await call(login,request({password:'disposable-test-password'}))).statusCode,429)
    })
    await t.test('forwarded client headers cannot bypass direct local limits', () => {
      assert.equal(getIP({headers:{'x-forwarded-for':'1.2.3.4'},socket:{remoteAddress:'127.0.0.1'}}),'127.0.0.1')
    })
    await t.test('shared authorization rejects anonymous and cross-origin mutations', async () => {
      assert.equal(await authorize(request(),response()),false)
      const value=await token()
      for (const origin of ['https://evil.invalid','null','http://localhost:3199.evil.invalid', 'https://localhost:3199']) {
        const req=request({},value);req.headers.origin=origin
        const res=response(); assert.equal(await authorize(req,res),false);assert.equal(res.statusCode,403)
      }
      const spoof=request({},value);spoof.headers.origin='https://localhost:3199';spoof.headers['x-forwarded-proto']='https'
      assert.equal(await authorize(spoof,response()),false)
      const req=request({},value);req.headers['content-type']='application/jsonp'
      assert.equal(await authorize(req,response()),false)
      assert.equal(await authorize(request({},value),response()),true)
    })
    await t.test('every legacy and evidence mutation handler enforces authentication and origin', async () => {
      const value=await token()
      for (const [file,method] of [
        ['admin/create-tag','POST'],['admin/create-cert','POST'],['tags/[id]','PATCH'],
        ['certifications/[id]','PATCH'],['admin/create','POST'],['admin/notes/create','POST'],
        ['admin/upload-image','POST'],['admin/evidence/sign','POST'],['admin/evidence/complete','POST'],
        ['admin/evidence/[id]','PATCH'],['writeups/[id]','PATCH'],['notes/[id]','PATCH'],
      ]) {
        const handler=require('../../pages/api/'+file+'.js').default
        const req=request({},undefined,method);if(file.includes('[id]'))req.query.id='11111111-1111-4111-8111-111111111111'
        assert.equal((await call(handler,req)).statusCode,401,file)
        req.cookies.admin_session=value;req.headers.origin='https://evil.invalid'
        assert.equal((await call(handler,req)).statusCode,403,file)
      }
    })
    await t.test('public field projection and unsafe certification URLs', () => {
      const result=publicRecord({id:'a',title:'safe',evidence_ids:['private'],internal_secret:'hidden',refs:[]})
      assert.equal(result.internal_secret,undefined);assert.equal(result.evidence_ids,undefined)
      assert.equal(publicCertification({ name:'Public', internal_secret:'hidden' }).internal_secret,undefined)
      for (const url of ['javascript:alert(1)','data:text/html,x','//evil.invalid','https://user:pass@host/']) {
        assert.equal(validCertificationUrls({credential_url:url}),false)
        assert.equal(publicCertification({credential_url:url,badge_url:url}).credential_url,'')
      }
    })
    await t.test('notes and writeups enforce published/draft/deleted/nonexistent permissions', async () => {
      const value=await token()
      for (const kind of ['notes','writeups']) {
        const date=kind==='notes'?'note_date':'lab_date'
        const extra=kind==='notes'?'':",overview,attack_vector,exploitation_walkthrough,mitigation"
        const values=kind==='notes'?'':",'overview','attack','steps','mitigation'"
        for (const published of [false,true]) {
          const id=(await db.query(`INSERT INTO ${kind}(title,slug,category,${date},published${extra}) VALUES('Security fixture',$1,'Other',CURRENT_DATE,$2${values}) RETURNING id`,['security-'+kind+'-'+published+'-'+Date.now(),published])).rows[0].id
          contentIds.push([kind,id])
          const req=request({},undefined,'GET'); req.query.id=id
          const anon=await call(contentRoute(kind),req)
          assert.equal(anon.statusCode,published?200:404)
          req.cookies.admin_session=value
          assert.equal((await call(contentRoute(kind),req)).statusCode,200)
          await db.query(`DELETE FROM ${kind} WHERE id=$1`,[id])
          assert.equal((await call(contentRoute(kind),req)).statusCode,404)
        }
        for (const id of ['not-a-uuid','11111111-1111-4111-8111-111111111111']) {
          const req=request({},undefined,'GET'); req.query.id=id
          assert.equal((await call(contentRoute(kind),req)).statusCode,id==='not-a-uuid'?400:404)
        }
      }
    })
    await t.test('safe redirects are restricted to configured admin routes', () => {
      for (const value of ['https://evil.invalid','//evil.invalid','/qa-admin/../login','/qa-admin/%2e%2e/login','/qa-admin\\evil','/other',[],null]) assert.equal(adminRedirect(value,'qa-admin'),'/qa-admin')
      assert.equal(adminRedirect('/qa-admin/notes?page=2','qa-admin'),'/qa-admin/notes?page=2')
    })
    await t.test('stored Markdown scripts, HTML and URL attacks remain inert', () => {
      for (const raw of ['<script>alert(1)</script>','<img src=x onerror=alert(1)>','[attack](javascript:alert%281%29)','![x](data:image/svg+xml,x)','## <img onerror=alert(1)>']) {
        const html=renderMarkdown(raw)
        assert.doesNotMatch(html,/<script|<img[^>]*onerror|href="javascript:|src="data:/i)
      }
      const html=renderMarkdown('## Duplicate\n\n## Duplicate\n\n```sh\ncurl https://example.com\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |')
      assert.match(html,/section-duplicate-1/);assert.match(html,/<table>/);assert.match(html,/<code/)
    })
    await t.test('database draft defaults and migration idempotence', async () => {
      const fs=require('node:fs')
      await db.query(fs.readFileSync('db/migration_005.sql','utf8'))
      const {rows}=await db.query("SELECT column_default FROM information_schema.columns WHERE table_name IN ('notes','writeups') AND column_name='published'")
      assert.equal(rows.length,2);assert.ok(rows.every(row=>row.column_default==='false'))
    })
    assert.ok(baseline.rows.length>=0)
  } finally {
    for(const [kind,id] of contentIds) await db.query(`DELETE FROM ${kind} WHERE id=$1`,[id])
    await db.query('DELETE FROM admin_sessions WHERE token_hash=ANY($1::text[])',[createdTokens])
    await db.query("DELETE FROM rate_limits WHERE ip='auth:127.0.0.1'")
    await db.end()
  }
})
