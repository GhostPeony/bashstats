import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('SubagentStop').catch((err) => { logHookError('subagent-stop', err); process.exit(0) })
