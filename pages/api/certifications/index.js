import { apiRoute } from '@/lib/api/http'
import { publicCertification } from '@/lib/certificationSecurity'
import db from '@/lib/db'

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { rows } = await db.query('SELECT * FROM certifications ORDER BY sort_order ASC, issue_date DESC')
  res.json(rows.map(publicCertification))
}

export const config = { api: { bodyParser: false } }

export default apiRoute(handler, { methods:['GET'] })
