'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Droplets, Eye, EyeOff, CheckCircle, Lock } from 'lucide-react'
import toast from 'react-hot-toast'

export default function UpdatePasswordPage() {
  const supabase = createClient()
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [ready, setReady] = useState(false)

  // Supabase sends tokens in the URL hash after redirect
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setReady(true)
      }
    })
    // Also check if already in a session (token already processed)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      toast.error('Passwords do not match')
      return
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setDone(true)
      setTimeout(() => router.push('/auth/login'), 3000)
    } catch (err: any) {
      toast.error(err.message || 'Failed to update password')
    } finally {
      setLoading(false)
    }
  }

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : password.length < 12 ? 2 : 3
  const strengthColors = ['', 'bg-red', 'bg-yellow-400', 'bg-green-400']
  const strengthLabels = ['', 'Weak', 'Good', 'Strong']

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-red/5 blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-clay bg-red flex items-center justify-center shadow-glow">
              <Droplets size={24} className="text-white" />
            </div>
            <span className="font-display text-2xl tracking-widest">BADHON <span className="text-red">UFTB</span></span>
          </Link>
          <h1 className="font-display text-3xl mt-4">NEW PASSWORD</h1>
          <p className="text-text-muted text-sm mt-1">Choose a strong password for your account</p>
        </div>

        {done ? (
          <div className="clay-card-static p-8 text-center">
            <div className="w-14 h-14 rounded-clay mx-auto mb-4 flex items-center justify-center"
              style={{ background: 'rgba(34,197,94,0.1)', border: '2px solid rgba(34,197,94,0.2)' }}>
              <CheckCircle size={24} className="text-green-400" />
            </div>
            <h2 className="font-display text-2xl mb-2" style={{ color: 'var(--text-primary)' }}>
              PASSWORD UPDATED
            </h2>
            <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
              Your password has been changed successfully. Redirecting you to login...
            </p>
            <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
              <div className="h-full bg-green-400 animate-[progress_3s_linear_forwards]" style={{ width: '100%' }} />
            </div>
          </div>
        ) : !ready ? (
          <div className="clay-card-static p-8 text-center">
            <Lock size={32} className="mx-auto mb-4 opacity-30" style={{ color: 'var(--text-muted)' }} />
            <p className="text-text-muted text-sm">
              This link may have expired. Please{' '}
              <Link href="/auth/reset-password" className="text-red-light hover:underline">
                request a new reset link
              </Link>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="clay-card-static p-6 space-y-5">
            {/* New Password */}
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                New Password *
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="clay-input w-full px-4 py-3 pr-10 text-sm"
                />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary">
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {/* Strength meter */}
              {password && (
                <div className="mt-2">
                  <div className="flex gap-1 mb-1">
                    {[1, 2, 3].map(i => (
                      <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= strength ? strengthColors[strength] : 'bg-border'}`} />
                    ))}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Strength: <span className={strength === 3 ? 'text-green-400' : strength === 2 ? 'text-yellow-400' : 'text-red'}>{strengthLabels[strength]}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                Confirm Password *
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  placeholder="Re-enter your password"
                  className="clay-input w-full px-4 py-3 pr-10 text-sm"
                />
                <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary">
                  {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {confirm && password !== confirm && (
                <p className="text-xs mt-1 text-red">Passwords don't match</p>
              )}
              {confirm && password === confirm && confirm.length >= 8 && (
                <p className="text-xs mt-1 text-green-400">✓ Passwords match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || password !== confirm || password.length < 8}
              className="clay-btn w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading
                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Lock size={16} />
              }
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
