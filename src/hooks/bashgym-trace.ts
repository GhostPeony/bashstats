import fs from 'fs'
import path from 'path'
import os from 'os'
import { execSync } from 'child_process'
import { logHookError } from './error-log.js'

const BASHGYM_DIR = path.join(os.homedir(), '.bashgym')
const TRACES_DIR = path.join(BASHGYM_DIR, 'traces')

const RELEVANT_TOOLS = new Set([
  'Bash', 'Edit', 'Write', 'Read',
  'Glob', 'Grep',
  'WebFetch', 'WebSearch',
  'Task', 'TodoWrite',
  'AskUserQuestion',
  'NotebookEdit',
  'EnterPlanMode', 'ExitPlanMode',
  'Skill',
])

function getRepoInfo(cwd: string): Record<string, unknown> {
  const info: Record<string, unknown> = {
    path: cwd,
    name: path.basename(cwd) || 'unknown',
    git_remote: null,
    git_branch: null,
    is_git_repo: false,
  }
  if (!cwd) return info

  try {
    execSync('git rev-parse --is-inside-work-tree', {
      cwd, timeout: 2000, stdio: 'pipe',
    })
    info.is_git_repo = true
    try {
      info.git_remote = execSync('git remote get-url origin', {
        cwd, timeout: 2000, stdio: 'pipe',
      }).toString().trim()
    } catch { /* no remote */ }
    try {
      info.git_branch = execSync('git branch --show-current', {
        cwd, timeout: 2000, stdio: 'pipe',
      }).toString().trim()
    } catch { /* detached HEAD */ }
  } catch { /* not a git repo */ }

  return info
}

function extractCommand(toolInput: Record<string, unknown>): string {
  if (typeof toolInput === 'string') return toolInput
  if (toolInput?.command) return String(toolInput.command)
  if (toolInput?.content) return String(toolInput.content)
  return JSON.stringify(toolInput)
}

function extractOutput(toolResponse: Record<string, unknown>): string {
  if (typeof toolResponse === 'string') return toolResponse
  if (toolResponse?.stdout || toolResponse?.stderr) {
    return (String(toolResponse.stdout ?? '') + String(toolResponse.stderr ?? ''))
  }
  return JSON.stringify(toolResponse)
}

export function writeBashGymTrace(
  sessionId: string,
  toolName: string,
  toolInput: Record<string, unknown>,
  toolResponse: Record<string, unknown>,
  exitCode: number | null,
  cwd: string,
): void {
  if (!RELEVANT_TOOLS.has(toolName)) return
  try {
    fs.mkdirSync(TRACES_DIR, { recursive: true })

    const timestamp = new Date().toISOString()
    const stepId = `${timestamp}_${Math.random().toString(36).slice(2, 10)}`
    const command = extractCommand(toolInput)
    const output = extractOutput(toolResponse)

    const step = {
      step_id: stepId,
      timestamp,
      tool_name: toolName,
      command: command.slice(0, 5000),
      output: output.slice(0, 10000),
      exit_code: exitCode,
      success: exitCode !== null && exitCode !== undefined ? exitCode === 0 : null,
      cwd,
      repo: getRepoInfo(cwd),
      source_tool: 'claude_code',
      metadata: {},
      cognitive: null,
    }

    const traceFile = path.join(TRACES_DIR, `session_${sessionId}.jsonl`)
    fs.appendFileSync(traceFile, JSON.stringify(step) + '\n')
  } catch (err) {
    // Never let trace writing break the hook
    logHookError('bashgym-trace', err)
  }
}

export function writeBashGymSessionEnd(
  sessionId: string,
  stopReason: string,
): void {
  try {
    fs.mkdirSync(TRACES_DIR, { recursive: true })
    const metadataFile = path.join(TRACES_DIR, `session_${sessionId}_metadata.json`)
    const metadata = {
      session_id: sessionId,
      status: 'stopped',
      stop_reason: stopReason,
      stopped_at: new Date().toISOString(),
    }
    fs.writeFileSync(metadataFile, JSON.stringify(metadata, null, 2))
  } catch (err) {
    // Never let metadata writing break the hook
    logHookError('bashgym-session-end', err)
  }
}
