import fs from 'fs'
import path from 'path'
import os from 'os'
import { DATA_DIR, DB_FILENAME } from '../constants.js'
import { BashStatsDB } from '../db/database.js'
import { getClaudeSettingsPath } from '../installer/installer.js'
import { getGeminiSettingsPath, isGeminiAvailable, isGeminiInstalled } from '../installer/gemini.js'
import { getCopilotHooksPath, isCopilotAvailable } from '../installer/copilot.js'
import { getOpenCodePluginPath, isOpenCodeAvailable } from '../installer/opencode.js'
import { getAuth } from '../upload/uploader.js'

/** Marker comment appended to bashstats hook commands for identification. */
const MARKER = '# bashstats-managed'

export interface DoctorCheck {
  /** Short check name, e.g. "Database". */
  name: string
  /** Whether the check passed. */
  ok: boolean
  /** Critical checks determine the exit code; non-critical ones are warnings. */
  critical: boolean
  /** One-line status detail. */
  detail: string
  /** One-line fix hint, printed when the check fails. */
  hint?: string
}

interface HookCommand {
  command?: string
  [key: string]: unknown
}

interface HookEntry {
  hooks?: HookCommand[]
  [key: string]: unknown
}

// === Pure check helpers (unit-testable, no I/O) ===

/**
 * Returns true if the parsed ~/.claude/settings.json object contains at least
 * one bashstats-managed hook (identified by the `# bashstats-managed` marker).
 */
export function hasBashstatsHooks(settings: Record<string, unknown>): boolean {
  const hooks = settings.hooks as Record<string, HookEntry[]> | undefined
  if (!hooks || typeof hooks !== 'object') return false

  for (const entries of Object.values(hooks)) {
    if (!Array.isArray(entries)) continue
    for (const entry of entries) {
      if (entry.hooks?.some((h) => typeof h.command === 'string' && h.command.includes(MARKER))) {
        return true
      }
    }
  }
  return false
}

/**
 * Extracts the unique on-disk script paths referenced by bashstats-managed
 * hook commands (`node "<path>" # bashstats-managed`) in a parsed settings object.
 */
export function extractHookScriptPaths(settings: Record<string, unknown>): string[] {
  const hooks = settings.hooks as Record<string, HookEntry[]> | undefined
  if (!hooks || typeof hooks !== 'object') return []

  const paths = new Set<string>()
  for (const entries of Object.values(hooks)) {
    if (!Array.isArray(entries)) continue
    for (const entry of entries) {
      for (const h of entry.hooks ?? []) {
        if (typeof h.command !== 'string' || !h.command.includes(MARKER)) continue
        const match = h.command.match(/"([^"]+)"/)
        if (match) paths.add(match[1])
      }
    }
  }
  return [...paths]
}

/**
 * Returns true if the parsed ~/.claude.json object has the bashstats MCP server registered.
 */
export function hasMcpServer(claudeJson: Record<string, unknown>): boolean {
  const servers = claudeJson.mcpServers as Record<string, unknown> | undefined
  if (!servers || typeof servers !== 'object') return false
  return servers.bashstats !== undefined
}

/**
 * Returns the subset of paths that do not exist according to the supplied predicate.
 */
export function findMissingPaths(paths: string[], exists: (p: string) => boolean): string[] {
  return paths.filter((p) => !exists(p))
}

// === I/O helpers ===

function readJsonFile(filePath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(filePath)) return null
    return JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Record<string, unknown>
  } catch {
    return null
  }
}

/** Local-time ISO string (matching the DB timestamp format) for N days ago. */
function localDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.000`
}

/**
 * Runs every doctor check against the live environment and returns the results.
 * Pure logic lives in the exported helpers above; this function only does I/O.
 */
export function collectDoctorChecks(): DoctorCheck[] {
  const checks: DoctorCheck[] = []
  const dbPath = path.join(os.homedir(), DATA_DIR, DB_FILENAME)

  // 1. Database exists and opens
  let db: BashStatsDB | null = null
  if (!fs.existsSync(dbPath)) {
    checks.push({
      name: 'Database',
      ok: false,
      critical: true,
      detail: `not found at ${dbPath}`,
      hint: 'Run "bashstats init" to create it.',
    })
  } else {
    try {
      db = new BashStatsDB(dbPath)
      checks.push({ name: 'Database', ok: true, critical: true, detail: dbPath })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      checks.push({
        name: 'Database',
        ok: false,
        critical: true,
        detail: `could not open: ${message}`,
        hint: 'Reinstall with "npm install -g bashstats" (rebuilds the better-sqlite3 native module).',
      })
    }
  }

  // 2. Claude Code hooks present in ~/.claude/settings.json
  const settings = readJsonFile(getClaudeSettingsPath())
  const hooksPresent = settings !== null && hasBashstatsHooks(settings)
  checks.push({
    name: 'Claude Code hooks',
    ok: hooksPresent,
    critical: true,
    detail: hooksPresent
      ? `registered in ${getClaudeSettingsPath()}`
      : settings === null
        ? `${getClaudeSettingsPath()} missing or unreadable`
        : 'no bashstats-managed hooks found',
    hint: 'Run "bashstats init" to install hooks.',
  })

  // 3. MCP server registered in ~/.claude.json
  const claudeJsonPath = path.join(os.homedir(), '.claude.json')
  const claudeJson = readJsonFile(claudeJsonPath)
  const mcpRegistered = claudeJson !== null && hasMcpServer(claudeJson)
  checks.push({
    name: 'MCP server',
    ok: mcpRegistered,
    critical: true,
    detail: mcpRegistered ? `registered in ${claudeJsonPath}` : 'bashstats not registered',
    hint: 'Run "bashstats init" to register the MCP server.',
  })

  // 4. Hook scripts resolvable on disk
  const scriptPaths = settings !== null ? extractHookScriptPaths(settings) : []
  if (scriptPaths.length === 0) {
    checks.push({
      name: 'Hook scripts',
      ok: false,
      critical: true,
      detail: 'no bashstats hook commands found in settings',
      hint: 'Run "bashstats init" to install hooks.',
    })
  } else {
    const missing = findMissingPaths(scriptPaths, (p) => fs.existsSync(p))
    checks.push({
      name: 'Hook scripts',
      ok: missing.length === 0,
      critical: true,
      detail:
        missing.length === 0
          ? `all ${scriptPaths.length} script files exist on disk`
          : `${missing.length} of ${scriptPaths.length} missing (e.g. ${missing[0]})`,
      hint: 'Run "bashstats init" again — script paths change after package updates.',
    })
  }

  // 5. Event recency (last 7 days)
  if (db) {
    try {
      const cutoff = localDaysAgo(7)
      const row = db.prepare('SELECT COUNT(*) AS c FROM events WHERE timestamp >= ?').get(cutoff) as { c: number }
      checks.push({
        name: 'Recent activity',
        ok: row.c > 0,
        critical: false,
        detail: row.c > 0 ? `${row.c} events recorded in the last 7 days` : 'no events in the last 7 days',
        hint: 'No events yet — start a Claude Code session and stats will begin recording.',
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      checks.push({
        name: 'Recent activity',
        ok: false,
        critical: false,
        detail: `could not query events: ${message}`,
        hint: 'Run "bashstats init" to repair the database schema.',
      })
    }
  }

  // 6. Auth status
  const auth = getAuth()
  checks.push({
    name: 'Sync account',
    ok: auth !== null,
    critical: false,
    detail: auth ? `logged in as ${auth.username}` : 'not logged in (local-only mode)',
    hint: 'Optional — run "bashstats login" to sync stats to bashstats.com.',
  })

  // 7. Other detected agents
  if (isGeminiAvailable()) {
    const hooked = isGeminiInstalled()
    checks.push({
      name: 'Gemini CLI',
      ok: hooked,
      critical: false,
      detail: hooked ? `hooked via ${getGeminiSettingsPath()}` : 'detected but not hooked',
      hint: 'Run "bashstats init" to install Gemini hooks.',
    })
  }
  if (isCopilotAvailable()) {
    const hooked = fs.existsSync(getCopilotHooksPath())
    checks.push({
      name: 'Copilot CLI',
      ok: hooked,
      critical: false,
      detail: hooked ? `hooked via ${getCopilotHooksPath()}` : 'detected but not hooked',
      hint: 'Run "bashstats init" to install Copilot hooks.',
    })
  }
  if (isOpenCodeAvailable()) {
    const hooked = fs.existsSync(getOpenCodePluginPath())
    checks.push({
      name: 'OpenCode',
      ok: hooked,
      critical: false,
      detail: hooked ? `plugin installed at ${getOpenCodePluginPath()}` : 'detected but not hooked',
      hint: 'Run "bashstats init" to install the OpenCode plugin.',
    })
  }

  db?.close()
  return checks
}

/**
 * Prints one ✓/✗ line per check (plus a fix hint on failures).
 * Returns true when every critical check passed.
 */
export function printDoctorSummary(checks: DoctorCheck[]): boolean {
  for (const check of checks) {
    const mark = check.ok ? '✓' : '✗'
    console.log(`  ${mark} ${check.name} — ${check.detail}`)
    if (!check.ok && check.hint) {
      console.log(`      fix: ${check.hint}`)
    }
  }
  return checks.every((c) => c.ok || !c.critical)
}

/**
 * `bashstats doctor` — verifies the installation end to end.
 * Exits 0 when all critical checks pass, 1 otherwise.
 */
export function runDoctor(): void {
  console.log('bashstats doctor')
  console.log('')

  const checks = collectDoctorChecks()
  const healthy = printDoctorSummary(checks)

  console.log('')
  if (healthy) {
    console.log('All critical checks passed.')
  } else {
    console.log('Some critical checks failed. Follow the fix hints above, then re-run "bashstats doctor".')
    process.exitCode = 1
  }
}
