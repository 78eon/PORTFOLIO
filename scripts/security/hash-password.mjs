// Read a new password from stdin. Never put it in command arguments or logs.
import { randomBytes, scryptSync } from 'node:crypto'
let password = ''
for await (const chunk of process.stdin) password += chunk
password = password.replace(/\r?\n$/, '')
if (password.length < 16 || password.length > 1024) throw new Error('Use a password of 16 to 1024 characters')
const salt = randomBytes(16).toString('hex')
console.log(`scrypt$${salt}$${scryptSync(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }).toString('hex')}`)
