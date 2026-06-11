import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('PreToolUse').catch((err) => { logHookError('pre-tool-use', err); process.exit(0) })
