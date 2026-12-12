// Local QA files only. Open before inspecting metadata so validation and reads
// refer to the same inode; never follow a caller-supplied symbolic link.
const fs = require('node:fs')
const path = require('node:path')

function owned(stat, directory = false) {
  if (!(directory ? stat.isDirectory() : stat.isFile()) ||
      (stat.mode & 0o077) || stat.uid !== process.getuid?.()) {
    throw Error('QA file must be a private owned regular file or directory')
  }
}

function readPrivateFile(filename) {
  if (fs.constants.O_NOFOLLOW === undefined) throw Error('QA requires no-follow file support')
  const fd = fs.openSync(filename, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    const stat = fs.fstatSync(fd)
    owned(stat)
    if (stat.size > 16 * 1024 * 1024) throw Error('QA file exceeds read limit')
    return fs.readFileSync(fd, 'utf8')
  } finally {
    fs.closeSync(fd)
  }
}

function privateDirectory(parent, name) {
  if (!path.isAbsolute(parent) || !/^[a-z][a-z0-9-]*$/.test(name)) throw Error('Invalid QA directory')
  const stat = fs.lstatSync(parent)
  owned(stat, true)
  const directory = path.join(parent, name)
  try { fs.mkdirSync(directory, { mode: 0o700 }) } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  owned(fs.lstatSync(directory), true)
  return directory
}

function readOpenLog(fd) {
  const bytes = Buffer.alloc(fs.fstatSync(fd).size)
  let offset = 0
  while (offset < bytes.length) {
    const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset)
    if (!count) break
    offset += count
  }
  return bytes.subarray(0, offset).toString('utf8')
}

module.exports = { readPrivateFile, privateDirectory, readOpenLog }
