#!/usr/bin/env node
/**
 * Generates the coloured file/folder icon subset used by `FileTypeIcon`
 * ("vscode" file icon style) from the `material-icon-theme` npm package (MIT).
 *
 * Usage: node scripts/gen-file-icons.mjs <path-to-extracted-package>
 *
 * - Reads `dist/material-icons.json` (manifest) and `icons/*.svg`.
 * - Copies only the icons referenced by the allow-lists below into
 *   `src/assets/file-icons/`, together with the package LICENSE.
 * - Rejects any SVG containing scripts, event handlers or external references.
 * - Writes `src/lib/file-icons.generated.ts` (lookup tables).
 *
 * The package is treated as untrusted data: nothing from it is executed.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_ICONS = path.join(ROOT, 'src/assets/file-icons')
const OUT_TS = path.join(ROOT, 'src/lib/file-icons.generated.ts')

const FILE_EXTENSIONS = [
  // compound extensions (resolved before simple ones)
  'd.ts',
  'test.ts',
  'spec.ts',
  'test.tsx',
  'spec.tsx',
  'test.js',
  'spec.js',
  'test.jsx',
  'spec.jsx',
  // code
  'ts',
  'tsx',
  'mts',
  'cts',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'rs',
  'go',
  'c',
  'h',
  'cpp',
  'hpp',
  'java',
  'kt',
  'swift',
  'rb',
  'php',
  'cs',
  'lua',
  'dart',
  'vue',
  'svelte',
  'astro',
  'sh',
  'bash',
  'zsh',
  'fish',
  'ps1',
  'sql',
  'graphql',
  'proto',
  'prisma',
  'tf',
  'nix',
  'ipynb',
  // markup / styles / data
  'html',
  'htm',
  'css',
  'scss',
  'sass',
  'less',
  'json',
  'jsonc',
  'json5',
  'yaml',
  'yml',
  'toml',
  'xml',
  'ini',
  'cfg',
  'conf',
  'env',
  'md',
  'mdx',
  'txt',
  'log',
  'lock',
  // documents
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'ppt',
  'pptx',
  // media
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'bmp',
  'svg',
  'mp3',
  'wav',
  'flac',
  'm4a',
  'aac',
  'mp4',
  'mov',
  'webm',
  'mkv',
  'avi',
  'ttf',
  'otf',
  'woff',
  'woff2',
  // archives / binaries
  'zip',
  'tar',
  'gz',
  'tgz',
  '7z',
  'rar',
  'exe',
  'dmg',
  'key',
  'pem',
]

const FILE_NAMES = [
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lock',
  'bun.lockb',
  'dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yaml',
  'compose.yml',
  'readme',
  'readme.md',
  'license',
  'license.md',
  'license.txt',
  'changelog.md',
  'contributing.md',
  'agents.md',
  'claude.md',
  '.gitignore',
  '.gitattributes',
  '.gitmodules',
  '.env.local',
  '.env.example',
  '.editorconfig',
  '.prettierrc',
  '.prettierrc.json',
  '.prettierignore',
  '.eslintrc',
  '.eslintrc.json',
  'eslint.config.js',
  'eslint.config.mjs',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
  'vite.config.js',
  'vitest.config.ts',
  'tailwind.config.js',
  'tailwind.config.ts',
  'makefile',
  'justfile',
  'go.mod',
  'go.sum',
  'requirements.txt',
  'pyproject.toml',
  '.npmrc',
  '.nvmrc',
  'tauri.conf.json',
  'biome.json',
]

const FOLDER_NAMES = [
  'src',
  'docs',
  'doc',
  'scripts',
  '.git',
  'node_modules',
  'test',
  'tests',
  '__tests__',
  'assets',
  'components',
  'lib',
  'config',
  'public',
  'dist',
  'build',
  'out',
  '.github',
  '.vscode',
  '.claude',
  'hooks',
  'types',
  'utils',
  'images',
  'img',
  'styles',
  'api',
  'server',
  'app',
  'i18n',
  'locales',
  'migrations',
  'target',
  'examples',
  'tmp',
  'temp',
]

const ICON_NAME_RE = /^[a-z0-9_-]+$/

function fail(msg) {
  console.error(`gen-file-icons: ${msg}`)
  process.exit(1)
}

/** Lower-cases manifest keys; the first spelling wins on collisions. */
function lowerMap(obj) {
  const map = new Map()
  for (const [k, v] of Object.entries(obj ?? {})) {
    const key = k.toLowerCase()
    if (!map.has(key)) map.set(key, v)
  }
  return map
}

/** Returns a reason string when the SVG is unsafe, otherwise null. */
function unsafeReason(svg) {
  if (/<script/i.test(svg)) return '<script>'
  if (/<foreignObject/i.test(svg)) return '<foreignObject>'
  if (/\son[a-z]+\s*=/i.test(svg)) return 'on* event handler'
  if (/javascript:/i.test(svg)) return 'javascript: URL'
  if (/<!ENTITY/i.test(svg)) return 'XML entity'
  const hrefs = svg.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)
  for (const [, value] of hrefs) {
    if (!value.startsWith('#')) return `external href "${value}"`
  }
  if (/url\(\s*['"]?(?!#)/i.test(svg)) return 'external url()'
  return null
}

const pkgDir = process.argv[2]
if (!pkgDir) fail('usage: node scripts/gen-file-icons.mjs <package-dir>')

const manifestPath = path.join(pkgDir, 'dist/material-icons.json')
const iconsDir = path.join(pkgDir, 'icons')
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
const pkgJson = JSON.parse(
  fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')
)

const extMap = lowerMap(manifest.fileExtensions)
const nameMap = lowerMap(manifest.fileNames)
const folderMap = lowerMap(manifest.folderNames)
const folderOpenMap = lowerMap(manifest.folderNamesExpanded)

const used = new Set()
function use(icon, context) {
  if (typeof icon !== 'string' || !ICON_NAME_RE.test(icon)) {
    fail(`invalid icon name for ${context}: ${JSON.stringify(icon)}`)
  }
  used.add(icon)
  return icon
}

const DEFAULT_FILE = use(manifest.file, 'default file')
const DEFAULT_FOLDER = use(manifest.folder, 'default folder')
const DEFAULT_FOLDER_OPEN = use(manifest.folderExpanded, 'default folder open')

const missing = []
const extensions = {}
for (const ext of FILE_EXTENSIONS) {
  const icon = extMap.get(ext)
  if (icon) extensions[ext] = use(icon, `.${ext}`)
  else missing.push(`ext:${ext}`)
}
const fileNames = {}
for (const name of FILE_NAMES) {
  const icon = nameMap.get(name)
  if (icon) fileNames[name] = use(icon, name)
  else missing.push(`name:${name}`)
}
const folderNames = {}
for (const name of FOLDER_NAMES) {
  const closed = folderMap.get(name)
  const open = folderOpenMap.get(name)
  if (closed && open) {
    folderNames[name] = [use(closed, `${name}/`), use(open, `${name}/ open`)]
  } else missing.push(`folder:${name}`)
}

// Fresh output directory (only our own generated files live there).
fs.mkdirSync(OUT_ICONS, { recursive: true })
for (const f of fs.readdirSync(OUT_ICONS)) {
  if (f.endsWith('.svg') || f === 'LICENSE') fs.rmSync(path.join(OUT_ICONS, f))
}

let totalBytes = 0
for (const icon of [...used].sort()) {
  const def = manifest.iconDefinitions?.[icon]
  const base = def?.iconPath ? path.basename(def.iconPath) : `${icon}.svg`
  if (base !== `${icon}.svg`) fail(`unexpected icon path for ${icon}: ${base}`)
  const src = path.join(iconsDir, base)
  const svg = fs.readFileSync(src, 'utf8')
  const reason = unsafeReason(svg)
  if (reason) fail(`unsafe SVG ${base}: ${reason}`)
  fs.writeFileSync(path.join(OUT_ICONS, base), svg)
  totalBytes += Buffer.byteLength(svg)
}
fs.copyFileSync(path.join(pkgDir, 'LICENSE'), path.join(OUT_ICONS, 'LICENSE'))

const json = value => JSON.stringify(value, null, 2)
const ts = `// GENERATED by scripts/gen-file-icons.mjs — do not edit by hand.
// Source: ${pkgJson.name}@${pkgJson.version} (${pkgJson.license}), see src/assets/file-icons/LICENSE.

export const DEFAULT_FILE_ICON = ${json(DEFAULT_FILE)}
export const DEFAULT_FOLDER_ICON = ${json(DEFAULT_FOLDER)}
export const DEFAULT_FOLDER_OPEN_ICON = ${json(DEFAULT_FOLDER_OPEN)}

/** Lower-case extension (without leading dot, may be compound) → icon name */
export const FILE_EXTENSION_ICONS: Record<string, string> = ${json(extensions)}

/** Lower-case exact file name → icon name */
export const FILE_NAME_ICONS: Record<string, string> = ${json(fileNames)}

/** Lower-case folder name → [closed icon, open icon] */
export const FOLDER_NAME_ICONS: Record<string, [string, string]> = ${json(folderNames)}
`
fs.writeFileSync(OUT_TS, ts)

console.log(
  `gen-file-icons: ${used.size} icons, ${totalBytes} bytes → ${path.relative(ROOT, OUT_ICONS)}`
)
if (missing.length) {
  console.log(
    `gen-file-icons: no mapping in manifest for ${missing.join(', ')}`
  )
}
