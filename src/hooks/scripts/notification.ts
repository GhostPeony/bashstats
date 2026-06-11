import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('Notification').catch((err) => { logHookError('notification', err); process.exit(0) })
