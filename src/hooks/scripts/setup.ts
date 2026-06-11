import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('Setup').catch((err) => { logHookError('setup', err); process.exit(0) })
