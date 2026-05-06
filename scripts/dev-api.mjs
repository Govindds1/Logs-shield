#!/usr/bin/env node
/**
 * Starts FastAPI from backend/ no matter which directory your shell is in.
 * Use: npm run dev:api (from anywhere under the repo)
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const backend = path.join(root, 'backend')

const args = ['main:app', '--reload', '--host', '127.0.0.1', '--port', '8000']

function run(cmd, cmdArgs) {
  const child = spawn(cmd, cmdArgs, { cwd: backend, stdio: 'inherit' })
  child.on('exit', (code, signal) => {
    if (signal) process.exit(1)
    process.exit(code ?? 0)
  })
}

const venvPython =
  process.platform === 'win32'
    ? path.join(backend, 'venv', 'Scripts', 'python.exe')
    : path.join(backend, 'venv', 'bin', 'python3')

if (existsSync(venvPython)) {
  run(venvPython, ['-m', 'uvicorn', ...args])
} else {
  console.error(
    'backend/venv not found. Create it with:\n  cd backend && python3 -m venv venv && ./venv/bin/pip install -r requirements.txt\n'
  )
  run('python3', ['-m', 'uvicorn', ...args])
}
