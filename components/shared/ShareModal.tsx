'use client'

import { X, Copy, CheckCheck, Share2 } from 'lucide-react'
import { useState } from 'react'
import { SHARE_LINKS } from '@/lib/utils'
import toast from 'react-hot-toast'

interface ShareModalProps {
  donorName: string
  bloodType: string
  donorId: string
  donationCount?: number
  area?: string
  isAvailable?: boolean
  onClose: () => void
}

export default function ShareModal({ donorName, bloodType, donorId, onClose }: ShareModalProps) {
  const [copied, setCopied]               = useState(false)
  const [messengerCopied, setMessengerCopied] = useState(false)
  const profileUrl = `${window.location.origin}/donor/${donorId}`
  const shareText  = `🩸 Blood Donor Available!\n${donorName} (${bloodType}) — BADHON UFTB\n${profileUrl}`

  const copyLink = async () => {
    await navigator.clipboard.writeText(profileUrl)
    setCopied(true)
    toast.success('Link copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  /**
   * Messenger share strategy (no registered FB App needed):
   *  Mobile  → fb-messenger:// deep-link → opens Messenger app directly
   *  Any     → Web Share API if available → OS share sheet (includes Messenger)
   *  Desktop → copy pre-filled message to clipboard + open messenger.com
   *            (facebook.com/dialog/send requires approved FB app & domain — unusable)
   */
  const handleMessenger = async () => {
    const ua       = navigator.userAgent || ''
    const isMobile = /Android|iPhone|iPad|iPod/i.test(ua)

    if (isMobile) {
      window.location.href =
        `fb-messenger://share/?link=${encodeURIComponent(profileUrl)}`
      await new Promise(r => setTimeout(r, 1800))
    }

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${donorName} — Blood Donor`,
          text:  shareText,
          url:   profileUrl,
        })
        return
      } catch { /* cancelled or not supported */ }
    }

    // Desktop fallback: copy text, open messenger.com for pasting
    try {
      await navigator.clipboard.writeText(shareText)
      setMessengerCopied(true)
      toast.success('Message copied! Paste it in any Messenger conversation.', { duration: 5000 })
      setTimeout(() => window.open('https://www.messenger.com/', '_blank', 'noopener'), 600)
      setTimeout(() => setMessengerCopied(false), 5000)
    } catch {
      toast.error('Could not copy. Please copy the link manually.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="clay-card-static w-full max-w-sm p-6 relative z-10 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-display text-xl tracking-wide">SHARE DONOR</h3>
            <p className="text-text-muted text-sm">{donorName} · {bloodType}</p>
          </div>
          <button onClick={onClose}
            className="p-1.5 rounded-clay hover:bg-card text-text-muted hover:text-text-primary transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">

          {/* WhatsApp */}
          <a
            href={SHARE_LINKS.whatsapp(profileUrl, donorName, bloodType)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3.5 rounded-clay bg-green-500/10 border border-green-500/20 hover:bg-green-500/20 transition-colors group"
          >
            <div className="w-9 h-9 rounded-clay bg-green-500/20 flex items-center justify-center text-green-400 group-hover:bg-green-500/30">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
            </div>
            <div>
              <p className="font-medium text-green-400 text-sm">Share on WhatsApp</p>
              <p className="text-text-muted text-xs">Send to contacts or groups</p>
            </div>
          </a>

          {/* Messenger */}
          <button
            onClick={handleMessenger}
            className="w-full flex items-center gap-3 p-3.5 rounded-clay bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/20 transition-colors group"
          >
            <div className="w-9 h-9 rounded-clay bg-blue-500/20 flex items-center justify-center text-blue-400 group-hover:bg-blue-500/30">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.092.301 2.246.464 3.443.464 6.627 0 12-4.975 12-11.111S18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8l3.131 3.259L19.752 8l-6.561 6.963z"/>
              </svg>
            </div>
            <div className="text-left">
              <p className="font-medium text-blue-400 text-sm">
                {messengerCopied ? 'Copied! Paste in Messenger' : 'Send via Messenger'}
              </p>
              <p className="text-text-muted text-xs">
                {messengerCopied
                  ? 'messenger.com is opening in a new tab…'
                  : 'Mobile: opens app · Desktop: copies & opens Messenger'}
              </p>
            </div>
          </button>

          {/* Copy Link */}
          <button
            onClick={copyLink}
            className="w-full flex items-center gap-3 p-3.5 rounded-clay bg-card border border-border hover:bg-card-hover transition-colors group"
          >
            <div className="w-9 h-9 rounded-clay bg-red/10 flex items-center justify-center text-red">
              {copied ? <CheckCheck size={18} className="text-green-400" /> : <Copy size={18} />}
            </div>
            <div className="text-left">
              <p className="font-medium text-text-primary text-sm">{copied ? 'Copied!' : 'Copy Link'}</p>
              <p className="text-text-muted text-xs truncate max-w-[200px]">{profileUrl}</p>
            </div>
          </button>

          {/* Native OS share — only rendered when Web Share API is available */}
          {typeof window !== 'undefined' && typeof (window.navigator as any).share === 'function' && (
            <button
              onClick={async () => {
                try {
                  await navigator.share({
                    title: `${donorName} — Blood Donor`,
                    text:  shareText,
                    url:   profileUrl,
                  })
                } catch { /* dismissed */ }
              }}
              className="w-full flex items-center gap-3 p-3.5 rounded-clay bg-card border border-border hover:bg-card-hover transition-colors group"
            >
              <div className="w-9 h-9 rounded-clay bg-red/10 flex items-center justify-center text-red">
                <Share2 size={18} />
              </div>
              <div className="text-left">
                <p className="font-medium text-text-primary text-sm">More Options</p>
                <p className="text-text-muted text-xs">Share via other apps</p>
              </div>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
