import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('SessionStart').catch((err) => { logHookError('session-start', err); process.exit(0) })
