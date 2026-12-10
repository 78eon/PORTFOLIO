import sharp from 'sharp'
import { LIMITS, validateBytes } from './evidence/policy'
import { httpError as problem } from './api/errors'
// Header limits apply before native decode. No re-encoding of private originals.
export async function decodeImage(bytes, mime, expected) {
  try {
    if (bytes.byteLength > LIMITS.file) throw new Error('Oversized image')
    validateBytes(bytes, mime)
    const image = sharp(bytes, { limitInputPixels: LIMITS.pixels, failOn: 'warning', sequentialRead: true, animated: false })
      .timeout({ seconds: 10 })
    const info = await image.metadata()
    if (!['png','jpeg','webp'].includes(info.format) || `image/${info.format}` !== mime ||
        (info.pages || 1) !== 1 || !Number.isInteger(info.width) || !Number.isInteger(info.height) ||
        info.width < 1 || info.height < 1 || info.width * info.height > LIMITS.pixels ||
        (expected && (info.width !== expected.width || info.height !== expected.height)))
      throw new Error('Invalid image metadata')
    // stats() decodes the whole image rather than accepting a valid header alone.
    await image.stats()
    return { width: info.width, height: info.height, format: info.format }
  } catch { throw problem('Image data is malformed, unsupported or exceeds decoding limits.') }
}
export async function deadline(operation, milliseconds = 20000) {
  let timer
  try {
    return await Promise.race([operation, new Promise((_,reject) => {
      timer = setTimeout(() => reject(problem('Storage provider timed out. Retry later.',502)), milliseconds)
    })])
  } finally { clearTimeout(timer) }
}
