import { once } from 'node:events'
import { spawn } from 'node:child_process'
import electron from 'electron'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1' } })
await server.listen()

const child = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, LIVESUBS_DEV_URL: server.resolvedUrls.local[0] }
})

const stop = () => child.kill()
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
try {
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 0
} finally {
  process.removeListener('SIGINT', stop)
  process.removeListener('SIGTERM', stop)
  await server.close()
}
