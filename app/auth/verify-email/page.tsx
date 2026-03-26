'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { generateDonorId } from '@/lib/utils'
import { Droplets, Mail, CheckCircle, Loader2 } from 'lucide-react'

// This page serves two roles:
//  1. "Waiting" screen — shown right after signup (no hash in URL)
//  2. "Callback" handler — Supabase redirects here after email link click
//     URL will contain #access_token=... or ?token_hash=...

export default function VerifyEmailPage() {
  const router = useRouter()
  const supabase = createClient()
  const [status, setStatus] = useState<'waiting' | 'processing' | 'done' | 'error'>('waiting')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const handleCallback = async () => {
      // Supabase sets the session from the URL hash automatically.
      // We just need to check if a session now exists.
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return   // No session → still on the waiting screen

      setStatus('processing')

      const user = session.user
      const meta = user.user_metadata || {}

      // If pending_registration flag is set, create the donor row now
      if (meta.pending_registration) {
        try {
          // Check if donor row already exists (prevent duplicates on re-visit)
          const { data: existing } = await supabase
            .from('donors').select('id').eq('user_id', user.id).single()

          if (!existing) {
            // Build picture_url from avatar uploaded during registration
            const extensions = ['jpg', 'jpeg', 'png', 'webp']
            let picture_url: string | null = null
            for (const ext of extensions) {
              const path = `${user.id}/avatar.${ext}`
              const { data } = supabase.storage.from('donor-pictures').getPublicUrl(path)
              // Supabase always returns a URL even for missing files — verify by trying to list
              const { data: list } = await supabase.storage.from('donor-pictures').list(user.id, { search: `avatar.${ext}` })
              if (list && list.length > 0) { picture_url = data.publicUrl; break }
            }

            const { error: donorError } = await supabase.from('donors').insert({
              display_id: generateDonorId(),
              user_id: user.id,
              name: meta.name || '',
              blood_type: meta.blood_type || '',
              email: user.email || '',
              contact_1: meta.contact_1 || '',
              contact_2: meta.contact_2 || null,
              contact_3: meta.contact_3 || null,
              contact_email_2: meta.contact_email_2 || null,
              area: meta.area || null,
              latest_donation_date: meta.latest_donation_date || null,
              donation_count: 0,
              picture_url,
              status: 'pending',
            })

            if (donorError) throw donorError

            // Clear the flag from metadata so this doesn't run again
            await supabase.auth.updateUser({ data: { pending_registration: false } })
          }

          setStatus('done')
          // Redirect to donor profile after 2s
          const { data: donorRow } = await supabase
            .from('donors').select('display_id').eq('user_id', user.id).single()
          setTimeout(() => {
            router.push(donorRow ? `/donor/${donorRow.display_id}` : '/')
          }, 2000)
        } catch (err: any) {
          setErrorMsg(err.message || 'Failed to complete registration.')
          setStatus('error')
        }
      } else {
        // Already registered — just redirect to home
        router.push('/')
      }
    }

    handleCallback()

    // Also listen for auth state changes (Supabase fires SIGNED_IN after email confirm)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') handleCallback()
    })
    return () => subscription.unsubscribe()
  }, [])

  if (status === 'processing') return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center">
        <Loader2 size={36} className="animate-spin mx-auto mb-4" style={{ color: 'var(--red)' }} />
        <h1 className="font-display text-2xl mb-2">COMPLETING REGISTRATION…</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Setting up your donor profile</p>
      </div>
    </div>
  )

  if (status === 'done') return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center">
        <div className="w-16 h-16 rounded-[20px] flex items-center justify-center mx-auto mb-5"
          style={{ background: 'rgba(34,197,94,0.1)', border: '2px solid rgba(34,197,94,0.2)' }}>
          <CheckCircle size={30} className="text-green-400" />
        </div>
        <h1 className="font-display text-3xl mb-2">EMAIL VERIFIED!</h1>
        <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
          Your donor profile has been created.
        </p>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Redirecting to your profile…
        </p>
      </div>
    </div>
  )

  if (status === 'error') return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <h1 className="font-display text-2xl mb-3 text-red">REGISTRATION ERROR</h1>
        <p className="text-sm mb-5" style={{ color: 'var(--text-muted)' }}>{errorMsg}</p>
        <Link href="/auth/register" className="clay-btn px-5 py-2.5 text-sm inline-flex items-center gap-2">
          <Droplets size={14} /> Try again
        </Link>
      </div>
    </div>
  )

  // Default: waiting screen
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-clay bg-red/10 border-2 border-red/20 flex items-center justify-center mx-auto mb-5 animate-pulse-glow">
          <Mail size={28} className="text-red" />
        </div>
        <h1 className="font-display text-3xl mb-2">CHECK YOUR EMAIL</h1>
        <p className="text-text-secondary mb-2">
          We've sent a verification link to your email address.
        </p>
        <p className="text-text-muted text-sm mb-6">
          Click the link in the email to verify your account and complete your registration.
        </p>

        <div className="clay-card-static p-4 mb-6 text-left space-y-2">
          {[
            'Check your inbox (and spam folder)',
            'Click the verification link in the email',
            'Your donor profile will be created automatically',
            'Wait for admin approval before going live',
          ].map((step, i) => (
            <div key={i} className="flex items-center gap-2.5 text-sm text-text-muted">
              <div className="w-5 h-5 rounded-full bg-red/10 border border-red/20 flex items-center justify-center flex-shrink-0">
                <span className="text-red text-xs font-mono">{i + 1}</span>
              </div>
              {step}
            </div>
          ))}
        </div>

        <Link href="/" className="clay-btn-outline px-5 py-2.5 text-sm inline-flex items-center gap-1.5">
          <Droplets size={14} /> Back to Home
        </Link>
      </div>
    </div>
  )
}
