import { Readable } from 'node:stream'
import process from 'node:process'

const hopByHopHeaders = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
])

export default async function handler(req, res) {
  const apiBaseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '')
  if (!apiBaseUrl) {
    res.statusCode = 503
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'API_BASE_URL is not configured' }))
    return
  }

  const incomingUrl = new URL(req.url, 'http://vercel.local')
  const apiPath = incomingUrl.pathname.replace(/^\/api-proxy(?=\/|$)/, '/api')
  let targetUrl
  try {
    const apiOrigin = new URL(apiBaseUrl)
    if (
      !['http:', 'https:'].includes(apiOrigin.protocol) ||
      apiOrigin.username ||
      apiOrigin.password ||
      apiOrigin.pathname !== '/' ||
      apiOrigin.search ||
      apiOrigin.hash
    ) {
      throw new Error('API_BASE_URL must be an HTTP(S) origin')
    }
    targetUrl = new URL(`${apiPath}${incomingUrl.search}`, apiOrigin)
  } catch {
    res.statusCode = 503
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'API_BASE_URL must be an HTTP(S) origin' }))
    return
  }
  const headers = new Headers()

  for (const [name, value] of Object.entries(req.headers)) {
    if (value && !hopByHopHeaders.has(name.toLowerCase())) {
      headers.set(name, Array.isArray(value) ? value.join(', ') : value)
    }
  }

  try {
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
    const upstreamResponse = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: hasBody ? Readable.toWeb(req) : undefined,
      duplex: hasBody ? 'half' : undefined,
      redirect: 'manual',
    })

    res.statusCode = upstreamResponse.status
    upstreamResponse.headers.forEach((value, name) => {
      if (!hopByHopHeaders.has(name.toLowerCase()) && name.toLowerCase() !== 'set-cookie') {
        res.setHeader(name, value)
      }
    })
    const cookies =
      typeof upstreamResponse.headers.getSetCookie === 'function'
        ? upstreamResponse.headers.getSetCookie()
        : [upstreamResponse.headers.get('set-cookie')].filter(Boolean)
    if (cookies.length > 0) {
      res.setHeader('set-cookie', cookies)
    }

    if (!upstreamResponse.body) {
      res.end()
      return
    }

    Readable.fromWeb(upstreamResponse.body).pipe(res)
  } catch (error) {
    console.error('Vercel API proxy failed:', error)
    if (!res.headersSent) {
      res.statusCode = 502
      res.setHeader('content-type', 'application/json; charset=utf-8')
      res.end(JSON.stringify({ error: 'API upstream unavailable' }))
    } else {
      res.destroy(error)
    }
  }
}
