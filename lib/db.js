import { connectionOptions } from './databaseConfig'
import { securityLog } from './securityLog'
import { Pool } from 'pg'

if (!global._pgPool) {
  global._pgPool = new Pool(connectionOptions())
  // pg removes the broken idle client; do not crash the process or print DSNs.
  global._pgPool.on('error', () => securityLog('database', {outcome:'failure',operation:'pool'}))
}

export default global._pgPool
