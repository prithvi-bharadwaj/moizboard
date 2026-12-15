// Build the sample app with no server calls, embedding fonts and brand assets.
import { build } from 'vite'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('.', import.meta.url))
const artifact = process.argv.includes('--artifact')
const output = root + (artifact ? '../.context/artifacts/moizboard' : 'dist')
mkdirSync(output, { recursive: true })
const dataURL = (name, type) =>
  'data:' + type + ';base64,' + readFileSync(root + 'public/' + name).toString('base64')
const images = Object.fromEntries(
  readdirSync(root + 'public/brands').map((name) => [
    name.slice(0, -4),
    dataURL('brands/' + name, 'image/svg+xml'),
  ]),
)
const result = await build({
  configFile: false,
  envFile: false,
  root,
  mode: 'portable',
  esbuild: artifact ? { jsx: 'transform', jsxInject: "import React from 'react'" } : undefined,
  plugins: [
    {
      name: 'inline-images',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('.tsx')) return
        return source
          .replace(
            /(['"])\.\/brands\/\1\s*\+\s*file\s*\+\s*(['"])\.svg\2/,
            JSON.stringify(images) + '[file]',
          )
          .replaceAll('./moizboard.svg', dataURL('moizboard.svg', 'image/svg+xml'))
      },
    },
  ],
  build: {
    write: false,
    assetsInlineLimit: 1000000,
    rollupOptions: {
      input: root + 'main.tsx',
      external: artifact ? ['react', 'react-dom/client', 'react/jsx-runtime'] : [],
      output: { inlineDynamicImports: true },
    },
  },
})
const js = result.output.find((file) => file.type === 'chunk').code
const css = result.output.find((file) => file.fileName.endsWith('.css')).source
const sandboxStyle = artifact ? '.export,.importer,.settings form{display:none}' : ''
const html = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="conductor-theme" content="none"><meta name="conductor-embed-aspect" content="4:3"><title>Moizboard · Commerce demo</title><style>body{margin:0}${css}${sandboxStyle}</style></head><body><div id="root"></div><script type="module">${js.replaceAll('</script', '<\\/script')}</script></body></html>`
if (html.includes('./brands/') || html.includes('sk-ant-'))
  throw Error('Unexpected external reference or secret')
writeFileSync(output + (artifact ? '/index.html' : '/Moizboard.html'), html)
