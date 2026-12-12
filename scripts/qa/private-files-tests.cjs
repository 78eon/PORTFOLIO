const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { readPrivateFile, privateDirectory, readOpenLog } = require('./private-files.cjs')
const { descriptor } = require('./environment.cjs')

function fixture(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'neon-private-file-test-'))
  try { run(root) } finally { fs.rmSync(root, { recursive: true, force: true }) }
}

test('fixture requests require a validated loopback preview target', () => fixture(root => {
  const file = path.join(root, 'environment.json'), previous = process.env.QA_ENV_FILE
  const data = { version: 1, marker: 'a'.repeat(64), database: 'postgresql://neon_qa@127.0.0.1/neon_security_test', pgData: root, pgBin: root, base: 'http://localhost:3199' }
  process.env.QA_ENV_FILE = file
  try {
    fs.writeFileSync(file, JSON.stringify(data), { mode: 0o600 })
    assert.equal(descriptor().base, data.base)
    for (const base of ['https://remote.invalid', 'http://localhost.evil.invalid', 'http://user:password@localhost', 'http://localhost/?redirect=x']) {
      fs.writeFileSync(file, JSON.stringify({ ...data, base }), { mode: 0o600 })
      assert.throws(() => descriptor(), /Invalid local preview URL/)
    }
  } finally {
    if (previous === undefined) delete process.env.QA_ENV_FILE
    else process.env.QA_ENV_FILE = previous
  }
}))

test('private reads reject symlinks, public permissions and directories', () => fixture(root => {
  const file = path.join(root, 'fixture.json'), link = path.join(root, 'link')
  fs.writeFileSync(file, '{"synthetic":true}', { mode: 0o600 })
  assert.equal(JSON.parse(readPrivateFile(file)).synthetic, true)
  fs.symlinkSync(file, link)
  assert.throws(() => readPrivateFile(link))
  fs.chmodSync(file, 0o644)
  assert.throws(() => readPrivateFile(file), /private owned/)
  assert.throws(() => readPrivateFile(root), /private owned/)
}))

test('replacing a pathname after open cannot substitute validated file contents', () => fixture(root => {
  const file = path.join(root, 'descriptor.json'), replacement = path.join(root, 'replacement.json')
  fs.writeFileSync(file, 'original synthetic descriptor', { mode: 0o600 })
  fs.writeFileSync(replacement, 'replacement content', { mode: 0o600, flag: 'wx' })
  const original = fs.fstatSync
  fs.fstatSync = function (fd, ...options) {
    const stat = original(fd, ...options)
    fs.renameSync(replacement, file)
    return stat
  }
  try { assert.equal(readPrivateFile(file), 'original synthetic descriptor') }
  finally { fs.fstatSync = original }
}))

test('logs are read through the original open descriptor, not a replaced path', () => fixture(root => {
  const file = path.join(root, 'check.log'), replacement = path.join(root, 'replacement.log')
  fs.writeFileSync(replacement, 'substitute log', { mode: 0o600, flag: 'wx' })
  const fd = fs.openSync(file, 'wx+', 0o600)
  try {
    fs.writeSync(fd, 'original log')
    fs.renameSync(replacement, file)
    assert.equal(readOpenLog(fd), 'original log')
    assert.throws(() => fs.openSync(file, 'wx+', 0o600))
  } finally { fs.closeSync(fd) }
}))

test('QA provider directories are private, shared within a run and isolated between runs', () => fixture(root => {
  const first = fs.mkdtempSync(path.join(root, 'run-'))
  const second = fs.mkdtempSync(path.join(root, 'run-'))
  const a = privateDirectory(first, 'evidence-provider'), b = privateDirectory(second, 'evidence-provider')
  assert.notEqual(a, b)
  assert.equal(privateDirectory(first, 'evidence-provider'), a)
  assert.equal(fs.statSync(a).mode & 0o777, 0o700)
  fs.symlinkSync(b, path.join(first, 'symlink'))
  assert.throws(() => privateDirectory(first, 'symlink'), /private owned/)
  assert.throws(() => privateDirectory(first, '../escape'), /Invalid QA/)
  fs.chmodSync(second, 0o755)
  assert.throws(() => privateDirectory(second, 'evidence-provider'), /private owned/)
}))
