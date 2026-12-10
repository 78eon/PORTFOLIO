import { randomUUID } from 'node:crypto'
const EVENTS = new Set(['authentication', 'logout', 'authorization', 'api', 'maintenance', 'database', 'content', 'contact', 'rate_limit', 'upload'])
const OUTCOMES = new Set(['success', 'rejected', 'failure'])
// Closed schema: caller-supplied bodies, paths, exception messages and identifiers
// are never serialized. A logging failure must not alter authentication/results.
export function securityLog(event, { outcome, operation, correlationId, status, resource } = {}, sink = line => console.info(line)) {
  if (!EVENTS.has(event) || !OUTCOMES.has(outcome)) return
  const record = { timestamp: new Date().toISOString(), event, outcome,
    operation: ['GET', 'POST', 'PATCH', 'DELETE', 'cleanup', 'pool', 'create', 'publish', 'withdraw', 'delete', 'update'].includes(operation) ? operation : 'unknown',
    correlation_id: /^[a-f0-9-]{36}$/i.test(correlationId || '') ? correlationId : randomUUID() }
  if (['auth','contacts','notes','writeups','tags','certifications','evidence','reports'].includes(resource)) record.resource = resource
  if (Number.isInteger(status) && status >= 100 && status <= 599) record.status = status
  try { sink(JSON.stringify(record)) } catch { /* logging cannot grant access or break responses */ }
}
