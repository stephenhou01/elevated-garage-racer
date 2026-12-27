import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const version = process.argv[2] ?? '20261227-v3'
if (!/^\d{8}-v\d+(?:-\d+)?$/.test(version)) {
  throw new Error('Expected version YYYYMMDD-vN or YYYYMMDD-vN-N')
}

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
execFileSync('npx', ['vite', 'build'], { stdio: 'inherit' })

const stage = '.local/ftp-release'
const prefix = `releases/${version}`
const release = `${stage}/${prefix}`
await rm(stage, { recursive: true, force: true })
await mkdir(release, { recursive: true })
await cp('dist', release, { recursive: true })

const html = await readFile('dist/index.html', 'utf8')
const tags = `<base href="./${prefix}/"><meta name="game-version" content="${version}">`
const charset = '<meta charset="utf-8" />'
const anchor = html.includes(charset) ? charset : '<head>'
if (!html.includes(anchor)) throw new Error('Missing HTML head')
await writeFile(`${stage}/index.html`, html.replace(anchor, anchor + tags))

const files = []
async function collect(dir) {
  for (const entry of await readdir(`${stage}/${dir}`, {
    withFileTypes: true,
  })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) await collect(path)
    else {
      const bytes = await readFile(`${stage}/${path}`)
      files.push({
        path,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      })
    }
  }
}
await collect(prefix)
files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
await writeFile(
  `${stage}/manifest.json`,
  JSON.stringify({ version, files }, null, 2) + '\n',
)
console.log(`Staged ${files.length} files in ${release}`)
