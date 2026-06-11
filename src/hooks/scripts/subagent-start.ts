import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('SubagentStart').catch((err) => { logHookError('subagent-start', err); process.exit(0) })
