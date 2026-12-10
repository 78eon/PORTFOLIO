import { contentRoute } from '@/lib/evidence/contentRoute'
export const config = { api: { bodyParser: false } }
export default contentRoute('writeups', true)
