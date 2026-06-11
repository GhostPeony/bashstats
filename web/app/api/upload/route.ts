import { NextRequest, NextResponse } from 'next/server'
import { getUserByToken, updateUserSnapshot, trackEvent } from '@/lib/db'
import type { ProfileSnapshot } from '@/lib/types'

// Cheap first-line in-memory rate limiter: 1 upload per 30s per user.
// Not authoritative (resets per serverless instance) — the DB check below is.
const lastUpload = new Map<number, number>()
const RATE_LIMIT_MS = 30_000

// Authoritative DB-backed rate limit window, based on users.last_upload_at
const DB_RATE_LIMIT_MS = 25_000

// Upload payload array bounds
const MAX_BADGES = 2000
const MAX_ACTIVITY = 5000
const MAX_SESSIONS = 5000
const MAX_WEEKLY_GOALS = 500

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json({ error: 'Missing authorization' }, { status: 401 })
  }

  const token = authHeader.slice(7)
  const user = await getUserByToken(token)
  if (!user) {
    return NextResponse.json({ error: 'Invalid token' }, { status: 401 })
  }

  // Rate limit — cheap in-memory first-line check
  const now = Date.now()
  const last = lastUpload.get(user.id) ?? 0
  if (now - last < RATE_LIMIT_MS) {
    const retryAfter = Math.ceil((RATE_LIMIT_MS - (now - last)) / 1000)
    return NextResponse.json(
      { error: 'Rate limited', retry_after: retryAfter },
      { status: 429 },
    )
  }

  // Rate limit — authoritative DB-backed check via last_upload_at
  if (user.last_upload_at) {
    const lastDb = new Date(user.last_upload_at).getTime()
    if (!Number.isNaN(lastDb) && now - lastDb < DB_RATE_LIMIT_MS) {
      const retryAfter = Math.ceil((DB_RATE_LIMIT_MS - (now - lastDb)) / 1000)
      return NextResponse.json(
        { error: 'Rate limited', retry_after: retryAfter },
        { status: 429 },
      )
    }
  }
  lastUpload.set(user.id, now)

  // Limit request body size (snapshot is ~60KB, reject anything over 500KB)
  const MAX_BODY = 512_000
  let bodyText: string
  try {
    bodyText = await req.text()
  } catch {
    return NextResponse.json({ error: 'Failed to read body' }, { status: 400 })
  }
  if (bodyText.length > MAX_BODY) {
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
  }

  let snapshot: ProfileSnapshot
  try {
    snapshot = JSON.parse(bodyText) as ProfileSnapshot
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Validate required structure and types
  if (
    !snapshot.stats || typeof snapshot.stats !== 'object' ||
    !snapshot.achievements || typeof snapshot.achievements !== 'object' ||
    !snapshot.achievements.xp || typeof snapshot.achievements.xp !== 'object' ||
    !snapshot.activity || !Array.isArray(snapshot.activity) ||
    !snapshot.sessions || !Array.isArray(snapshot.sessions)
  ) {
    return NextResponse.json({ error: 'Missing or invalid required fields' }, { status: 400 })
  }

  // Bound array lengths to keep stored snapshots sane
  if (Array.isArray(snapshot.achievements.badges) && snapshot.achievements.badges.length > MAX_BADGES) {
    return NextResponse.json(
      { error: `achievements.badges exceeds maximum length of ${MAX_BADGES}` },
      { status: 400 },
    )
  }
  if (snapshot.activity.length > MAX_ACTIVITY) {
    return NextResponse.json(
      { error: `activity exceeds maximum length of ${MAX_ACTIVITY}` },
      { status: 400 },
    )
  }
  if (snapshot.sessions.length > MAX_SESSIONS) {
    return NextResponse.json(
      { error: `sessions exceeds maximum length of ${MAX_SESSIONS}` },
      { status: 400 },
    )
  }
  const weeklyGoals = snapshot.weeklyGoals as unknown
  if (Array.isArray(weeklyGoals) && weeklyGoals.length > MAX_WEEKLY_GOALS) {
    return NextResponse.json(
      { error: `weeklyGoals exceeds maximum length of ${MAX_WEEKLY_GOALS}` },
      { status: 400 },
    )
  }
  if (
    weeklyGoals && typeof weeklyGoals === 'object' &&
    Array.isArray((weeklyGoals as { challenges?: unknown }).challenges) &&
    ((weeklyGoals as { challenges: unknown[] }).challenges).length > MAX_WEEKLY_GOALS
  ) {
    return NextResponse.json(
      { error: `weeklyGoals.challenges exceeds maximum length of ${MAX_WEEKLY_GOALS}` },
      { status: 400 },
    )
  }

  // Validate numeric fields are actually numbers and within reasonable bounds
  const xp = snapshot.achievements.xp
  if (
    typeof xp.totalXP !== 'number' || xp.totalXP < 0 || xp.totalXP > 100_000_000 ||
    typeof xp.rankNumber !== 'number' || xp.rankNumber < 0 ||
    typeof xp.rankTier !== 'string' || xp.rankTier.length > 30
  ) {
    return NextResponse.json({ error: 'Invalid XP data' }, { status: 400 })
  }

  const lt = snapshot.stats.lifetime
  if (
    typeof lt.totalSessions !== 'number' || lt.totalSessions < 0 ||
    typeof lt.totalPrompts !== 'number' || lt.totalPrompts < 0 ||
    typeof lt.totalDurationSeconds !== 'number' || lt.totalDurationSeconds < 0 ||
    typeof lt.totalTokens !== 'number' || lt.totalTokens < 0
  ) {
    return NextResponse.json({ error: 'Invalid lifetime stats' }, { status: 400 })
  }

  // Extract denormalized fields
  const badgesUnlocked = snapshot.achievements.badges
    ? snapshot.achievements.badges.filter((b) => b.unlocked).length
    : 0

  await updateUserSnapshot(user.id, snapshot, {
    totalXp: xp.totalXP,
    rankNumber: xp.rankNumber,
    rankTier: xp.rankTier,
    totalSessions: lt.totalSessions,
    totalPrompts: lt.totalPrompts,
    totalHours: Math.round((lt.totalDurationSeconds / 3600) * 10) / 10,
    currentStreak: snapshot.stats.time?.currentStreak ?? 0,
    longestStreak: snapshot.stats.time?.longestStreak ?? 0,
    badgesUnlocked,
    totalTokens: lt.totalTokens,
  })

  trackEvent('upload', user.id, {
    xp: xp.totalXP,
    rank: xp.rankTier,
    sessions: lt.totalSessions,
    badges: badgesUnlocked,
  })

  return NextResponse.json({ message: 'Uploaded' })
}
