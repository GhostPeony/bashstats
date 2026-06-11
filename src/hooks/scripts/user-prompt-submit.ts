import { handleHookEvent } from '../handler.js'
import { logHookError } from '../error-log.js'
handleHookEvent('UserPromptSubmit').catch((err) => { logHookError('user-prompt-submit', err); process.exit(0) })
