import { NextRequest, NextResponse } from 'next/server'
import { clearSessionCookie } from '@/lib/auth'
import { assertSameOrigin } from '@/lib/csrf'

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }

  const publicOrigin = process.env.PUBLIC_URL || req.nextUrl.origin
  await clearSessionCookie()
  return NextResponse.redirect(new URL('/', publicOrigin), 303)
}
