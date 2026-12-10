import { decodeImage, deadline } from './mediaValidation'
import { v2 as cloudinary } from 'cloudinary'
import { createHash } from 'crypto'
import { LIMITS, validateBytes } from './evidence/policy'
import { httpError as problem } from './api/errors'

function provider() {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME
  const api_key = process.env.CLOUDINARY_API_KEY
  const api_secret = process.env.CLOUDINARY_API_SECRET
  if (!/^[a-z0-9_-]+$/i.test(cloud_name || '') || !api_key || !api_secret)
    throw problem(
      'Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on the server.',
      503,
    )
  cloudinary.config({
    cloud_name,
    api_key,
    api_secret,
    secure: true,
    signature_algorithm: 'sha256',
    timeout: 20000,
  })
  return cloudinary
}
export function signUpload(asset) {
  const c = provider()
  // Cloudinary accepts timestamps for one hour. Backdate 55 minutes so the
  // signature has only five minutes of provider validity, not merely a UI TTL.
  const params = {
    timestamp: Math.floor(Date.now() / 1000) - 3300,
    public_id: asset.public_id,
    type: 'authenticated',
    overwrite: false,
    allowed_formats:
      asset.resource_type === 'image'
        ? 'png,jpg,jpeg,webp'
        : 'txt,log,json,pdf',
  }
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${c.config().cloud_name}/${asset.resource_type}/upload`,
    apiKey: c.config().api_key,
    params,
    signature: c.utils.api_sign_request(params, c.config().api_secret),
    expiresIn: 300,
  }
}
export function privateDownload(asset) {
  const url = provider().utils.private_download_url(
    asset.public_id,
    asset.resource_type === 'raw' ? '' : asset.format,
    {
      resource_type: asset.resource_type,
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 60,
      attachment: asset.resource_type === 'raw',
    },
  )
  const parsed = new URL(url)
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'api.cloudinary.com' || parsed.port || parsed.username || parsed.password || !parsed.pathname.startsWith(`/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/`))
    throw problem('Private storage URL verification failed.', 502)
  return url
}
let activeVerifications = 0
export async function verifyUpload(asset) {
  if (activeVerifications >= 2) throw problem('Verification is busy. Retry shortly.', 429)
  activeVerifications++
  try { return await verifyStoredUpload(asset) } finally { activeVerifications-- }
}
async function verifyStoredUpload(asset) {
  const c = provider()
  let resource
  try { resource = await deadline(c.api.resource(asset.public_id, {
    resource_type: asset.resource_type,
    type: 'authenticated',
  })) } catch (error) {
    if (error?.expose) throw error
    throw problem('Storage provider is unavailable. Retry verification.', 502)
  }
  if (
    !resource || resource.type !== 'authenticated' ||
    resource.public_id !== asset.public_id ||
    resource.resource_type !== asset.resource_type ||
    resource.bytes !== asset.bytes ||
    resource.bytes > LIMITS.file ||
    (asset.resource_type === 'image' &&
      (!['png', 'jpg', 'jpeg', 'webp'].includes(resource.format) ||
        !Number.isInteger(resource.width) || !Number.isInteger(resource.height) ||
        resource.width < 1 || resource.height < 1 || resource.width * resource.height > LIMITS.pixels ||
        resource.pages > 1))
  )
    throw problem('Uploaded asset does not match its upload ticket.')
  if (asset.resource_type === 'image' && (asset.mime === 'image/jpeg' ? !['jpg','jpeg'].includes(resource.format) : resource.format !== asset.mime.slice(6)))
    throw problem('Provider format does not match the upload ticket.')
  const format =
    resource.format || asset.filename.split('.').pop().toLowerCase()
  // Download only a server-selected authenticated asset. Never fetch client URLs.
  let response
  try { response = await fetch(privateDownload({ ...asset, format }), {
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  }) } catch { throw problem('Stored asset download failed or timed out.', 502) }
  if (!response.ok)
    throw problem('Could not verify the stored asset. Retry verification.', 502)
  if (!response.body) throw problem('Stored asset response is empty.', 502)
  const reader = response.body.getReader()
  const hash = createHash('sha256')
  const chunks = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > asset.bytes || size > LIMITS.file)
        throw problem('Stored asset exceeds its declared size.')
      hash.update(value)
      chunks.push(value)
    }
  } catch (error) {
    if (error?.expose) throw error
    throw problem('Stored asset stream failed or timed out.', 502)
  } finally {
    try { await reader.cancel() } catch { /* Preserve verification failure. */ }
  }
  if (size !== asset.bytes || hash.digest('hex') !== asset.sha256)
    throw problem('Stored file checksum does not match the selected file.')
  try { validateBytes(Buffer.concat(chunks), asset.mime) }
  catch { throw problem('Stored file contents do not match the supported type.') }
  if (asset.resource_type === 'image') await decodeImage(Buffer.concat(chunks), asset.mime, resource)
  return {
    format,
    metadata: {
      width: resource.width || null,
      height: resource.height || null,
      asset_id: resource.asset_id,
    },
  }
}
export async function createPublicCopy(asset) {
  const c = provider()
  const publicId = `neon/public/${asset.id}`
  let result
  try { result = await deadline(c.uploader.upload(privateDownload(asset), {
    public_id: publicId,
    resource_type: 'image',
    type: 'upload',
    overwrite: false,
    format: 'png',
    transformation: [
      { crop: 'limit', width: 6000, height: 6000 },
      { flags: ['strip_profile', 'force_strip'] },
    ],
    timeout: 40000,
  }), 40000) } catch (error) {
    if (error?.expose) throw error
    throw problem('Public image creation is unavailable.', 502)
  }
  let returned
  try { returned = new URL(result?.secure_url) } catch { throw problem('Public copy verification failed.', 502) }
  if (
    result.public_id !== publicId || result.resource_type !== 'image' ||
    returned.protocol !== 'https:' || returned.hostname !== 'res.cloudinary.com' || returned.port || returned.username || returned.password || returned.search || returned.hash ||
    !returned.pathname.startsWith(`/${c.config().cloud_name}/image/upload/`) ||
    !returned.pathname.endsWith(`/${publicId}.png`) ||
    result.type !== 'upload' ||
    result.format !== 'png' ||
    !result.secure_url?.startsWith(
      `https://res.cloudinary.com/${c.config().cloud_name}/`,
    )
  )
    throw problem('Public copy verification failed.', 502)
  return { url: result.secure_url, publicId }
}
