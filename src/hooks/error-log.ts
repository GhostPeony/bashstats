import fs from 'fs'
import path from 'path'
import os from 'os'
import { DATA_DIR } from '../constants.js'

const MAX_LOG_BYTES = 1024 * 1024 // 1 MB
const KEEP_LINES = 200

export function getErrorLogPath(): string {
  return path.join(os.homedir(), DATA_DIR, 'hook-errors.jsonl')
}

/**
 * Append a JSON line `{ts, context, message, stack}` to the hook error log.
 * If the file exceeds 1 MB it is truncated to the last ~200 lines first.
 * Must never throw — hooks must never break an agent session.
 */
export function logHookError(context: string, err: unknown, logPath?: string): void {
  try {
    const file = logPath ?? getErrorLogPath()
    fs.mkdirSync(path.dirname(file), { recursive: true })

    try {
      const stat = fs.statSync(file)
      if (stat.size > MAX_LOG_BYTES) {
        const lines = fs.readFileSync(file, 'utf-8').split('\n').filter(l => l.length > 0)
        fs.writeFileSync(file, lines.slice(-KEEP_LINES).join('\n') + '\n')
      }
    } catch { /* file does not exist yet */ }

    const message = err instanceof Error ? err.message : String(err)
    const stack = err instanceof Error ? (err.stack ?? null) : null
    const line = JSON.stringify({ ts: new Date().toISOString(), context, message, stack })
    fs.appendFileSync(file, line + '\n')
  } catch {
    // Never let error logging break a hook
  }
}
