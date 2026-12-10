// pg connection-string SSL options override the constructor's ssl object.
// Reject weaker URL settings and keep TLS identity verification authoritative.
export function connectionOptions(env=process.env) {
  let connectionString=env.DATABASE_URL
  const ssl=env.NODE_ENV==='production'?{rejectUnauthorized:true}:false
  if(env.NODE_ENV==='production') {
    let url
    try {url=new URL(connectionString)}catch{throw new Error('Production database configuration is invalid.')}
    if(!['postgres:','postgresql:'].includes(url.protocol))throw new Error('Production database configuration is invalid.')
    for(const [key,value]of url.searchParams) {
      if(/^ssl/i.test(key)||key==='uselibpqcompat') {
        if(key!=='sslmode'||value!=='verify-full')throw new Error('Production database TLS configuration is invalid.')
      }
    }
    url.searchParams.delete('sslmode')
    connectionString=url.href
  }
  return {max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:30000,statement_timeout:10000,query_timeout:12000,idle_in_transaction_session_timeout:15000,connectionString,ssl}
}
