import { handleHookEvent, getDbPath } from '../handler.js'
import { logHookError } from '../error-log.js'
import { getAuth } from '../../upload/uploader.js'
import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'
import os from 'os'
import { DATA_DIR } from '../../constants.js'
import { fileURLToPath } from 'url'

const UPLOAD_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes
const LAST_UPLOAD_FILE = path.join(os.homedir(), DATA_DIR, '.last_upload')

function shouldUpload(): boolean {
  try {
    if (!fs.existsSync(LAST_UPLOAD_FILE)) return true
    const lastUpload = parseInt(fs.readFileSync(LAST_UPLOAD_FILE, 'utf-8'), 10)
    return Date.now() - lastUpload > UPLOAD_INTERVAL_MS
  } catch {
    return true
  }
}

function markUploaded(): void {
  try {
    fs.writeFileSync(LAST_UPLOAD_FILE, String(Date.now()))
  } catch (err) {
    logHookError('stop:mark-uploaded', err)
  }
}

async function run() {
  await handleHookEvent('Stop')

  const auth = getAuth()
  if (!auth || !shouldUpload()) return

  const dbPath = getDbPath()
  if (!fs.existsSync(dbPath)) return

  // Mark now so concurrent stops don't also spawn uploads
  markUploaded()

  // Spawn detached background process for snapshot + upload
  // This returns immediately — the child runs independently
  const workerScript = path.join(path.dirname(fileURLToPath(import.meta.url)), 'upload-worker.js')
  const child = spawn('node', [workerScript, dbPath, auth.api_token], {
    detached: true,
    stdio: 'ignore',
  })
  child.unref()
}

run().catch((err) => { logHookError('stop', err); process.exit(0) })
