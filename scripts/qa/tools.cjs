const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'../..'),directory=path.join(root,'.qa','tools')
const tools={
 gitleaks:{version:'8.30.1',url:'https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz',sha256:'551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb'},
 actionlint:{version:'1.7.12',url:'https://github.com/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz',sha256:'8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8'},
}
;(async()=>{
 if(process.platform!=='linux'||process.arch!=='x64')throw Error('Pinned scanner downloads support Linux x64. Install matching reviewed tools manually elsewhere.')
 fs.mkdirSync(directory,{recursive:true,mode:0o700})
 for(const [name,tool]of Object.entries(tools)){
  const binary=path.join(directory,name)
  if(fs.existsSync(binary))continue
  const response=await fetch(tool.url,{signal:AbortSignal.timeout(60000)})
  if(!response.ok)throw Error('Official scanner download failed')
  const bytes=Buffer.from(await response.arrayBuffer())
  if(createHash('sha256').update(bytes).digest('hex')!==tool.sha256)throw Error('Scanner checksum mismatch')
  // Only checksum-authenticated bytes reach disk; the filename/member below
  // comes from the fixed registry, never from a remote response or archive name.
  const archive=path.join(directory,name+'.tar.gz');fs.writeFileSync(archive,bytes,{mode:0o600})
  execFileSync('tar',['-xzf',archive,'-C',directory,name]);fs.unlinkSync(archive);fs.chmodSync(binary,0o700)
  console.log('Installed checksum-verified',name,tool.version)
 }
})().catch(error=>{console.error(error.message);process.exitCode=1})
