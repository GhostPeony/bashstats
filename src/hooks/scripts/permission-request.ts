import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('PermissionRequest').catch((err) => { logHookError('permission-request', err); process.exit(0) })
