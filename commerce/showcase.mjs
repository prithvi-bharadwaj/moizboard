// Publish only the sample frontend. Secrets, customer records, local endpoints
// and the personalized demo portrait do not belong in this directory.
import { build } from 'vite'
import { fileURLToPath } from 'node:url'
import { cpSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
const root = fileURLToPath(new URL('.', import.meta.url))
const outDir = root + 'dist/showcase'
const origin = process.env.MOIZBOARD_ORIGIN || 'https://moiz.prithvibharadwaj.com'
await build({
  root,
  configFile: false,
  envFile: false,
  mode: 'showcase',
  publicDir: false,
  build: { outDir, emptyOutDir: true },
})
for (const file of ['brands', 'moizboard.svg'])
  cpSync(root + 'public/' + file, outDir + '/' + file, { recursive: true })
cpSync(root + 'link-preview.png', outDir + '/preview.png')
for (const name of [
  'moizboard.mp4',
  'moizboard-vertical.mp4',
  'moizboard.vtt',
  'moizboard.jpg',
  'moizboard-vertical.jpg',
])
  cpSync(root + 'trailer/' + name, outDir + '/' + name)
const index = outDir + '/index.html'
const head = `<meta name="theme-color" content="#fbfbfa">
<meta name="robots" content="noindex">
<meta name="description" content="Explore fictional results for Native and Caskers. Inspect the P&amp;L, separate automatic renewals from manual reorders and test the cost of higher ad spend.">
<meta property="og:type" content="website">
<meta property="og:title" content="Moizboard · Where did the profit come from?">
<meta property="og:description" content="Native and Caskers with sample numbers. Check a payout, review the P&amp;L and export the close.">
${origin ? '<meta property="og:image" content="' + new URL('/preview.png', origin).href + '">' : ''}
<meta name="twitter:card" content="summary_large_image"> `
writeFileSync(
  index,
  readFileSync(index, 'utf8')
    .replace('</head>', head + '</head>')
    .replace('Commerce analytics', 'Native demo · Sample data'),
)
for (const file of readdirSync(outDir + '/assets').filter((f) => f.endsWith('.js'))) {
  const content = readFileSync(outDir + '/assets/' + file, 'utf8')
  if (/moiz\.jpg|Moiz Ali|sk-ant-|api\.anthropic\.com|\.\/api\/|Native is a demo/.test(content))
    throw Error('Unexpected private reference in client bundle')
}
