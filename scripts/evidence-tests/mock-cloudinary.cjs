const qaState = require('../qa/environment.cjs').verify()
const providerRoot = require('../qa/private-files.cjs').privateDirectory(qaState.state, 'evidence-provider')
if(new URL(process.env.QA_BASE_URL).port!=='3100')throw Error('Legacy suite requires owned QA_PORT=3100 fixture server; not part of current CI')
// Test-server preloader only. Never set NODE_OPTIONS to this in deployment.
if (
  process.env.EVIDENCE_QA_PROVIDER !== '1' ||
  process.env.CLOUDINARY_CLOUD_NAME !== 'qa-cloud'
)
  throw Error('Mock provider requires explicit disposable QA mode')
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto')
const c = require('cloudinary').v2
const root = providerRoot
function asset(id) {
  return JSON.parse(
    fs.readFileSync(
      path.join(
        root,
        crypto.createHash('sha256').update(id).digest('hex') + '.json',
      ),
      'utf8',
    ),
  )
}
c.api.resource = async (id, options) => {
  const a = asset(id)
  return {
    type: options.type,
    resource_type: options.resource_type,
    bytes: Buffer.from(a.base64, 'base64').length,
    format: a.format,
    width: a.width || 1,
    height: a.height || 1,
    asset_id: 'qa-' + id,
  }
}
c.uploader.upload = async (source, options) => {
  const url = new URL(source)
  asset(url.searchParams.get('public_id'))
  return {
    type: 'upload',
    format: 'png',
    secure_url: `https://res.cloudinary.com/qa-cloud/image/upload/${options.public_id}.png`,
  }
}
const actual = global.fetch
global.fetch = async (input, options) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  if (
    url.hostname === 'api.cloudinary.com' &&
    url.pathname.endsWith('/download')
  )
    return new Response(
      Buffer.from(asset(url.searchParams.get('public_id')).base64, 'base64'),
    )
  return actual(input, options)
}
