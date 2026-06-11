# bashstats

<img alt="bashstats dashboard" src="https://raw.githubusercontent.com/GhostPeony/bashstats/main/docs/dashboard.png" />

**Obsessive stat tracking for AI coding agents.** Every prompt, tool call, error, token, and late-night session — recorded, scored, and turned into 124 badges, daily streaks, and a 500-rank climb from Bronze to System Anomaly.

```bash
npm install -g bashstats && bashstats init
```

One command. Hooks are wired automatically, the local database is created, and the dashboard opens in your browser. Stats start recording the moment you begin your next session.

- **Multi-agent** — Claude Code, Gemini CLI, Copilot CLI, and OpenCode, all in one database
- **Local-first** — everything lives in SQLite at `~/.bashstats`; nothing leaves your machine unless you opt in
- **Hosted profiles** — `bashstats login` to sync, share a public profile, and climb the leaderboard at [bashstats.com](https://bashstats.com)

> Requires Node ≥ 18. `better-sqlite3` ships prebuilt binaries for common platforms, so install is typically download-and-go — see [Troubleshooting](#troubleshooting) if your platform needs to compile.

## What It Tracks

`bashstats init` auto-detects installed agents and hooks each one:

| Agent | Detection | Token Tracking |
|-------|-----------|----------------|
| Claude Code | Always installed (default) | Full (input, output, cache) |
| Gemini CLI | `~/.gemini` directory exists | Approximate (total only) |
| Copilot CLI | `copilot` binary available | Not available |
| OpenCode | `~/.config/opencode` exists | Not available |

For Claude Code, bashstats hooks into 12 events:

| Event | What it records |
|---|---|
| SessionStart | Session creation, project, agent type |
| UserPromptSubmit | Prompt content, character/word counts |
| PreToolUse | Tool invocations (Bash, Read, Edit, etc.) |
| PostToolUse | Tool results and exit codes |
| PostToolUseFailure | Failed tool calls |
| Stop | Session end time and duration |
| Notification | Errors and rate limits |
| SubagentStart | Subagent spawns |
| SubagentStop | Subagent completions |
| PreCompact | Context compactions |
| PermissionRequest | Permission prompts |
| Setup | Initialization events |

All agents share the same `~/.bashstats/bashstats.db` database. The dashboard's agent dropdown filters stats per agent, and the overview tab shows a breakdown when multiple agents are in use.

### Where hooks live

- **Claude Code** — `~/.claude/settings.json`
- **Gemini CLI** — `~/.gemini/settings.json`
- **Copilot CLI** — `~/.copilot/hooks/bashstats-hooks.json`
- **OpenCode** — `~/.config/opencode/plugins/bashstats.ts`

`bashstats uninstall` removes hooks from all agents.

## CLI Commands

| Command | Description |
|---|---|
| `bashstats init` | Install hooks, set up database, open dashboard |
| `bashstats doctor` | Verify installation and diagnose problems |
| `bashstats stats` | Quick stat summary in your terminal |
| `bashstats achievements` | List all badges with progress bars |
| `bashstats streak` | Show current and longest daily streak |
| `bashstats web` | Launch the browser dashboard |
| `bashstats login` | Sign in with GitHub for syncing |
| `bashstats logout` | Sign out and stop syncing |
| `bashstats share` | Upload stats and get your profile URL |
| `bashstats export` | Export all data as JSON |
| `bashstats reset` | Wipe all data |
| `bashstats uninstall` | Remove hooks and data |

### Options

```bash
bashstats web --port 8080    # Custom port (default: 17900)
bashstats web --no-open      # Don't auto-open browser
```

## Achievements

<img width="1732" height="917" alt="bashstats achievements" src="https://github.com/user-attachments/assets/63591b76-54ff-4659-b81a-e6310810e364" />

**124 badges across 16 categories, each with 5 tiers: Bronze, Silver, Gold, Diamond, Singularity.** Tiers are calibrated for year-long progression — Bronze lands in your first week, Singularity takes 12+ months of grinding.

| Category | Badges | Flavor |
|---|---|---|
| Volume | 5 | Prompts, tool calls, hours, characters, sessions |
| Tool Mastery | 7 | Shell Lord, Bookworm, Editor-in-Chief, Detective… |
| Time & Patterns | 10 | Night Owl, Witching Hour, Friday Shipper, Seasonal Coder |
| Session Behavior | 6 | One More Thing, Quick Draw, The Pivot, Context Crunch |
| Behavioral | 5 | Creature of Habit, Explorer, Novelist, Speed Demon |
| Prompt Patterns | 6 | Minimalist, The Apologizer, CAPS LOCK ENERGY, Code Dump |
| Resilience | 3 | Clean Hands, Resilient, Rate Limited |
| Error & Recovery | 5 | Rubber Duck, Third Time's the Charm, Phoenix |
| Tool Combos | 5 | Read-Edit-Run, Grep Ninja, Search and Destroy |
| Shipping & Projects | 4 | Shipper, PR Machine, Empire, Polyglot |
| Project Dedication | 5 | Monogamous, Project Hopper, Legacy Code, Greenfield |
| Multi-Agent | 12 | Hive Mind, Swarm Intelligence, Double Agent, Agent Smith |
| Wild Card | 12 | Copy Pasta, Trust Issues, Déjà Vu, It Works On My Machine |
| Token Usage | 10 | Token Burner, Cache Royalty, Token Whale, Heavy Hitter |
| Aspirational | 12 | Singularity-only monuments: Year of Code, 10,000 Hours, Token Billionaire |
| Secret | 17 | Hidden badges unlocked by specific behaviors. Discover them yourself. |

## Rank System

500 numbered ranks with an exponential XP curve. Early ranks come fast; the top 100 are a serious grind.

**Formula:** `cumXP(N) = floor(10 * N^2.2)`

| Tier | Ranks | Approx. Time |
|------|-------|-------------|
| Bronze | 1-100 | First few months |
| Silver | 101-200 | ~3-4 months |
| Gold | 201-300 | ~6-9 months |
| Diamond | 301-400 | ~12-18 months |
| Obsidian | 401-499 | Each rank takes weeks |
| System Anomaly | 500 | 2+ years |

**XP sources:** prompts (+1), sessions (+5), hours (+10/hr), streaks (+5/day), badge tier unlocks (50-1000), and weekly goals.

## Weekly Goals

Two systems that stack for bonus XP:

**Activity Multiplier** — XP bonus based on days active this week:

| Days Active | Multiplier |
|-------------|-----------|
| 1-2 | 1.0x-1.1x |
| 3-4 | 1.2x-1.3x |
| 5-6 | 1.5x-1.75x |
| 7 | 2.0x |

**Challenge Cards** — 3 rotating challenges generated each Monday from a pool of ~25. Complete them for bonus XP (100-300 per challenge). Examples: "Use 5+ tools in one session", "Submit 50 prompts this week", "Hit a 7-day streak".

## Dashboard

The browser dashboard at `http://localhost:17900` includes:

- **Overview** — Recent badges, rank progress, stat cards, activity heatmap, and recent sessions at a glance
- **Stats** — Lifetime totals, tool breakdowns, time analysis, session records, and project stats
- **Achievements** — All 124 badges with tier progress, organized by category
- **Timeline** — Activity heatmap and session history with sparkline charts

## Hosted Profiles & Leaderboard

bashstats is local-first: nothing leaves your machine until you opt in. When you're ready to flex:

1. **Sign in** — `bashstats login` opens GitHub OAuth in your browser. Your account is created and linked automatically.
2. **Sync** — After login, stats sync to bashstats.com automatically at the end of every session.
3. **Share** — `bashstats share` uploads your latest stats on demand and prints your profile URL.
4. **Profile** — Your hosted profile at `bashstats.com/u/username` embeds the same dashboard you see locally — rank, badges, activity heatmap, and stats.
5. **Leaderboard** — Compete globally at [bashstats.com/leaderboard](https://bashstats.com/leaderboard), sortable by XP, rank, sessions, streaks, badges, and tokens.
6. **Privacy** — Control visibility from the [settings page](https://bashstats.com/settings). Hide from the leaderboard, go anonymous, hide project names, or keep your profile fully private.

Signing in is optional. bashstats works entirely offline without it, and `bashstats logout` stops syncing at any time.

## MCP Server

`bashstats init` registers an MCP server so Claude Code can access your stats directly during conversations — no shell commands needed. Ask things like "what are my stats?", "what badges am I close to?", or "how are my weekly goals?".

| Tool | What it returns |
|------|----------------|
| `bashstats_overview` | Rank, XP, streak, lifetime totals, today's activity, tokens |
| `bashstats_achievements` | Unlocked badge count, closest to unlock, recent unlocks |
| `bashstats_goals` | Weekly challenge progress, days active, multiplier |

The server is registered in `~/.claude.json` and runs via stdio. `bashstats uninstall` removes it.

## Data Storage & Privacy

All data is stored locally in `~/.bashstats/bashstats.db` (SQLite with WAL mode). Nothing is sent anywhere unless you opt in with `bashstats login`, which syncs aggregated stats to bashstats.com for your hosted profile and leaderboard placement. Tables:

- `events` — Every hook event with full context
- `sessions` — Session lifecycle (start, end, duration, counts, token usage)
- `prompts` — Prompt content and word/char counts
- `daily_activity` — Aggregated daily stats
- `achievement_unlocks` — Badge tier unlock timestamps
- `weekly_goals` — Weekly challenge cards and completion status
- `weekly_xp` — Weekly XP totals with multiplier tracking

`bashstats export` dumps everything as JSON. `bashstats reset` wipes it. `bashstats uninstall` removes hooks, the MCP server, and your data — no traces left.

## Troubleshooting

**First stop:** `bashstats doctor`. It verifies the database, hooks, MCP registration, hook script paths, recent activity, and sync status — each with a ✓/✗ and a fix hint.

**`npm install -g bashstats` fails building `better-sqlite3`** — better-sqlite3 downloads a prebuilt binary for common platforms and Node versions (via `prebuild-install`), so most installs never compile anything. If no prebuilt binary matches your platform or Node version, npm falls back to compiling with node-gyp, which needs a C++ toolchain:

- **Windows:** install Visual Studio Build Tools (the "Desktop development with C++" workload) — `npm install -g windows-build-tools` is deprecated; use the [Visual Studio installer](https://visualstudio.microsoft.com/visual-cpp-build-tools/). Python 3 is also required.
- **macOS:** `xcode-select --install`
- **Linux:** `sudo apt install build-essential python3` (or your distro's equivalent)

Switching to an LTS Node release (18, 20, or 22) usually sidesteps compilation entirely.

**Hooks stopped firing after updating bashstats** — global package updates can change the hook script paths. Run `bashstats init` again (it's idempotent), then `bashstats doctor` to confirm.

**Dashboard port in use** — `bashstats web --port 8080`.

## Tech Stack

- TypeScript + Node.js 18+
- SQLite via `better-sqlite3`
- Express for the dashboard server
- Commander for the CLI
- tsup for bundling
- vitest for tests

## Development

```bash
git clone https://github.com/GhostPeony/bashstats.git
cd bashstats
npm install
npm run build
npm link
bashstats init
```

## License

MIT
