import { evidence } from '@/lib/api/validation'
import { apiRoute } from '@/lib/api/http'
import db from '@/lib/db'
import { privateDownload, createPublicCopy } from '@/lib/storage'
import { failure, problem } from '@/lib/evidence/request'
import { scanSensitive } from '@/lib/evidence/policy'
export const config = {
  api: { bodyParser: false },
  maxDuration: 60,
}
async function handler(req, res) {
  try {
    if (!/^[a-f0-9-]{36}$/.test(req.query.id || ''))
      throw problem('Invalid evidence identifier.')
    const { rows } = await db.query(
      "SELECT * FROM evidence_assets WHERE id=$1 AND status='verified'",
      [req.query.id],
    )
    const asset = rows[0]
    if (!asset) throw problem('Evidence not found.', 404)
    if (req.method === 'GET')
      return res.json({ url: privateDownload(asset), expiresIn: 60 })
    const caption = req.body?.caption
    if (typeof caption !== 'string' || caption.length > 1000)
      throw problem('Caption must be at most 1,000 characters.')
    if (req.method === 'PATCH') {
      await db.query('UPDATE evidence_assets SET caption=$2 WHERE id=$1', [
        asset.id,
        caption,
      ])
      return res.json({ ...asset, caption })
    }
    if (
      asset.resource_type !== 'image' ||
      req.body.reviewed !== true ||
      scanSensitive(caption).blocked
    )
      throw problem(
        'Only manually reviewed, sanitised images can have a public copy. Originals remain private.',
      )
    const copy = asset.public_url
      ? { url: asset.public_url, publicId: asset.public_asset_id }
      : await createPublicCopy(asset)
    const result = await db.query(
      "UPDATE evidence_assets SET classification='public',public_url=$2,public_asset_id=$3,caption=$4 WHERE id=$1 RETURNING *",
      [asset.id, copy.url, copy.publicId, caption],
    )
    res.json(result.rows[0])
  } catch (error) {
    failure(res, error)
  }
}

export default apiRoute(handler, { methods:['GET','POST','PATCH'], authenticated:true, query:['id'], body:(v,req)=>evidence(v,req.method) })
