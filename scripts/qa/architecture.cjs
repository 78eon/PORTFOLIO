const fs=require('node:fs'),path=require('node:path'),{builtinModules}=require('node:module')
const {Linter}=require('eslint')
const builtin=new Set(builtinModules.map(x=>x.replace(/^node:/,'')))
function filesAt(root,dir){return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?filesAt(root,path.join(dir,e.name)):/\.(js|mjs)$/.test(e.name)?[path.join(dir,e.name)]:[])}
function analyze(root=process.cwd()){
 const files=['components','lib','pages','server'].filter(d=>fs.existsSync(path.join(root,d))).flatMap(d=>filesAt(root,d)).sort()
 const modules={},linter=new Linter()
 for(const file of files){
  const source=fs.readFileSync(path.join(root,file),'utf8');let ast
  const errors=linter.verify(source,{languageOptions:{ecmaVersion:'latest',sourceType:'module',parserOptions:{ecmaFeatures:{jsx:true}}},plugins:{inspect:{rules:{ast:{create:()=>({Program(node){ast=node}})}}}},rules:{'inspect/ast':'error'}})
  if(!ast||errors.some(e=>e.fatal))throw Error('Cannot inspect '+file)
  const imports=[],calls=[];let branches=0
  function visit(node){
   if(!node||typeof node!=='object')return
   if(['IfStatement','ConditionalExpression','LogicalExpression','ForStatement','WhileStatement','ForOfStatement','SwitchCase','CatchClause'].includes(node.type))branches++
   if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration','ImportExpression'].includes(node.type)&&typeof node.source?.value==='string')imports.push(node.source.value)
   if(node.type==='NewExpression'&&node.callee.name==='URL'&&typeof node.arguments[0]?.value==='string'&&node.arguments[0].value.endsWith('.js'))imports.push(node.arguments[0].value)
   if(node.type==='CallExpression'&&node.callee.type==='MemberExpression'&&['query','connect'].includes(node.callee.property.name))calls.push(node.loc.start.line)
   for(const [key,value] of Object.entries(node)){if(key==='parent')continue;if(Array.isArray(value))value.forEach(visit);else if(value&&typeof value==='object'&&value.type)visit(value)}
  }
  visit(ast)
  const dependencies=imports.map(spec=>{
   if(!spec.startsWith('.')&&!spec.startsWith('@/'))return {external:spec}
   const target=spec.startsWith('@/')?spec.slice(2):path.normalize(path.join(path.dirname(file),spec))
   const resolved=[target,target+'.js',target+'.mjs',path.join(target,'index.js')].find(f=>fs.existsSync(path.join(root,f))&&fs.statSync(path.join(root,f)).isFile())
   return resolved?{local:resolved}:{unresolved:spec}
  })
  modules[file]={lines:source.split('\n').length,branches,query_calls:calls.length,dependencies}
 }
 const cycles=[],done=new Set(),active=[]
 function walk(file){if(active.includes(file)){cycles.push([...active.slice(active.indexOf(file)),file]);return}if(done.has(file))return;active.push(file);for(const d of modules[file]?.dependencies||[])if(d.local)walk(d.local);active.pop();done.add(file)}
 files.forEach(walk)
 const violations=[]
 const roots=files.filter(f=>f.startsWith('components/')||(f.startsWith('lib/content/')||f.startsWith('lib/reports/')))
 const isServer=file=>file.startsWith('server/')||/^lib\/(api\/|databaseConfig.js$|mfa.js$|db.js$|authGuard.js$|storage.js$|mediaValidation.js$|securityLog.js$|rateLimit.js$|requestSecurity.js$|evidence\/(content|contentRoute|request).js$)/.test(file)
 for(const start of roots){
  const seen=new Set()
  function reachable(file,chain){if(seen.has(file))return;seen.add(file)
   for(const d of modules[file]?.dependencies||[]){
    if(d.external&&(d.external.startsWith('node:')||builtin.has(d.external)||['pg','cloudinary','sharp'].includes(d.external)||d.external.startsWith('@aws-sdk/')))violations.push([...chain,d.external])
    if(d.local){if(isServer(d.local))violations.push([...chain,d.local]);else reachable(d.local,[...chain,d.local])}
   }
  }
  reachable(start,[start])
 }
 return {scope:'First-party JS/JSX static imports/re-exports/literal dynamic imports/worker URLs; no third-party internals or computed-import proof',files:files.length,modules,cycles,client_server_violations:violations,external_imports:[...new Set(Object.values(modules).flatMap(m=>m.dependencies.filter(d=>d.external).map(d=>d.external)))].sort()}
}
module.exports={analyze}
if(require.main===module){const report=analyze();fs.mkdirSync('.qa/results',{recursive:true});fs.writeFileSync(process.argv[2]||'.qa/results/architecture.json',JSON.stringify(report,null,2)+'\n');if(report.cycles.length||report.client_server_violations.length)process.exitCode=1}
