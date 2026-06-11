import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('PostToolUse').catch((err) => { logHookError('post-tool-use', err); process.exit(0) })
