require('../qa/environment.cjs').verify()
const base=process.env.QA_BASE_URL||'http://localhost:3199'
const {Pool}=require('pg')
const {zipSync,strToU8}=require('fflate')
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
if(process.env.QA_DISPOSABLE!=='1')throw Error('Disposable local QA only')
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const db=new Pool({connectionString:process.env.DATABASE_URL}),owned=[]
 let phase='legitimate';const consoleMessages=[],allViolations=[]
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage(),errors=[],checks=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',message=>{if(['error','warning'].includes(message.type()))consoleMessages.push({phase,type:message.type(),message:message.text().slice(0,400)})})
 await page.exposeFunction('__recordCsp',event=>allViolations.push({phase,...event}))
 await context.addInitScript(()=>{window.__csp=[];document.addEventListener('securitypolicyviolation',e=>(function(){const event={directive:e.effectiveDirective,blocked:e.blockedURI,disposition:e.disposition};window.__csp.push(event);window.__recordCsp(event)})())})
 try {
  const note=(await db.query("INSERT INTO notes(title,slug,category,published,content) VALUES('Synthetic CSP note',$1,'Other',true,$2) RETURNING id",['s03-csp-'+Date.now(),'## Markdown fixture\n\n![Local image](/file.svg "Safe caption")\n\n[Reference](https://example.invalid)'])).rows[0];owned.push(['notes',note.id])
  const noteSlug=(await db.query('SELECT slug FROM notes WHERE id=$1',[note.id])).rows[0].slug
  const writeup=(await db.query("INSERT INTO writeups(title,slug,category,published,lab_date,overview,attack_vector,exploitation_walkthrough,mitigation,screenshots) VALUES('Synthetic CSP writeup',$1,'Other',true,CURRENT_DATE,'o','a','e','m',$2) RETURNING id,slug",['s03-csp-w-'+Date.now(),JSON.stringify([{url:'/file.svg',description:'Synthetic CSP image'}])])).rows[0];owned.push(['writeups',writeup.id])
  const cert=(await db.query("INSERT INTO certifications(name,issuer,issue_date,badge_url) VALUES('Synthetic CSP badge','Local fixture',CURRENT_DATE,'https://legacy-image.example/csp.png') RETURNING id")).rows[0];owned.push(['certifications',cert.id])
  await context.route('https://legacy-image.example/**',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADUlEQVQImWNgYGD4DwABBAEAfbLI3wAAAABJRU5ErkJggg==','base64')}))
  const routes=['/','/notes','/notes/'+noteSlug,'/writeups/'+writeup.slug,'/login','/privacy','/not-a-route']
  const headers=[]
  for(const route of routes){const res=await page.goto(base+route);await page.waitForTimeout(150)
   const h=res.headers();assert.ok(!h['content-security-policy'].includes("script-src 'self' 'unsafe-inline'"));assert.ok(!h['content-security-policy'].includes('unsafe-eval'));assert.ok(h['strict-transport-security']);headers.push({route,status:res.status(),csp:h['content-security-policy']})
   const inline=await page.locator('script:not([src])').evaluateAll(nodes=>nodes.filter(n=>n.type!=='application/json').map(n=>n.textContent))
   assert.deepEqual(inline,[],route+' executable inline scripts');assert.deepEqual((await page.evaluate(()=>window.__csp)).filter(v=>v.disposition==='enforce'),[],route);checks.push(route+' strict CSP/no inline/bootstrap violations')
  }
  await page.goto((base+'/notes/')+noteSlug)
  await page.getByRole('heading',{name:'Markdown fixture',exact:false}).waitFor()
  await page.locator('.prose-note img').scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>document.querySelector('.prose-note img')?.naturalWidth>0)
  assert.ok(await page.locator('.prose-note img').evaluate(img=>img.complete&&img.naturalWidth>0));checks.push('Markdown image/caption/reference under enforced CSP')
  await page.goto((base+'/writeups/')+writeup.slug)
  await page.getByRole('button',{name:'Expand Synthetic CSP image',exact:true}).click();assert.ok(await page.getByRole('dialog').isVisible());await page.keyboard.press('Escape');checks.push('image lightbox opens and closes with keyboard')
  await page.goto((base+'/'))
  const legacyImage=page.locator('img[src="https://legacy-image.example/csp.png"]');await legacyImage.scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('img[src="https://legacy-image.example/csp.png"]')?.naturalWidth>0);assert.ok(await legacyImage.evaluate(img=>img.complete&&img.naturalWidth>0))
  assert.ok((await page.evaluate(()=>window.__csp)).some(v=>v.disposition==='report'&&v.directive==='img-src'));checks.push('legacy HTTPS badge works; narrowed image policy is report-only')
  await db.query("DELETE FROM rate_limits WHERE ip LIKE 'contact:%'")
  const contact=await page.evaluate(async()=>{const r=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'CSP synthetic',email:'csp@example.invalid',message:'Local CSP check'})});return r.status})
  assert.equal(contact,201);checks.push('contact request allowed by connect-src self')
  await page.goto((base+'/'))
  await page.getByRole('button',{name:'Decline',exact:true}).click()
  await page.goto(base+'/ecosystem')
  await page.getByRole('button',{name:'Threats',exact:true}).click()
  assert.equal(await page.locator('.specimen-choice').count(),7);checks.push('hydrated ecosystem filter under enforced CSP')
  await page.goto((base+'/login'))
  await page.getByLabel('PASSWORD').fill('disposable-test-password');await page.getByRole('button',{name:'Access Admin'}).click();await page.waitForURL((base+'/qa-admin'))
  await page.goto((base+'/qa-admin/notes/new'))
  await page.getByLabel('Import ZIP',{exact:true}).setInputFiles({name:'controlled.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync({'report.md':strToU8('# CSP worker import\n\nSafe technical text.')}))})
  await page.getByRole('heading',{name:'CSP worker import',exact:false}).waitFor()
  assert.deepEqual((await page.evaluate(()=>window.__csp)).filter(v=>v.disposition==='enforce'),[]);checks.push('same-origin package worker and sanitized import preview')
  phase='attack'
  await page.evaluate(()=>{
   const script=document.createElement('script');script.textContent='window.__unauthorized=1';document.body.append(script)
   const button=document.createElement('button');button.setAttribute('onclick','window.__eventAttack=1');document.body.append(button);button.click()
   const remote=document.createElement('script');remote.src='https://example.invalid/unauthorized.js';document.body.append(remote)
  })
  await page.waitForTimeout(150)
  assert.equal(await page.evaluate(()=>window.__unauthorized||window.__eventAttack),undefined)
  const violations=await page.evaluate(()=>window.__csp);assert.ok(violations.filter(v=>v.disposition==='enforce').length>=3);checks.push('inline scripts, event handlers and remote script blocked')
  phase='legitimate-mobile'
  await page.setViewportSize({width:390,height:844});await page.goto((base+'/'));await page.getByRole('button',{name:/Open navigation/i}).click();checks.push('mobile navigation remains interactive')
  assert.deepEqual(errors,[])
  assert.deepEqual(allViolations.filter(v=>v.phase!=='attack'&&v.disposition==='enforce'),[])
  fs.writeFileSync(process.env.QA_CSP_OUTPUT || 'docs/qa/session03/csp-browser.json',JSON.stringify({browser:browser.version(),checks,headers,expectedAttackViolations:violations,allViolations,consoleMessages,errors},null,2));console.log(checks.length+' CSP compatibility/attack checks passed')
 }finally{for(const [kind,id] of owned)await db.query(`DELETE FROM ${kind} WHERE id=$1`,[id]);await db.query("DELETE FROM contacts WHERE email='csp@example.invalid'");await db.end();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
