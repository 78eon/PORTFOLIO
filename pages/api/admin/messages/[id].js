import { securityLog } from '@/lib/securityLog'
import db from '@/lib/db'
import { apiRoute } from '@/lib/api/http'
import { object, bool, uuid } from '@/lib/api/validation'
import { httpError } from '@/lib/api/errors'
export const config = { api: { bodyParser: false } }
export default apiRoute(async (req, res) => {
  const id = uuid(req.query.id)
  const result = req.method === 'DELETE'
    ? await db.query('DELETE FROM contacts WHERE id=$1 RETURNING id', [id])
    : await db.query('UPDATE contacts SET read=$2 WHERE id=$1 RETURNING id,read', [id, req.body.read])
  if (!result.rowCount) throw httpError('Message not found.', 404)
  securityLog('contact',{outcome:'success',operation:req.method==='DELETE'?'delete':'update',correlationId:res.getHeader?.('X-Request-ID')})
  if (req.method === 'DELETE') return res.status(204).end()
  return res.json(result.rows[0])
}, { methods: ['PATCH', 'DELETE'], authenticated: true, query: ['id'], limit: 1024,
  body(value) { object(value, ['read'], ['read']); return { read: bool(value.read, 'read') } } })
