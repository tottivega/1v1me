import { createReadStream, existsSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { pipeline } from 'node:stream'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
}

/** Serves the built client, so one process is enough to run the whole game. */
export function serveClient(directory: URL) {
  const root = normalize(fileURLToPath(directory))
  return (req: IncomingMessage, res: ServerResponse): void => {
    let path: string
    try {
      path = normalize(join(root, decodeURIComponent((req.url ?? '/').split('?')[0]!)))
    } catch {
      res.writeHead(400).end()
      return
    }
    const inside = path === root || path.startsWith(root.endsWith(sep) ? root : root + sep)
    const isFile = inside && existsSync(path) && statSync(path).isFile()
    // A script from an older build is gone for good. HTML in its place would only confuse.
    if (!isFile && extname(path) !== '') {
      res.writeHead(404).end()
      return
    }
    // Any other path is a client route such as /room/WOLF-42.
    const file = isFile ? path : join(root, 'index.html')
    if (!existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/plain' })
      res.end('The client has not been built. Run "npm run build" first.')
      return
    }
    const hashed = file.includes(`${sep}assets${sep}`)
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    // Unlike pipe(), this also closes the file when the browser goes away halfway.
    pipeline(createReadStream(file), res, () => {})
  }
}
