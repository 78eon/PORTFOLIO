const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process')
fs.mkdirSync('.qa/results',{recursive:true})
let failed=false
for(const [scope,args]of [['runtime',['--omit=dev']],['all',[]]]){
 const result=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['audit','--json',...args],{encoding:'utf8'})
 let report;try{report=JSON.parse(result.stdout)}catch{throw Error('Dependency audit did not return valid JSON')}
 if(!report.metadata?.vulnerabilities)throw Error('Dependency advisory service unavailable; audit not executed')
 const counts=report.metadata.vulnerabilities
 const summary={scope,counts,threshold:'high and critical block; lower severity requires tracked triage',advisories:Object.entries(report.vulnerabilities||{}).map(([name,v])=>({name,severity:v.severity,isDirect:v.isDirect,range:v.range}))}
 fs.writeFileSync(path.join('.qa/results','audit-'+scope+'.json'),JSON.stringify(summary,null,2)+'\n')
 if(counts.high||counts.critical)failed=true
 console.log(JSON.stringify({scope,counts}))
}
if(failed)process.exitCode=1
