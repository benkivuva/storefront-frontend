import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.cwd()
const appDir = join(root, 'app')
const cssPath = join(appDir, 'assets/css/main.css')

const violations = []

const banned = [
  { pattern: /\bbg-gradient-(?:to|from|via)\b/, label: 'gradient utility' },
  { pattern: /\btext-transparent\b/, label: 'gradient text utility' },
  { pattern: /\bbackdrop-blur\b/, label: 'glassmorphism utility' },
  { pattern: /\bdrop-shadow\b/, label: 'drop shadow utility' },
  { pattern: /\bshadow-(?:sm|md|lg|xl|2xl)\b/, label: 'card shadow utility' },
  { pattern: /\brounded-(?:2xl|3xl)\b/, label: 'oversized radius utility' },
  { pattern: /\banimate-spin\b/, label: 'spinner utility (use the skeleton or button spinner)' },
  { pattern: /#[0-9a-fA-F]{3,8}\b/, label: 'raw hex color outside the token layer' },
]

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    const stat = statSync(path)

    if (stat.isDirectory()) {
      walk(path)
      continue
    }

    if (!/\.(vue|ts|js)$/.test(entry)) {
      continue
    }

    if (path.endsWith(join('types', 'api.ts'))) {
      continue
    }

    const source = readFileSync(path, 'utf8')
    const lines = source.split('\n')

    for (const [index, line] of lines.entries()) {
      for (const rule of banned) {
        if (rule.pattern.test(line)) {
          violations.push(`${relative(root, path)}:${index + 1} ${rule.label}`)
        }
      }
    }
  }
}

walk(appDir)

const css = readFileSync(cssPath, 'utf8')
const requiredTokens = [
  '--bg:',
  '--text:',
  '--primary:',
  '--danger:',
  '--focus-ring:',
  '--radius-sm:',
  '--color-canvas:',
  '--color-ink:',
  '.dark {',
]

for (const token of requiredTokens) {
  if (!css.includes(token)) {
    violations.push(`app/assets/css/main.css missing required token: ${token}`)
  }
}

if (existsSync(join(root, 'server/api'))) {
  violations.push('server/api is forbidden: the browser calls the Go API directly')
}

if (violations.length > 0) {
  console.error('Design contract violations:')
  for (const violation of violations) {
    console.error(`- ${violation}`)
  }
  process.exit(1)
}

console.log('Design contract check passed.')
