import { unzipPackage, validatePackage } from './package'
// Dedicated WorkerGlobalScope: only its creator's MessagePort can send here.
// This is not a Window.postMessage listener; Worker messages have no origin URL.
self.onmessage = async (event) => {
  try {
    const { zip, entries } = event.data
    const result = zip
      ? await unzipPackage(zip)
      : await validatePackage(entries)
    self.postMessage(
      { result },
      result.assets.map((a) => a.bytes.buffer),
    )
  } catch (error) {
    self.postMessage({ error: error.message || 'Package could not be read' })
  }
}
