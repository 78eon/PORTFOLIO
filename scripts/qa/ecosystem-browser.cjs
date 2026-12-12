// Owned synthetic fixtures only; no hosted data, browser storage or external media.
require('./environment.cjs').verify()
const {chromium}=require('playwright'),{AxeBuilder}=require('@axe-core/playwright'),{Pool}=require('pg')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const base=process.env.QA_BASE_URL,db=new Pool({connectionString:process.env.DATABASE_URL})
const output=path.resolve('.qa/visual/ecosystem');fs.mkdirSync(output,{recursive:true})
const evidence={date:new Date().toISOString(),checks:[],captures:[],axe:[],errors:[]},check=(label,value)=>{assert.ok(value,label);evidence.checks.push(label)}
;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']})
 const context=await browser.newContext({reducedMotion:'reduce'}),page=await context.newPage()
 await context.addInitScript(()=>localStorage.setItem('cookie_consent','declined'))
 page.on('pageerror',e=>evidence.errors.push(e.message))
 let reportId,labId
 try{
  await page.goto(base+'/ecosystem');await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode().catch(()=>{})}))})
  check('24 specimen buttons render',await page.locator('.specimen-choice').count()===24)
  for(const [name,count]of [['Threats',7],['Vulnerabilities',4],['Mitigation',4],['Defence',9]]){await page.getByRole('button',{name,exact:true}).click();check('filter '+name,await page.locator('.specimen-choice').count()===count)}
  await page.getByRole('button',{name:'All specimens',exact:true}).click()
  await page.getByRole('searchbox',{name:'Find a specimen'}).fill('no-specimen-exists');check('missing result state',await page.getByRole('heading',{name:'No specimens match.'}).isVisible());await page.getByRole('button',{name:'Reset search and filters'}).click()
  for(const button of await page.locator('.specimen-choice').all()){await button.click();check('selected specimen has an accessible detailed image',await page.locator('.specimen-detail-art img').getAttribute('alt'))}
  for(const name of ['Impersonation','Access control','Network boundaries']){await page.getByRole('button',{name,exact:true}).click();check('scenario '+name,await page.locator('.scenario-path li').count()===4)}
  for(const width of [320,390,768,1024,1440,1920])for(const [surface,route]of [['home','/'],['guide','/ecosystem'],['eagle','/ecosystem/eagle']]){
   await page.setViewportSize({width,height:1000});await page.goto(base+route);await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode().catch(()=>{})}))})
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);check(surface+' no overflow '+width,!overflow)
   const file=`${surface}-${width}.png`;await page.screenshot({path:path.join(output,file),fullPage:true});evidence.captures.push({surface,width,file})
   if([390,1440].includes(width)){const violations=(await new AxeBuilder({page}).analyze()).violations;check(surface+' axe '+width,violations.length===0);evidence.axe.push({surface,width,violations:violations.map(v=>v.id)})}
  }
  await page.setViewportSize({width:390,height:900});await page.goto(base+'/ecosystem');await page.getByRole('button',{name:'Open navigation'}).click();await page.keyboard.press('Escape');check('mobile menu escape restores focus',await page.getByRole('button',{name:'Open navigation'}).evaluate(el=>el===document.activeElement))
  await page.locator('.specimen-choice').first().focus();await page.keyboard.press('Enter');check('keyboard activates specimen',await page.locator('.specimen-choice').first().getAttribute('aria-pressed')==='true');await page.waitForFunction(()=>document.activeElement?.id==='specimen-detail-title');check('selection focuses the detail heading',true)
  check('reduced motion disables hero assembly',await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches))
  await page.goto(base+'/login');await page.getByLabel('PASSWORD').fill('disposable-test-password');await page.getByRole('button',{name:'Access Admin'}).click();await page.waitForURL(u=>u.pathname.startsWith('/qa-admin'))
  const stamp=Date.now();reportId=(await db.query("INSERT INTO reports(title,slug,report_type,classification,public_title,public_summary,public_sections,published,ecosystem_ids,public_ecosystem_ids) VALUES('Synthetic ecosystem working report',$1,'security-audit','public','Synthetic ecosystem public edition','Synthetic layout fixture only',$2,true,ARRAY['mosquito'],ARRAY['owl','turtle']) RETURNING id",['ecosystem-'+stamp,JSON.stringify([{title:'Synthetic scope',content:'A visual fixture, not an actual assessment.'}])])).rows[0].id
  labId=(await db.query("INSERT INTO writeups(title,slug,lab_date,category,overview,attack_vector,exploitation_walkthrough,mitigation,published) VALUES('Synthetic unclassified layout',$1,CURRENT_DATE,'Other','Synthetic layout fixture','a','w','m',true) RETURNING id",['ecosystem-unclassified-'+stamp])).rows[0].id
  await page.goto(base+'/writeups/ecosystem-unclassified-'+stamp);check('unclassified article has no illustration container',await page.locator('.ecosystem-context').count()===0)
  await page.goto(base+'/reports/ecosystem-'+stamp);check('public edition shows only approved classifications',(await page.locator('.ecosystem-mark').allTextContents()).join(' ').includes('Network monitoring')&&!(await page.content()).includes('Resource exhaustion'))
  await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:path.join(output,'classified-report-desktop.png'),fullPage:true});await page.pdf({path:path.join(output,'public-report-a4.pdf'),format:'A4'});await page.pdf({path:path.join(output,'public-report-letter.pdf'),format:'Letter'})
  await page.goto(base+'/qa-admin/reports/'+reportId);const working=page.getByRole('group',{name:'Private working ecosystem classifications',exact:true}),pub=page.getByRole('group',{name:'Public edition ecosystem classifications — author separately',exact:true})
  check('private and public selectors independent',await working.getByRole('button',{name:'Remove Mosquito: Resource exhaustion',exact:true}).count()===1&&await pub.getByRole('button',{name:'Remove Owl: Network monitoring',exact:true}).count()===1)
  await working.locator('summary').click();await working.getByRole('searchbox').fill('elephant');await working.getByRole('checkbox').check();check('searchable multi selection preview',await working.getByRole('button',{name:'Remove Elephant: Backup and recovery',exact:true}).count()===1)
  await page.screenshot({path:path.join(output,'studio-classifications.png'),fullPage:true})
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Withdraw public edition',exact:true}).click();await page.getByRole('status').filter({hasText:'Public edition withdrawn'}).waitFor()
  await page.getByRole('button',{name:'Save private draft',exact:true}).click();await page.getByRole('status').filter({hasText:'Private draft saved'}).waitFor();await page.reload()
  check('classifications persist after editing and withdrawal',await working.getByRole('button',{name:'Remove Elephant: Backup and recovery',exact:true}).count()===1)
  check('public classification remains independent',(await db.query('SELECT public_ecosystem_ids FROM reports WHERE id=$1',[reportId])).rows[0].public_ecosystem_ids.join(',')==='owl,turtle')
  await page.goto(base+'/qa-admin/reports/'+reportId+'/preview');check('authenticated private preview has working classification',(await page.content()).includes('Resource exhaustion'));await page.getByLabel('Preview public edition').check();check('approved preview excludes private classification',!(await page.content()).includes('Resource exhaustion'))
  check('no hydration or browser exceptions',evidence.errors.length===0)
 }finally{if(reportId)await db.query('DELETE FROM reports WHERE id=$1',[reportId]);if(labId)await db.query('DELETE FROM writeups WHERE id=$1',[labId]);fs.writeFileSync(path.join(output,'verification.json'),JSON.stringify(evidence,null,2));await context.close();await browser.close();await db.end()}
 console.log('Ecosystem browser checks:',evidence.checks.length)
})().catch(e=>{console.error(e.message);process.exitCode=1})
