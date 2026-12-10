import { safeLink } from '../evidence/policy'
export function invalid(message) { throw Object.assign(new Error(message), {status:400,expose:true}) }
export function object(value, allowed, required = []) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Expected a JSON object.')
  for (const key of Object.keys(value)) if (!allowed.includes(key)) invalid(`Unexpected field: ${key.slice(0,40)}`)
  for (const key of required) if (!Object.hasOwn(value,key)) invalid(`${key} is required.`)
  return value
}
export function text(value, name, max, required = false, normalize = false) {
  if (typeof value !== 'string' || value.includes('\0') || /[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value) || value.length > max) invalid(`Invalid ${name} (maximum ${max} characters).`)
  const result = normalize ? value.trim().replace(/\s+/gu,' ') : value
  if (required && !result.trim()) invalid(`${name} is required.`)
  return result
}
export function date(value,name, optional=false) {
  if (optional && (value === '' || value === null)) return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01' || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value) invalid(`Invalid ${name}.`)
  return value
}
export function uuid(value,name='id') {
  if(typeof value!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) invalid(`Invalid ${name}.`)
  return value.toLowerCase()
}
export function integer(value,name,min,max) {
  if(!Number.isInteger(value)||value<min||value>max)invalid(`Invalid ${name}.`)
  return value
}
export function enumeration(value,name,values) { if(!values.includes(value))invalid(`Invalid ${name}.`);return value }
export function bool(value,name) { if(typeof value!=='boolean')invalid(`Invalid ${name}.`);return value }
export function list(value,name,validate,max=64) {
  if(!Array.isArray(value)||value.length>max)invalid(`Invalid ${name}.`)
  const result=value.map(validate)
  if(new Set(result.map(x=>JSON.stringify(x))).size!==result.length)invalid(`Duplicate ${name}.`)
  return result
}
export function url(value,name,httpsOnly=false) {
  text(value,name,2048)
  if(!safeLink(value)||(httpsOnly&&!/^https:\/\//.test(safeLink(value))))invalid(`Invalid ${name}.`)
  return safeLink(value)
}
