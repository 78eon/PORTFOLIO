const qaState=require('../qa/environment.cjs').verify()
const {Pool}=require('pg'),fs=require('node:fs'),{chromium}=require('playwright')
const base=qaState.base,file=require('node:path').join(require('../qa/private-files.cjs').privateDirectory(qaState.state,'ssr'),'perf-fixtures.json')
if(process.env.QA_DISPOSABLE!=='1'||new URL(process.env.DATABASE_URL).hostname!=='127.0.0.1')throw Error('Disposable QA only')
const db=new Pool({connectionString:process.env.DATABASE_URL})
const percentile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]
;(async()=>{
 if(process.argv[2]==='seed'){
  const rows=[]
  for(const kind of ['notes','writeups'])for(let i=0;i<20;i++){
   const slug=`s03-perf-${kind}-${i}`
   const sql=kind==='notes'?"INSERT INTO notes(title,slug,category,published,content,summary) VALUES($1,$2,'Other',true,$3,'Synthetic benchmark only') RETURNING id": "INSERT INTO writeups(title,slug,category,published,lab_date,overview,attack_vector,exploitation_walkthrough,mitigation) VALUES($1,$2,'Web',true,CURRENT_DATE,'Synthetic benchmark only','test',$3,'test') RETURNING id"
   const row=(await db.query(sql,[`Synthetic benchmark ${i}`,slug,'## Controlled technical content\n\n```sh\ncurl https://example.invalid\n```\n\n'+('Local benchmark content. '.repeat(150))])).rows[0];rows.push({kind,slug,id:row.id})
  }
  fs.writeFileSync(file,JSON.stringify(rows),{flag:'wx',mode:0o600});console.log('Seeded 40 synthetic published fixtures');return
 }
 const rows=JSON.parse(fs.readFileSync(file))
 if(process.argv[2]==='cleanup'){for(const r of rows)await db.query(`DELETE FROM ${r.kind} WHERE id=$1`,[r.id]);fs.unlinkSync(file);console.log('Removed owned benchmark fixtures');return}
 async function sample(route){const start=performance.now(),res=await fetch(base+route),ttfb=performance.now()-start;await res.arrayBuffer();if(res.status!==200)throw Error('Unexpected benchmark status '+res.status);return {ttfb_ms:ttfb,total_ms:performance.now()-start,timing:res.headers.get('server-timing'),cache:res.headers.get('cache-control')}}
 const routes=['/','/notes','/notes/'+rows.find(r=>r.kind==='notes').slug,'/writeups/'+rows.find(r=>r.kind==='writeups').slug]
 const cold=await sample('/')
 const serial={};for(const route of routes){const samples=[];for(let i=0;i<8;i++)samples.push(await sample(route));serial[route]={p50_ttfb_ms:percentile(samples.map(s=>s.ttfb_ms),.5),p95_ttfb_ms:percentile(samples.map(s=>s.ttfb_ms),.95),samples}}
 const concurrent=[];let next=0;const started=performance.now()
 await Promise.all(Array.from({length:6},async()=>{while(next<36){const i=next++;concurrent.push(await sample(routes[i%routes.length]))}}))
 const duration=performance.now()-started
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox']})
 const vitals=[]
 try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce'})
  await context.addInitScript(()=>{window.__vitals={lcp:0,cls:0};new PerformanceObserver(list=>{for(const e of list.getEntries())window.__vitals.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__vitals.cls+=e.value}).observe({type:'layout-shift',buffered:true})})
  const page=await context.newPage();await page.goto(base,{waitUntil:'networkidle'});await page.waitForTimeout(800)
  vitals.push({viewport,...await page.evaluate(()=>({...window.__vitals,ttfb_ms:performance.getEntriesByType('navigation')[0].responseStart-performance.getEntriesByType('navigation')[0].requestStart}))});await context.close()
 }}finally{await browser.close()}
 const report={date:new Date().toISOString(),node:process.version,conditions:'Local production build; PostgreSQL17.5 loopback TLS; 20 notes+20 writeups; no CPU/network throttling; reduced motion; browser LCP/CLS observer, not Lighthouse/field INP. First origin request after process start, not Vercel cold start.',cold,serial,concurrency:{requests:36,max_in_flight:6,duration_ms:duration,p95_ttfb_ms:percentile(concurrent.map(s=>s.ttfb_ms),.95),samples:concurrent},vitals}
 fs.writeFileSync(process.env.QA_PERF_OUTPUT||'docs/qa/session03/ssr.json',JSON.stringify(report,null,2));console.log(JSON.stringify({cold_ms:cold.ttfb_ms,serial:Object.fromEntries(Object.entries(serial).map(([k,v])=>[k,v.p95_ttfb_ms])),concurrent_p95_ms:report.concurrency.p95_ttfb_ms,vitals}))
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.end())
