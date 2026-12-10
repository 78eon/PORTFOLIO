export function adminRedirect(value, adminPath = 'admin') {
  const base = `/${adminPath}`
  if (typeof value !== 'string' || /[%\\\x00-\x20]/.test(value) || !value.startsWith('/')) return base
  try {
    const parsed = new URL(value, 'https://neon.invalid')
    return parsed.origin === 'https://neon.invalid' &&
      (parsed.pathname === base || parsed.pathname.startsWith(base + '/'))
      ? parsed.pathname + parsed.search : base
  } catch { return base }
}
