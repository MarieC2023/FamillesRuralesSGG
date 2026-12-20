import { spawnSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { cibleApprouvee, portsApprouves } from '../../server/vercel/cible-approuvee.js'
import { originePreview } from '../../server/vercel/preview.js'

if (!originePreview(process.env, cibleApprouvee) ||
    typeof portsApprouves.preparerAuth !== 'function' || typeof portsApprouves.ouvrirPoolGel !== 'function') {
  throw new Error('ASSEMBLAGE_PREVIEW_NON_ATTESTE')
}
const build = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'inherit' })
if (build.status !== 0) throw new Error('BUILD_PREVIEW_ECHOUE')
const entree = new URL('../../dist/index.html', import.meta.url)
const html = await readFile(entree, 'utf8')
if (!html.includes('</head>') || html.includes('name="catalogue-public"')) throw new Error('ENTREE_PREVIEW_INATTENDUE')
await writeFile(entree, html.replace('</head>', '<meta name="catalogue-public" content="actif"></head>'))
