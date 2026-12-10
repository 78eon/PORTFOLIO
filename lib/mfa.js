// Server only. Maintained RFC6238 implementation; no secrets enter client props.
import { TOTP,Secret } from 'otpauth'
import { createHash } from 'node:crypto'
export function mfaConfiguration(env=process.env) {
  const seed=env.ADMIN_TOTP_SECRET||''
  const required=env.ADMIN_MFA_REQUIRED||'false'
  if(!['true','false'].includes(required))throw new Error('Invalid MFA configuration')
  if(seed&&!/^[A-Z2-7]{32,64}$/.test(seed))throw new Error('Invalid MFA configuration')
  if(required==='true'&&!seed)throw new Error('MFA enrollment required')
  const raw=env.ADMIN_RECOVERY_CODE_HASHES||''
  const recovery=raw?raw.split(','):[]
  if(recovery.length>10||new Set(recovery).size!==recovery.length||recovery.some(v=>! /^[a-f0-9]{64}$/.test(v))||recovery.length&&!seed)throw new Error('Invalid MFA recovery configuration')
  return {enabled:Boolean(seed),seed,recovery,fingerprint:createHash('sha256').update(JSON.stringify([required,seed,recovery])).digest('hex')}
}
export function totpCounter(code,config,now=Date.now()) {
  if(typeof code!=='string'||!/^\d{6}$/.test(code))return null
  const totp=new TOTP({issuer:'NEON',label:'Administrator',secret:Secret.fromBase32(config.seed),algorithm:'SHA1',digits:6,period:30})
  const delta=totp.validate({token:code,timestamp:now,window:1})
  return delta===null?null:totp.counter({timestamp:now})+delta
}
export function recoveryDigest(code) {
  return typeof code==='string'&&/^[a-f0-9]{32}$/.test(code)?createHash('sha256').update(code).digest('hex'):null
}
