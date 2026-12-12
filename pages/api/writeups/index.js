import { apiRoute } from '@/lib/api/http'
import db from '@/lib/db'
import { publicRecord } from '@/lib/content/public'

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { rows } = await db.query(
    'SELECT * FROM writeups WHERE published = true ORDER BY lab_date DESC'
  )
  res.json(rows.map(publicRecord))
}

export const config = { api: { bodyParser: false } }

export default apiRoute(handler, { methods:['GET'] })
