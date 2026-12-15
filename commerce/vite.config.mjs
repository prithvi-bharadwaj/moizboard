import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { ask, status, sync } from './providers.mjs'

function configureServer(server) {
  const env = { ...loadEnv(server.config.mode, server.config.root, ''), ...process.env }
  server.middlewares.use('/api', async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    const host = req.headers.host
    if (
      !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
      req.headers.origin !== 'http://' + host ||
      req.method !== 'POST' ||
      req.headers['content-type'] !== 'application/json'
    ) {
      res.writeHead(403).end('{}')
      return
    }
    try {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 60000) throw Error('Report too large.')
      }
      const data = JSON.parse(raw)
      let response
      if (req.url === '/status') response = status(env)
      else if (req.url === '/sync') response = { rows: await sync(env, data.source, data.month) }
      else if (req.url === '/ask') response = { answer: await ask(env, data) }
      else throw Error('Unknown request.')
      res.end(JSON.stringify(response))
    } catch (e) {
      res
        .writeHead(400)
        .end(
          JSON.stringify({
            error:
              e instanceof TypeError || e instanceof SyntaxError
                ? 'Invalid request or provider response.'
                : e.message,
          }),
        )
    }
  })
}
export default defineConfig({
  base: './',
  server: { cors: false },
  plugins: [
    react(),
    { name: 'commerce-api', configureServer, configurePreviewServer: configureServer },
  ],
})
