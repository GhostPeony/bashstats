import { createRequire } from 'module'
import { Command } from 'commander'
import { runInit } from './commands/init.js'
import { runDoctor } from './commands/doctor.js'
import { runWeb } from './commands/web.js'
import { runStats } from './commands/stats.js'
import { runAchievements } from './commands/achievements.js'
import { runStreak } from './commands/streak.js'
import { runExport } from './commands/export-data.js'
import { runReset } from './commands/reset.js'
import { runUninstall } from './commands/uninstall.js'
import { runLogin } from './commands/login.js'
import { runLogout } from './commands/logout.js'
import { runShare } from './commands/share.js'
import { DEFAULT_PORT } from './constants.js'

// Resolves to the package root both from src/ (dev) and dist/ (build).
const require = createRequire(import.meta.url)
const pkg = require('../package.json') as { version: string }

const program = new Command()

program
  .name('bashstats')
  .description('Obsessive stat tracking, achievements, and badges for Claude Code')
  .version(pkg.version)

program.command('init').description('Install hooks and set up database').action(runInit)
program.command('doctor').description('Verify installation and diagnose problems').action(runDoctor)
program.command('web')
  .description('Open browser dashboard')
  .option('-p, --port <number>', 'Port to run on', String(DEFAULT_PORT))
  .option('--no-open', 'Do not open browser automatically')
  .action(runWeb)
program.command('stats').description('Quick stat summary').action(runStats)
program.command('achievements').description('List all badges with progress').action(runAchievements)
program.command('streak').description('Show current and longest streak').action(runStreak)
program.command('export').description('Export all data as JSON').action(runExport)
program.command('reset').description('Wipe all data').action(runReset)
program.command('uninstall').description('Remove hooks and data').action(runUninstall)
program.command('login').description('Sign in with GitHub to sync stats').action(runLogin)
program.command('logout').description('Sign out and stop syncing').action(runLogout)
program.command('share').description('Upload stats to bashstats.com').action(runShare)

program.action(() => {
  console.log('bashstats - Obsessive stat tracking for Claude Code')
  console.log('')
  console.log('Use "bashstats init" to install hooks.')
  console.log('Use "bashstats stats" for a quick summary.')
  console.log('Use "bashstats --help" for all commands.')
})

program.parse()
