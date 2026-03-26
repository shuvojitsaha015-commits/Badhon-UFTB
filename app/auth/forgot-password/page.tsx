'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Droplets, ArrowLeft, Mail, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ForgotPasswordPage() {
  const supabase = createClient()
  const [email, setEmail]     = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent]       = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      })
      if (error) throw error
      setSent(true)
    } catch (err: any) {
      toast.error(err.message || 'Failed to send reset email. Check the address and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-red/5 blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-clay bg-red flex items-center justify-center shadow-glow">
              <Droplets size={24} className="text-white" />
            </div>
            <span className="font-display text-2xl tracking-widest">BADHON <span className="text-red">UFTB</span></span>
          </Link>
          <h1 className="font-display text-3xl mt-4">FORGOT PASSWORD</h1>
          <p className="text-text-muted text-sm mt-1">
            We'll send a reset link to your registered email
          </p>
        </div>

        {sent ? (
          /* ── Success state ── */
          <div className="clay-card-static p-8 text-center">
            <div className="w-14 h-14 rounded-clay mx-auto mb-4 flex items-center justify-center"
              style={{ background: 'rgba(34,197,94,0.1)', border: '2px solid rgba(34,197,94,0.2)' }}>
              <CheckCircle size={24} className="text-green-400" />
            </div>
            <h2 className="font-display text-2xl mb-2" style={{ color: 'var(--text-primary)' }}>
              CHECK YOUR EMAIL
            </h2>
            <p className="text-sm mb-2" style={{ color: 'var(--text-secondary)' }}>
              A password reset link was sent to{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{email}</strong>.
            </p>
            <p className="text-xs mb-6" style={{ color: 'var(--text-muted)' }}>
              Click the link in the email to set a new password. It expires in 1 hour.
              Check your spam folder if you don't see it.
            </p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => { setSent(false); setEmail('') }}
                className="clay-btn-outline py-2.5 text-sm">
                Try a different email
              </button>
              <Link href="/auth/login" className="text-red-light text-sm hover:underline mt-1">
                ← Back to login
              </Link>
            </div>
          </div>
        ) : (
          /* ── Form ── */
          <form onSubmit={handleSubmit} className="clay-card-static p-6 space-y-5">
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                Email Address *
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="clay-input w-full pl-10 pr-4 py-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="clay-btn w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Mail size={16} />
              }
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>

            <div className="text-center">
              <Link href="/auth/login"
                className="inline-flex items-center gap-1.5 text-sm transition-colors hover:opacity-70"
                style={{ color: 'var(--text-muted)' }}>
                <ArrowLeft size={14} /> Back to login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
