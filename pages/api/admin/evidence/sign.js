import { evidence } from '@/lib/api/validation'
import { apiRoute } from '@/lib/api/http'
import { randomUUID, createHash } from 'crypto'
import db from '@/lib/db'
import { signUpload } from '@/lib/storage'
import { failure, problem } from '@/lib/evidence/request'
import { fileType, LIMITS, safePath } from '@/lib/evidence/policy'
export const config = { api: { bodyParser: false } }
async function handler(req, res) {
  try {
    const { filename, bytes, sha256 } = req.body || {}
    if (
      typeof filename !== 'string' ||
      filename.length > 160 ||
      /[\/\\\x00-\x1f\x7f]/.test(filename) ||
      !Number.isInteger(bytes) ||
      bytes < 1 ||
      bytes > LIMITS.file ||
      !/^[a-f0-9]{64}$/.test(sha256 || '')
    )
      throw problem(
        'Choose a supported file up to 10 MiB with a valid checksum.',
      )
    let source_path, mime
    try {
      source_path = safePath(req.body.source_path || `evidence/${filename}`)
      mime = fileType(filename)
    } catch { throw problem('Invalid evidence filename or path.') }
    if (!source_path.startsWith('evidence/'))
      throw problem('Invalid evidence path.')
    const id = randomUUID()
    const resource_type = mime.startsWith('image/') ? 'image' : 'raw'
    const asset = {
      id,
      filename,
      bytes,
      sha256,
      mime,
      resource_type,
      public_id: `neon/originals/${id}${resource_type === 'raw' ? '.' + filename.split('.').pop().toLowerCase() : ''}`,
    }
    const signed = signUpload(asset)
    // Persistent per-session quota fails closed when the database is unavailable.
    const quotaKey =
      'evidence:' +
      createHash('sha256').update(req.cookies.admin_session).digest('hex')
    const { rows } = await db.query(
      `INSERT INTO rate_limits(ip,count,reset_at) VALUES($1,1,NOW()+INTERVAL '1 hour') ON CONFLICT(ip) DO UPDATE SET count=CASE WHEN rate_limits.reset_at<NOW() THEN 1 ELSE rate_limits.count+1 END, reset_at=CASE WHEN rate_limits.reset_at<NOW() THEN NOW()+INTERVAL '1 hour' ELSE rate_limits.reset_at END RETURNING count`,
      [quotaKey],
    )
    if (rows[0].count > 100)
      throw problem('Upload quota reached. Try again in an hour.', 429)
    await db.query(
      `INSERT INTO evidence_assets(id,expires_at,public_id,filename,mime,bytes,sha256,resource_type,metadata) VALUES($1,NOW()+INTERVAL '10 minutes',$2,$3,$4,$5,$6,$7,$8)`,
      [
        id,
        asset.public_id,
        filename,
        mime,
        bytes,
        sha256,
        resource_type,
        JSON.stringify({ source_path }),
      ],
    )
    res.json({ id, ...signed })
  } catch (error) {
    failure(res, error.code === '42P01' ? { status: 503 } : error)
  }
}

export default apiRoute(handler, { methods:['POST'], authenticated:true, body:v=>evidence(v,'sign') })
