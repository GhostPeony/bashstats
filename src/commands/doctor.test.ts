import { describe, it, expect } from 'vitest'
import { mergeHooks, HOOK_SCRIPTS } from '../installer/installer.js'
import { hasBashstatsHooks, extractHookScriptPaths, hasMcpServer, findMissingPaths } from './doctor.js'

describe('hasBashstatsHooks', () => {
  it('returns false for empty settings', () => {
    expect(hasBashstatsHooks({})).toBe(false)
  })

  it('returns false when hooks exist but none are bashstats-managed', () => {
    const settings = {
      hooks: {
        PreToolUse: [
          { matcher: 'Bash', hooks: [{ type: 'command', command: 'bashbros gate' }] },
        ],
      },
    }
    expect(hasBashstatsHooks(settings)).toBe(false)
  })

  it('returns true for settings produced by the installer', () => {
    const settings = mergeHooks({}, '/path/to/hooks')
    expect(hasBashstatsHooks(settings)).toBe(true)
  })

  it('returns false for malformed hooks values', () => {
    expect(hasBashstatsHooks({ hooks: 'not-an-object' })).toBe(false)
    expect(hasBashstatsHooks({ hooks: { SessionStart: 'not-an-array' } })).toBe(false)
  })
})

describe('extractHookScriptPaths', () => {
  it('returns empty array for empty settings', () => {
    expect(extractHookScriptPaths({})).toEqual([])
  })

  it('extracts one unique path per hook script from installer output', () => {
    const settings = mergeHooks({}, '/path/to/hooks')
    const paths = extractHookScriptPaths(settings)
    expect(paths).toHaveLength(Object.keys(HOOK_SCRIPTS).length)
    for (const scriptFile of Object.values(HOOK_SCRIPTS)) {
      expect(paths.some((p) => p.endsWith(scriptFile))).toBe(true)
    }
  })

  it('ignores non-bashstats hook commands', () => {
    const settings = {
      hooks: {
        PreToolUse: [
          { matcher: '', hooks: [{ type: 'command', command: 'node "/other/tool.js"' }] },
        ],
      },
    }
    expect(extractHookScriptPaths(settings)).toEqual([])
  })

  it('deduplicates repeated script paths', () => {
    const command = 'node "/hooks/stop.js" # bashstats-managed'
    const settings = {
      hooks: {
        Stop: [{ matcher: '', hooks: [{ type: 'command', command }] }],
        SessionEnd: [{ matcher: '', hooks: [{ type: 'command', command }] }],
      },
    }
    expect(extractHookScriptPaths(settings)).toEqual(['/hooks/stop.js'])
  })
})

describe('hasMcpServer', () => {
  it('returns false for empty config', () => {
    expect(hasMcpServer({})).toBe(false)
  })

  it('returns false when mcpServers exists without bashstats', () => {
    expect(hasMcpServer({ mcpServers: { other: { command: 'other-mcp' } } })).toBe(false)
  })

  it('returns true when bashstats is registered', () => {
    expect(hasMcpServer({ mcpServers: { bashstats: { command: 'bashstats-mcp', args: [] } } })).toBe(true)
  })

  it('returns false for malformed mcpServers', () => {
    expect(hasMcpServer({ mcpServers: 'nope' })).toBe(false)
  })
})

describe('findMissingPaths', () => {
  it('returns only paths the predicate rejects', () => {
    const existing = new Set(['/a.js', '/c.js'])
    expect(findMissingPaths(['/a.js', '/b.js', '/c.js'], (p) => existing.has(p))).toEqual(['/b.js'])
  })

  it('returns empty array when all paths exist', () => {
    expect(findMissingPaths(['/a.js'], () => true)).toEqual([])
  })
})
