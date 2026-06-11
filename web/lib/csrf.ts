// Same-origin (CSRF) check for session-cookie-authenticated POST endpoints.
//
// Browsers always send an Origin header on cross-origin POSTs, so a missing
// Origin AND Referer on a POST is treated as a rejection. The CLI never calls
// these endpoints (it uses Bearer tokens against /api/upload), so this only
// affects browser traffic.
export function assertSameOrigin(request: Request): boolean {
  const host = request.headers.get('host')
  if (!host) return false

  const origin = request.headers.get('origin') ?? request.headers.get('referer')
  if (!origin) return false

  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
