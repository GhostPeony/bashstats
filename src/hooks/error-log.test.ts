import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { logHookError } from './error-log.js'
import fs from 'fs'
import path from 'path'
import os from 'os'

describe('logHookError', () => {
  let logDir: string
  let logPath: string

  beforeEach(() => {
    logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bashstats-errlog-test-'))
    logPath = path.join(logDir, 'hook-errors.jsonl')
  })

  afterEach(() => {
    fs.rmSync(logDir, { recursive: true, force: true })
  })

  it('should append a JSON line with ts, context, message, and stack', () => {
    logHookError('post-tool-use', new Error('db locked'), logPath)

    const lines = fs.readFileSync(logPath, 'utf-8').trim().split('\n')
    expect(lines).toHaveLength(1)
    const entry = JSON.parse(lines[0])
    expect(entry.context).toBe('post-tool-use')
    expect(entry.message).toBe('db locked')
    expect(entry.stack).toContain('db locked')
    expect(entry.ts).toBeTruthy()
  })

  it('should handle non-Error values', () => {
    logHookError('stop', 'something broke', logPath)

    const entry = JSON.parse(fs.readFileSync(logPath, 'utf-8').trim())
    expect(entry.message).toBe('something broke')
    expect(entry.stack).toBeNull()
  })

  it('should append multiple entries as separate lines', () => {
    logHookError('a', new Error('one'), logPath)
    logHookError('b', new Error('two'), logPath)

    const lines = fs.readFileSync(logPath, 'utf-8').trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(JSON.parse(lines[0]).context).toBe('a')
    expect(JSON.parse(lines[1]).context).toBe('b')
  })

  it('should create the parent directory if missing', () => {
    const nested = path.join(logDir, 'deep', 'nested', 'hook-errors.jsonl')
    logHookError('session-start', new Error('boom'), nested)
    expect(fs.existsSync(nested)).toBe(true)
  })

  it('should truncate to the last ~200 lines when the file exceeds 1 MB', () => {
    // Each line ~600 bytes -> 2000 lines is well over 1 MB
    const filler = 'x'.repeat(580)
    const lines: string[] = []
    for (let i = 0; i < 2000; i++) {
      lines.push(JSON.stringify({ ts: 'old', context: `old-${i}`, message: filler, stack: null }))
    }
    fs.writeFileSync(logPath, lines.join('\n') + '\n')
    expect(fs.statSync(logPath).size).toBeGreaterThan(1024 * 1024)

    logHookError('fresh', new Error('after cap'), logPath)

    const remaining = fs.readFileSync(logPath, 'utf-8').trim().split('\n')
    expect(remaining.length).toBeLessThanOrEqual(201)
    // Oldest lines dropped, newest kept, fresh entry appended last
    expect(JSON.parse(remaining[0]).context).toBe('old-1800')
    expect(JSON.parse(remaining[remaining.length - 1]).context).toBe('fresh')
  })

  it('should never throw, even when the log path is unwritable', () => {
    // Use a path whose parent is a regular file so mkdirSync/appendFileSync fail
    const blocker = path.join(logDir, 'blocker')
    fs.writeFileSync(blocker, 'not a directory')
    const badPath = path.join(blocker, 'hook-errors.jsonl')
    expect(() => logHookError('ctx', new Error('boom'), badPath)).not.toThrow()
  })
})
