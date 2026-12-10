require('../qa/environment.cjs').verify()
const base=process.env.QA_BASE_URL||'http://localhost:3199'
const { chromium } = require('playwright'), { Pool } = require('pg'), assert = require('node:assert/strict'), fs=require('node:fs')
const {safeTarget}=require('../db/migrate.cjs')
const db=new Pool({connectionString:safeTarget()}),checks=[]
const check=(label,value)=>{assert.ok(value,label);checks.push(label)}
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox']})
 let id
 try{
  await db.query("DELETE FROM rate_limits WHERE ip LIKE 'auth:%'")
  id=(await db.query("INSERT INTO contacts(name,email,message) VALUES('Synthetic S04','s04@example.invalid','Synthetic lifecycle browser fixture') RETURNING id")).rows[0].id
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto((base+'/qa-admin/messages'));check('anonymous message SSR redirects to login',page.url().includes('/login'))
  await page.getByLabel('PASSWORD').fill('disposable-test-password');await page.getByRole('button',{name:'Access Admin'}).click();await page.waitForURL(url=>url.pathname.startsWith('/qa-admin'))
  await page.goto((base+'/qa-admin/messages'))
  const card=page.getByText('Synthetic lifecycle browser fixture',{exact:true}).locator('..')
  await card.getByRole('button',{name:'Mark read',exact:true}).click()
  await card.getByRole('button',{name:'Mark unread',exact:true}).waitFor();check('read status confirmed by server',(await db.query('SELECT read FROM contacts WHERE id=$1',[id])).rows[0].read)
  await page.route(`**/api/admin/messages/${id}`,route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Service temporarily unavailable.'})}))
  await card.getByRole('button',{name:'Mark unread',exact:true}).click();await page.getByRole('alert').filter({hasText:'Service temporarily unavailable'}).waitFor();check('failed update preserves read state',await card.getByRole('button',{name:'Mark unread',exact:true}).isVisible())
  page.once('dialog',dialog=>dialog.accept());await card.getByRole('button',{name:'Delete message',exact:true}).click()
  await page.getByRole('button',{name:'Delete message',exact:true}).first().waitFor({state:'visible'});await page.waitForTimeout(100)
  check('failed delete preserves message',(await db.query('SELECT id FROM contacts WHERE id=$1',[id])).rowCount===1 && await card.isVisible())
  await page.unroute(`**/api/admin/messages/${id}`)
  page.once('dialog',dialog=>dialog.dismiss());await card.getByRole('button',{name:'Delete message',exact:true}).click();check('cancel confirmation preserves message',await card.isVisible())
  page.once('dialog',dialog=>dialog.accept());await card.getByRole('button',{name:'Delete message',exact:true}).click();await card.waitFor({state:'detached'})
  check('successful delete removes only confirmed row',(await db.query('SELECT id FROM contacts WHERE id=$1',[id])).rowCount===0)
  await page.goto((base+'/privacy'));check('privacy removes unverified provider region and consent legal claims',!(await page.textContent('main')).includes('Article 6(1)(a)'))
  check('no hydration/page errors',errors.length===0)
  fs.writeFileSync(process.env.QA_OPERATIONS_OUTPUT||'docs/qa/session04/operations-browser.json',JSON.stringify({checks,errors},null,2));console.log(`PASS: ${checks.length} contact lifecycle/privacy browser checks`)
 }finally{if(id)await db.query('DELETE FROM contacts WHERE id=$1',[id]);await browser.close();await db.end()}
})().catch(e=>{console.error(e);process.exitCode=1})
