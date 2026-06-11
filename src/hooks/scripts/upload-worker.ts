/**
 * Background worker for snapshot upload.
 * Spawned detached from the stop hook so it never blocks Claude Code.
 * Usage: node upload-worker.js <dbPath> <apiToken>
 */
import { BashStatsDB } from '../../db/database.js'
import { buildSnapshot } from '../../upload/snapshot.js'
import { uploadSnapshot } from '../../upload/uploader.js'
import { logHookError } from '../error-log.js'

const [dbPath, apiToken] = process.argv.slice(2)
if (!dbPath || !apiToken) process.exit(1)

try {
  const db = new BashStatsDB(dbPath)
  const snapshot = buildSnapshot(db)
  db.close()
  await uploadSnapshot(snapshot, apiToken, 10000)
} catch (err) {
  // Nothing to do — this is best-effort background work
  logHookError('upload-worker', err)
}
