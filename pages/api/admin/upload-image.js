import { empty } from '@/lib/api/validation'
import { apiRoute } from '@/lib/api/http'
export const config = { api: { bodyParser: false } }
async function handler(req, res) {
  return res
    .status(410)
    .json({
      error:
        'Base64 uploads have been retired. Use the evidence upload controls to upload directly to storage.',
    })
}

export default apiRoute(handler, { methods:['POST'], authenticated:true, body:empty })
