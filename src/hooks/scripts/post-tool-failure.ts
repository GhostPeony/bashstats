import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('PostToolUseFailure').catch((err) => { logHookError('post-tool-failure', err); process.exit(0) })
