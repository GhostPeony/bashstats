'use client'

import { useEffect, useState } from 'react'

interface ShareButtonsProps {
  username: string
  displayName: string
  rankTier: string
  rankNumber: number
  totalXp: number
  badgesUnlocked: number
  currentStreak: number
}

export default function ShareButtons(props: ShareButtonsProps) {
  // Canonical URL for SSR; swapped to the actual origin after hydration so
  // copy/share work correctly on preview deployments and local dev.
  const [profileUrl, setProfileUrl] = useState(`https://bashstats.com/u/${props.username}`)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setProfileUrl(`${window.location.origin}/u/${props.username}`)
  }, [props.username])

  const shareText = `${props.displayName} is ${props.rankTier} ${props.rankNumber} on bashstats — ${props.totalXp.toLocaleString('en-US')} XP, ${props.badgesUnlocked} badges, ${props.currentStreak}-day streak.`

  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(profileUrl)}`
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(profileUrl)}`

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(profileUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable (e.g. insecure context) — leave label unchanged.
    }
  }

  const btnStyle = { padding: '6px 14px', fontSize: '0.8rem' } as const

  return (
    <div className="share-buttons">
      <a className="btn" style={btnStyle} href={xUrl} target="_blank" rel="noopener noreferrer">
        Share on X
      </a>
      <a className="btn" style={btnStyle} href={linkedInUrl} target="_blank" rel="noopener noreferrer">
        Share on LinkedIn
      </a>
      <button className="btn" style={btnStyle} onClick={handleCopy}>
        {copied ? 'Link copied!' : 'Copy link'}
      </button>
    </div>
  )
}
