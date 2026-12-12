import { createHash } from 'node:crypto'
import { rateLimit } from '@/lib/rateLimit'
import { evidence } from '@/lib/api/validation'
import { apiRoute } from '@/lib/api/http'
import db from '@/lib/db'
import { verifyUpload } from '@/lib/storage'
import { failure, problem } from '@/lib/evidence/request'
export const config = {
  api: { bodyParser: false },
  maxDuration: 60,
}
async function handler(req, res) {
  try {
    if (!/^[a-f0-9-]{36}$/.test(req.body?.id || ''))
      throw problem('Invalid upload ticket.')
    const { rows } = await db.query(
      'SELECT * FROM evidence_assets WHERE id=$1',
      [req.body.id],
    )
    const asset = rows[0]
    if (!asset) throw problem('Upload ticket not found.', 404)
    if (asset.status === 'verified') return res.json(asset)
    if (new Date(asset.expires_at).getTime() < Date.now())
      throw problem('Upload ticket expired. Retry the upload.', 410)
    const sessionKey = createHash('sha256').update(req.cookies.admin_session).digest('hex')
    if (await rateLimit(sessionKey, { scope: 'evidence-verify', max: 150, windowMs: 3600000 })) {
      throw Object.assign(problem('Verification quota reached. Retry later.', 429), { retryAfter: 3600 })
    }
    const verified = await verifyUpload(asset)
    const result = await db.query(
      `UPDATE evidence_assets SET status='verified',format=$2,metadata=$3 WHERE id=$1 RETURNING *`,
      [
        asset.id,
        verified.format,
        JSON.stringify({ ...asset.metadata, ...verified.metadata }),
      ],
    )
    res.json(result.rows[0])
  } catch (error) {
    if (error.status === 429) res.setHeader('Retry-After', String(error.retryAfter || 60))
    failure(res, error)
  }
}

export default apiRoute(handler, { methods:['POST'], authenticated:true, body:v=>evidence(v,'complete'), limit:4096 })
