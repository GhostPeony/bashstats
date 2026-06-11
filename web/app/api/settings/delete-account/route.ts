import { NextRequest, NextResponse } from 'next/server'
import { getSession, clearSessionCookie } from '@/lib/auth'
import { getUserByGithubId, deleteUser, trackEvent } from '@/lib/db'
import { assertSameOrigin } from '@/lib/csrf'

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = await getUserByGithubId(session.githubId)
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  await deleteUser(user.id)
  trackEvent('account_delete', null, { deleted_user_id: user.id, username: user.username })
  await clearSessionCookie()

  return NextResponse.json({ ok: true })
}
