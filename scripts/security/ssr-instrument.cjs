// Test-only preloader; never imported by application code or used in a deployment.
const {AsyncLocalStorage}=require('node:async_hooks')
const {Server}=require('node:http'),{Pool}=require('pg')
if(process.env.QA_DISPOSABLE!=='1'||new URL(process.env.DATABASE_URL).hostname!=='127.0.0.1')throw Error('Disposable loopback instrumentation only')
const context=new AsyncLocalStorage(),emit=Server.prototype.emit,query=Pool.prototype.query
Server.prototype.emit=function(event,req,res,...rest){
 if(event!=='request')return emit.call(this,event,req,res,...rest)
 const state={count:0,ms:0,total:0,waiting:0},head=res.writeHead
 res.writeHead=function(...args){
  res.setHeader('Server-Timing',`db;dur=${state.ms.toFixed(2)};desc="${state.count} queries", pool;desc="total=${state.total} waitingPeak=${state.waiting}"`)
  return head.apply(this,args)
 }
 return context.run(state,()=>emit.call(this,event,req,res,...rest))
}
Pool.prototype.query=function(...args){
 const state=context.getStore();if(!state)return query.apply(this,args)
 state.count++;const start=performance.now(),pool=this
 const done=()=>{state.ms+=performance.now()-start;state.total=Math.max(state.total,pool.totalCount);state.waiting=Math.max(state.waiting,pool.waitingCount)}
 if(typeof args.at(-1)==='function'){
  const callback=args.pop();args.push(function(...values){done();return callback.apply(this,values)})
  const result=query.apply(this,args);state.waiting=Math.max(state.waiting,this.waitingCount);return result
 }
 const result=query.apply(this,args);state.waiting=Math.max(state.waiting,this.waitingCount)
 return result.finally(done)
}
