import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('PreCompact').catch((err) => { logHookError('pre-compact', err); process.exit(0) })
