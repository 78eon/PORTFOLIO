const fs=require('node:fs'),path=require('node:path')
const source=process.env.QA_RESULTS_DIR||'.qa/results',destination=process.env.QA_ARTIFACTS_DIR||'.qa/artifacts'
const target=destination+'.stage-'+process.pid
fs.mkdirSync(source,{recursive:true});fs.mkdirSync(target,{recursive:true})
function pick(object,keys){return Object.fromEntries(keys.filter(k=>Object.hasOwn(object,k)).map(k=>[k,object[k]]))}
const summaries=['fast','all','extended','integration','security','api','storage','operations','migrations','e2e','accessibility','webgl']
for(const name of summaries){
 const file=path.join(source,name+'.json');if(!fs.existsSync(file))continue
 const data=JSON.parse(fs.readFileSync(file,'utf8'))
 // Reconstruct closed schemas. No raw logs, headers, cookies, HTML, exception
 // bodies, private descriptors or arbitrary nested metadata can be copied.
 const clean=pick(data,['version','mode','date','node','commit','postgres','passed','finished','source_dirty'])
 clean.checks=data.checks.map(check=>pick(check,['name','passed','exit_code','duration_ms','tests','failed_tests']))
 fs.writeFileSync(path.join(target,name+'.json'),JSON.stringify(clean,null,2)+'\n')
}
for(const name of ['secrets','audit-runtime','audit-all','performance']){
 const file=path.join(source,name+'.json');if(!fs.existsSync(file))continue
 const data=JSON.parse(fs.readFileSync(file,'utf8'))
 const keys={secrets:['version','scope','passed','findings'],'audit-runtime':['scope','counts','threshold','advisories'],'audit-all':['scope','counts','threshold','advisories'],performance:['conditions','browser','lcp_ms','cls','long_task_blocking_ms','ttfb_ms','initial_js','errors']}[name]
 fs.writeFileSync(path.join(target,name+'.json'),JSON.stringify(pick(data,keys),null,2)+'\n')
}
const sbom=path.join(source,'sbom.cdx.json')
if(fs.existsSync(sbom)){
 const data=JSON.parse(fs.readFileSync(sbom,'utf8'))
 const clean={...pick(data,['bomFormat','specVersion','version']),components:(data.components||[]).map(c=>pick(c,['type','name','version','purl','bom-ref','hashes'])),dependencies:(data.dependencies||[]).map(d=>pick(d,['ref','dependsOn']))}
 fs.writeFileSync(path.join(target,'sbom.cdx.json'),JSON.stringify(clean,null,2)+'\n')
}
if(fs.existsSync(destination))fs.rmSync(destination,{recursive:true,force:true})
fs.renameSync(target,destination)
console.log('Prepared allowlisted JSON summaries/SBOM. Private diagnostics and infrastructure excluded.')
