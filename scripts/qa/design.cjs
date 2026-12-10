// Synthetic visual fixtures. Owned disposable environment only; no production data.
require('./environment.cjs').verify()
const {chromium}=require('playwright'),{AxeBuilder}=require('@axe-core/playwright'),{Pool}=require('pg')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
const phase=process.env.QA_VISUAL_PHASE||'after',base=process.env.QA_BASE_URL
if(!['before','after'].includes(phase))throw Error('Unknown visual phase')
const output=path.resolve('.qa/visual/session08',phase);fs.mkdirSync(output,{recursive:true})
const db=new Pool({connectionString:process.env.DATABASE_URL}),ids={}
const reportTitle='Synthetic assessment: authentication boundaries and publication controls'
const markdown='## Learning objective\n\nA synthetic local fixture for reviewing technical typography. No real target or assessment is represented.\n\n### Reproducible commands\n\n```sh\ncurl --head https://example.invalid/authorised-lab\nprintf "Observe before drawing conclusions"\n```\n\n| Control | Observation |\n| --- | --- |\n| Session expiration | Verified in disposable fixtures |\n| Private content | Excluded from public responses |\n\n## Limitations\n\nLocal synthetic conditions do not establish production security.\n\n[Reference documentation](https://example.invalid/documentation)'
const results={phase,date:new Date().toISOString(),widths:[320,390,768,1024,1440,1920],captures:[],axe:[],errors:[],keyboard:[],print:{}}
;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
 const context=await browser.newContext({reducedMotion:'reduce'});await context.addInitScript(()=>localStorage.setItem('cookie_consent','declined'))
 const page=await context.newPage();page.on('pageerror',e=>results.errors.push(e.message))
 try {
  ids.lab=(await db.query("INSERT INTO writeups(title,slug,category,lab_date,overview,attack_vector,exploitation_walkthrough,mitigation,published,difficulty,tools_used,lab_details) VALUES($1,'design-lab','Web',CURRENT_DATE,$2,'Authorised synthetic environment',$3,'Recommendations remain distinct from verified remediation',true,'Intermediate',ARRAY['curl','PostgreSQL'],$4) RETURNING id",['Synthetic lab: tracing session boundaries','A controlled laboratory investigation into access control and explicit publication.',markdown,JSON.stringify({format:'lab',category:'Web application security',status:'complete',learning_objectives:'Trace authentication boundaries and document observed behaviour.',authorisation_scope:'Disposable local QA only.',limitations:'Synthetic evidence; no external target.',findings:[]})])).rows[0].id
  ids.note=(await db.query("INSERT INTO notes(title,slug,note_date,category,summary,content,published) VALUES('Synthetic field note: reading HTTP responses','design-note',CURRENT_DATE,'Protocol','A practical reference for inspecting headers and documenting evidence.',$1,true) RETURNING id",[markdown])).rows[0].id
  ids.report=(await db.query("INSERT INTO reports(title,slug,report_type,classification,status,sections,findings,public_title,public_summary,public_sections,public_findings,published) VALUES('Synthetic private working report','design-report','security-audit','public','complete',$1,$2,$3,'A synthetic public edition. Findings describe only controlled local fixtures.',$4,$5,true) RETURNING id",[JSON.stringify([{title:'Private scope',content:'PRIVATE-DESIGN-MARKER: internal working notes must not enter public content.'}]),JSON.stringify([{title:'PRIVATE-DESIGN-FINDING',severity:'high',description:'Synthetic private draft'}]),reportTitle,JSON.stringify([{title:'Executive summary',content:'This synthetic report demonstrates the public reading layout, not a real client engagement.'},{title:'Scope and methodology',content:markdown},{title:'Recommendations and limitations',content:'Retest all controls in an authorised environment before making operational decisions.'}]),JSON.stringify([{finding_id:'QA-01',title:'Document the publication boundary',severity:'informational',description:'The public edition is authored separately from internal working notes.',observed_behaviour:'Synthetic tests verify that private fields are omitted.',recommendation:'Retain explicit review and withdrawal checks.',retest_status:'Not assessed in production',references:['https://example.invalid/evidence']},{finding_id:'QA-02',title:'Control assessment requires contextual evidence',severity:'not-rated',audit_criteria:'Owner-supplied criteria in a future authorised assessment',expected_control_state:'Documented and reviewed',observed_control_state:'Synthetic fixture only',conformity_status:'Not assessed',corrective_action:'Collect approved evidence before concluding conformity.'}])])).rows[0].id
  ids.contact=(await db.query("INSERT INTO contacts(name,email,message) VALUES('Synthetic visual fixture','design@example.invalid','Synthetic contact message for local layout review only.') RETURNING id")).rows[0].id
  const surfaces=[['home','/'],['labs','/labs'],['lab','/writeups/design-lab'],['reports','/reports'],['report','/reports/design-report'],['notes','/notes'],['note','/notes/design-note'],['knowledge','/#cyber-explorer'],['contact','/#contact'],['login','/login']]
  for(const width of results.widths){
   await page.setViewportSize({width,height:960})
   for(const [name,route]of surfaces){
    const response=await page.goto(base+route);if(response)assert.equal(response.status(),200,route);await page.evaluate(()=>document.fonts.ready)
    if(route.includes('#'))await page.locator(route.slice(route.indexOf('#'))).scrollIntoViewIfNeeded()
    const file=`${name}-${width}.png`;await page.screenshot({path:path.join(output,file),fullPage:!route.includes('#')})
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
    results.captures.push({surface:name,width,file,overflow})
    if(name==='report')assert.ok(!(await page.content()).includes('PRIVATE-DESIGN-MARKER'))
    if(phase==='after'&&width===390&&['labs','report','notes','login'].includes(name))results.axe.push({surface:name,violations:(await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))})
   }
  }
  await page.goto(base+'/login');await page.getByLabel('PASSWORD').fill('disposable-test-password');await page.getByRole('button',{name:'Access Admin'}).click();await page.waitForURL(url=>url.pathname.startsWith('/qa-admin'))
  const studio=[['studio','/qa-admin'],['lab-editor','/qa-admin/edit/'+ids.lab],['report-editor','/qa-admin/reports/'+ids.report],['findings-editor','/qa-admin/reports/'+ids.report+'#working-findings'],['report-preview','/qa-admin/reports/'+ids.report+'/preview'],['messages','/qa-admin/messages']]
  for(const width of results.widths){
   await page.setViewportSize({width,height:960})
   for(const [name,route]of studio){
    const response=await page.goto(base+route);if(response)assert.equal(response.status(),200,route);await page.evaluate(()=>document.fonts.ready)
    const file=`${name}-${width}.png`;await page.screenshot({path:path.join(output,file),fullPage:true})
    results.captures.push({surface:name,width,file,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)})
    if(phase==='after'&&width===390&&['report-editor','messages'].includes(name))results.axe.push({surface:name,violations:(await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))})
   }
  }
  await page.goto(base+'/qa-admin/reports/'+ids.report+'/preview');await page.pdf({path:path.join(output,'private-report-a4.pdf'),format:'A4',printBackground:false});await page.getByLabel('Preview public edition').check();await page.pdf({path:path.join(output,'public-report-a4.pdf'),format:'A4',printBackground:false});await page.pdf({path:path.join(output,'public-report-letter.pdf'),format:'Letter',printBackground:false});results.print={formats:['A4','Letter'],authenticated:true}
  await page.goto(base+'/reports/design-report');await page.pdf({path:path.join(output,'published-report-a4.pdf'),format:'A4',printBackground:false,tagged:true})
  const extract=file=>execFileSync('pdftotext',[path.join(output,file),'-'],{encoding:'utf8'})
  const privateText=extract('private-report-a4.pdf')
  assert.ok(privateText.includes('PRIVATE-DESIGN-MARKER')&&privateText.includes('PRIVATE WORKING COPY'))
  for(const file of ['public-report-a4.pdf','public-report-letter.pdf','published-report-a4.pdf']){
   const text=extract(file);assert.ok(text.includes('NEON')&&text.includes('QA-01')&&text.includes('example.invalid/documentation'))
   assert.ok(!text.includes('PRIVATE-DESIGN-MARKER')&&!text.includes('PRIVATE-DESIGN-FINDING')&&!text.includes('Print / save PDF'))
  }
  results.print.text_checks_passed=true
  results.print.pages=Object.fromEntries(['private-report-a4.pdf','public-report-a4.pdf','public-report-letter.pdf','published-report-a4.pdf'].map(file=>[file,Number(execFileSync('pdfinfo',[path.join(output,file)],{encoding:'utf8'}).match(/Pages:\s+(\d+)/)[1])]))
  await page.setViewportSize({width:1440,height:960});await page.emulateMedia({reducedMotion:'no-preference'});await page.goto(base+'/#cyber-explorer');await page.locator('#cyber-explorer').scrollIntoViewIfNeeded();const three=page.getByRole('button',{name:/Explore in 3D|Retry 3D view/i});if(await three.count())await three.click();await page.locator('.cyber-scene canvas').waitFor({state:'visible'});await page.waitForTimeout(300);await page.screenshot({path:path.join(output,'knowledge-3d-1440.png')});results.captures.push({surface:'knowledge-3d',width:1440,file:'knowledge-3d-1440.png'})
  if(phase==='after'){
   await page.setViewportSize({width:390,height:844});await page.goto(base+'/labs');await page.keyboard.press('Tab');await page.keyboard.press('Enter');results.keyboard.push({name:'skip-link-target',passed:await page.evaluate(()=>document.activeElement.id==='main-content')})
   const toggle=page.getByRole('button',{name:'Open navigation',exact:true});await toggle.click();await page.keyboard.press('Escape');results.keyboard.push({name:'menu-escape-restores-focus',passed:await toggle.evaluate(el=>el===document.activeElement)})
   await page.goto(base+'/reports/design-report')
   const summary=page.getByRole('region',{name:'Findings summary',exact:true});await summary.focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(120)
   results.keyboard.push({name:'findings-table-keyboard-scroll',passed:await summary.evaluate(el=>el.scrollLeft>0)})
   await page.goto(base+'/qa-admin/reports/'+ids.report)
   const findingLink=page.getByRole('navigation',{name:'Report editor sections'}).getByRole('link',{name:'Private findings',exact:true});await findingLink.focus();await page.keyboard.press('Enter')
   results.keyboard.push({name:'editor-keyboard-section-navigation',passed:new URL(page.url()).hash==='#working-findings'})
   assert.ok(results.captures.every(c=>!c.overflow),'Page overflow: '+JSON.stringify(results.captures.filter(c=>c.overflow)))
   assert.ok(results.axe.every(a=>a.violations.length===0),'Axe: '+JSON.stringify(results.axe.filter(a=>a.violations.length)))
   assert.ok(results.keyboard.every(k=>k.passed));assert.equal(results.errors.length,0)
  }
  results.passed=true
 }finally{
  fs.writeFileSync(path.join(output,'review.json'),JSON.stringify(results,null,2)+'\n')
  for(const [kind,table]of [['report','reports'],['lab','writeups'],['note','notes'],['contact','contacts']])if(ids[kind])await db.query(`DELETE FROM ${table} WHERE id=$1`,[ids[kind]])
  await browser.close();await db.end()
 }
})().catch(error=>{console.error(error);process.exitCode=1})
