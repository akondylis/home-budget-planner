// Usage: npm run docs:check  (or: node scripts/check-doc-links.mjs [repoRoot])
// Lists broken relative markdown links (file targets + #anchors) in the repo's .md files,
// and docs/**/*.md files that no other .md links to (orphans). Exits 1 on a broken link.
// Rules: docs/documentation-guidelines.md › Checks.
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = process.argv[2] ?? '.'
// Tracked plus untracked, non-ignored .md files; -z keeps non-ASCII and spaced names unquoted
const files = execSync('git ls-files -z -co --exclude-standard -- "*.md"', { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean)
  .filter(f => !f.includes('node_modules') && fs.existsSync(path.join(root, f)))

const slug = h => h.trim().toLowerCase()
  .replace(/[`*_~]/g, '')
  .replace(/[^\p{L}\p{N}\s-]/gu, '')
  .replace(/\s/g, '-')

const anchorsCache = new Map()
function anchors(file) {
  if (anchorsCache.has(file)) return anchorsCache.get(file)
  const set = new Set()
  const counts = new Map()
  let inCode = false
  for (const line of fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/)) {
    if (/^\s*```/.test(line)) inCode = !inCode
    if (inCode) continue
    const m = line.match(/^#{1,6}\s+(.*)$/)
    if (!m) continue
    const base = slug(m[1])
    const n = counts.get(base) ?? 0
    counts.set(base, n + 1)
    set.add(n ? `${base}-${n}` : base)
  }
  anchorsCache.set(file, set)
  return set
}

const broken = []
const inbound = new Map()
for (const file of files) {
  const text = fs.readFileSync(path.join(root, file), 'utf8')
  const stripped = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
  for (const m of stripped.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    let target = m[1]
    if (/^(https?:|mailto:|tel:)/.test(target)) continue
    const [p, hash] = target.split('#')
    let resolved = file
    if (p) {
      resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), decodeURI(p)))
      if (!fs.existsSync(path.join(root, resolved))) { broken.push(`${file} -> ${target} (missing file)`); continue }
      if (resolved.endsWith('.md')) inbound.set(resolved, (inbound.get(resolved) ?? 0) + 1)
    }
    if (hash && resolved.endsWith('.md') && !anchors(resolved).has(hash.toLowerCase())) {
      broken.push(`${file} -> ${target} (missing anchor)`)
    }
  }
}
console.log(`Checked ${files.length} files`)
console.log(`BROKEN (${broken.length}):`)
broken.forEach(b => console.log('  ' + b))
const orphans = files.filter(f => f.startsWith('docs/') && !inbound.has(f))
console.log(`ORPHANS in docs/ (${orphans.length}):`)
orphans.forEach(o => console.log('  ' + o))
process.exitCode = broken.length ? 1 : 0
