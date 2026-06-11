import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { BashStatsDB } from './database.js'
import fs from 'fs'
import path from 'path'
import os from 'os'

describe('BashStatsDB', () => {
  let db: BashStatsDB
  let dbPath: string

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `bashstats-test-${Date.now()}.db`)
    db = new BashStatsDB(dbPath)
  })

  afterEach(() => {
    db.close()
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath)
  })

  it('should create database with all tables', () => {
    const tables = db.getTableNames()
    expect(tables).toContain('events')
    expect(tables).toContain('sessions')
    expect(tables).toContain('prompts')
    expect(tables).toContain('daily_activity')
    expect(tables).toContain('achievement_unlocks')
    expect(tables).toContain('metadata')
  })

  it('should insert and query events', () => {
    db.insertEvent({
      session_id: 'test-session',
      hook_type: 'PostToolUse',
      tool_name: 'Bash',
      tool_input: '{"command":"ls"}',
      tool_output: '{"stdout":"file.txt"}',
      exit_code: 0,
      success: 1,
      cwd: '/tmp',
      project: 'test-project',
      timestamp: new Date().toISOString(),
    })
    const events = db.getEvents({ session_id: 'test-session' })
    expect(events).toHaveLength(1)
    expect(events[0].tool_name).toBe('Bash')
  })

  it('should insert and query sessions', () => {
    db.insertSession({
      id: 'sess-1',
      started_at: new Date().toISOString(),
      project: 'myproject',
    })
    const session = db.getSession('sess-1')
    expect(session).not.toBeNull()
    expect(session!.project).toBe('myproject')
  })

  it('should insert and query prompts', () => {
    db.insertSession({ id: 'sess-1', started_at: new Date().toISOString() })
    db.insertPrompt({
      session_id: 'sess-1',
      content: 'Fix the bug in auth',
      char_count: 19,
      word_count: 5,
      timestamp: new Date().toISOString(),
    })
    const prompts = db.getPrompts('sess-1')
    expect(prompts).toHaveLength(1)
    expect(prompts[0].content).toBe('Fix the bug in auth')
  })

  it('should upsert daily activity', () => {
    const today = new Date().toISOString().slice(0, 10)
    db.incrementDailyActivity(today, { prompts: 1 })
    db.incrementDailyActivity(today, { prompts: 1, tool_calls: 3 })
    const row = db.getDailyActivity(today)
    expect(row!.prompts).toBe(2)
    expect(row!.tool_calls).toBe(3)
  })

  it('should get and set metadata', () => {
    db.setMetadata('first_run', '2026-01-29')
    expect(db.getMetadata('first_run')).toBe('2026-01-29')
  })

  it('should delete metadata', () => {
    db.setMetadata('gemini_tokens_sess-1', '12345')
    db.deleteMetadata('gemini_tokens_sess-1')
    expect(db.getMetadata('gemini_tokens_sess-1')).toBeNull()
  })

  it('should store the model on session insert', () => {
    db.insertSession({
      id: 'sess-model',
      model: 'claude-opus-4-1',
      started_at: new Date().toISOString(),
      project: 'myproject',
    })
    const session = db.getSession('sess-model')
    expect(session!.model).toBe('claude-opus-4-1')
  })

  it('should migrate an existing database missing the model column', () => {
    db.close()
    fs.unlinkSync(dbPath)

    // Recreate an old-schema sessions table without the model column
    const raw = new Database(dbPath)
    raw.exec(`
      CREATE TABLE sessions (
        id TEXT PRIMARY KEY,
        agent TEXT NOT NULL DEFAULT 'claude-code',
        started_at TEXT NOT NULL,
        ended_at TEXT,
        stop_reason TEXT,
        prompt_count INTEGER DEFAULT 0,
        tool_count INTEGER DEFAULT 0,
        error_count INTEGER DEFAULT 0,
        project TEXT,
        duration_seconds INTEGER
      );
    `)
    raw.close()

    db = new BashStatsDB(dbPath)
    db.insertSession({ id: 'sess-1', model: 'claude-sonnet-4-5', started_at: new Date().toISOString() })
    expect(db.getSession('sess-1')!.model).toBe('claude-sonnet-4-5')
  })

  describe('cleanupOrphanedGeminiTokens', () => {
    it('should remove keys for sessions that have ended', () => {
      db.insertSession({ id: 'sess-ended', started_at: new Date().toISOString() })
      db.updateSession('sess-ended', { ended_at: new Date().toISOString() })
      db.setMetadata('gemini_tokens_sess-ended', '999')

      db.cleanupOrphanedGeminiTokens()
      expect(db.getMetadata('gemini_tokens_sess-ended')).toBeNull()
    })

    it('should remove keys for sessions older than 7 days', () => {
      db.insertSession({ id: 'sess-old', started_at: '2020-01-01T00:00:00.000' })
      db.setMetadata('gemini_tokens_sess-old', '999')

      db.cleanupOrphanedGeminiTokens()
      expect(db.getMetadata('gemini_tokens_sess-old')).toBeNull()
    })

    it('should keep keys for recent active sessions', () => {
      db.insertSession({ id: 'sess-active', started_at: new Date().toISOString() })
      db.setMetadata('gemini_tokens_sess-active', '999')

      db.cleanupOrphanedGeminiTokens()
      expect(db.getMetadata('gemini_tokens_sess-active')).toBe('999')
    })

    it('should not touch unrelated metadata keys', () => {
      db.setMetadata('first_run', '2026-01-29')
      db.cleanupOrphanedGeminiTokens()
      expect(db.getMetadata('first_run')).toBe('2026-01-29')
    })
  })
})
