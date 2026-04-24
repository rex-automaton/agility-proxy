import express from 'express'

const app = express()

const TARGET = process.env.AGILITY_TARGET_URL || 'https://api.agc-dev.com'
const SECRET = process.env.PROXY_SECRET
const PORT = process.env.PORT || 3000

if (!SECRET) {
  console.error('FATAL: PROXY_SECRET env var is required')
  process.exit(1)
}

// Raw body parser — forward whatever comes in, as-is
app.use(express.raw({ type: '*/*', limit: '10mb' }))

// Health + egress IP
app.get('/', (_req, res) => {
  res.json({ ok: true, target: TARGET })
})

app.get('/ip', async (_req, res) => {
  try {
    const r = await fetch('https://ipv4.icanhazip.com')
    const ip = (await r.text()).trim()
    res.json({ egress_ip: ip })
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) })
  }
})

// Forward everything else to the target
app.use(async (req, res) => {
  if (req.headers['x-proxy-secret'] !== SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  const url = TARGET + req.originalUrl

  // Strip hop-by-hop and proxy-specific headers
  const outHeaders = {}
  for (const [key, value] of Object.entries(req.headers)) {
    const k = key.toLowerCase()
    if (k === 'host' || k === 'x-proxy-secret' || k === 'content-length' || k.startsWith('x-forwarded-')) continue
    if (typeof value === 'string') outHeaders[key] = value
  }

  try {
    const upstream = await fetch(url, {
      method: req.method,
      headers: outHeaders,
      body: (req.method === 'GET' || req.method === 'HEAD') ? undefined : req.body,
    })

    res.status(upstream.status)
    const ct = upstream.headers.get('content-type')
    if (ct) res.set('Content-Type', ct)
    const buf = Buffer.from(await upstream.arrayBuffer())
    res.send(buf)
  } catch (e) {
    res.status(502).json({ error: 'Upstream fetch failed', detail: e?.message || String(e) })
  }
})

app.listen(PORT, async () => {
  console.log(`[agility-proxy] listening on :${PORT}`)
  console.log(`[agility-proxy] target:  ${TARGET}`)
  try {
    const r = await fetch('https://ipv4.icanhazip.com')
    console.log(`[agility-proxy] egress: ${(await r.text()).trim()}`)
  } catch {}
})
