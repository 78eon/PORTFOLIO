const fs=require('node:fs'),path=require('node:path')
const directory=process.argv[2]
if(!directory)throw Error('SARIF directory required')
const files=fs.readdirSync(directory).filter(x=>x.endsWith('.sarif'))
if(!files.length)throw Error('No CodeQL SARIF output; scanner did not complete')
let blocking=0,total=0
for(const file of files){
 const sarif=JSON.parse(fs.readFileSync(path.join(directory,file),'utf8'))
 if(sarif.version!=='2.1.0'||!Array.isArray(sarif.runs)||!sarif.runs.length)throw Error('Invalid or empty SARIF document')
 for(const run of sarif.runs){
  const rules=new Map([...(run.tool?.driver?.rules||[]),...(run.tool?.extensions||[]).flatMap(x=>x.rules||[])].map(r=>[r.id,r]))
  for(const result of run.results||[]){total++;const rule=rules.get(result.ruleId);if(Number(rule?.properties?.['security-severity'])>=7||result.level==='error')blocking++}
 }
}
console.log(JSON.stringify({scanner:'CodeQL security-extended',total,blocking,threshold:'security severity >=7 or SARIF error'}))
if(blocking)process.exitCode=1
