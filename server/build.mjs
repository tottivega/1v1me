import { rmSync } from 'node:fs'
import { build } from 'esbuild'

rmSync('dist', { recursive: true, force: true })

// Two entry points share one bundle: `index` for a normal process, `app` for Vercel.
await build({
  entryPoints: ['src/index.ts', 'src/app.ts'],
  outdir: 'dist',
  outbase: '.',
  entryNames: '[name]',
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  external: ['ws', 'redis'],
  logLevel: 'info',
})
