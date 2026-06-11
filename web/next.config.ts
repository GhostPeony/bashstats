import type { NextConfig } from 'next'

const isDev = process.env.NODE_ENV === 'development'

// CSP notes:
// - 'unsafe-inline' script/style is required by Next.js bootstrap scripts and by
//   public/dashboard.html, which is rendered into a same-origin srcDoc iframe on
//   profile pages (srcDoc inherits this parent CSP).
// - fonts.googleapis.com / fonts.gstatic.com serve the Inter + JetBrains Mono
//   fonts used by both the app shell and dashboard.html.
// - img-src allows GitHub avatars (github.com/<user>.png redirects to
//   avatars.githubusercontent.com).
// - 'unsafe-eval' is only added in dev for React Refresh / webpack eval sourcemaps.
const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
  `font-src 'self' https://fonts.gstatic.com`,
  `img-src 'self' data: https://github.com https://avatars.githubusercontent.com`,
  `connect-src 'self'`,
  `frame-src 'self'`,
  `frame-ancestors 'self'`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self' https://github.com`,
].join('; ')

const nextConfig: NextConfig = {
  output: 'standalone',
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ]
  },
}

export default nextConfig
