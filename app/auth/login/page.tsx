'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Droplets, Eye, EyeOff } from 'lucide-react'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const { lang } = useApp()
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [form, setForm] = useState({ email: '', password: '' })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
      })
      if (error) throw error

      // Fetch donor record for redirect
      const { data: donor } = await supabase
        .from('donors')
        .select('status, display_id')
        .eq('user_id', data.user.id)
        .single()

      if (donor?.status === 'pending') {
        toast('Your account is pending admin approval.', { icon: '⏳' })
        router.push('/')
        router.refresh()
        return
      }

      if (donor?.status === 'suspended') {
        await supabase.auth.signOut()
        toast.error('Your account has been suspended. Contact admin.')
        return
      }

      toast.success('Welcome back!')
      // Redirect to donor profile if active, else home
      router.push(donor?.display_id ? `/donor/${donor.display_id}` : '/')
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || 'Login failed. Please check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4">
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-red/5 blur-3xl" />
      </div>

      <div className="w-full max-w-sm relative z-10">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-clay bg-red flex items-center justify-center shadow-glow">
              <Droplets size={24} className="text-white" />
            </div>
            <span className="font-display text-2xl tracking-widest">
              BADHON <span className="text-red">UFTB</span>
            </span>
          </Link>
          <h1 className="font-display text-3xl mt-4">{tr(t.auth.loginTitle, lang)}</h1>
          <p className="text-text-muted text-sm mt-1">{tr(t.auth.loginSub, lang)}</p>
        </div>

        <form onSubmit={handleSubmit} className="clay-card-static p-6 space-y-4">
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
              {tr(t.auth.email, lang)}
            </label>
            <input type="email" required value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="your@email.com"
              className="clay-input w-full px-4 py-3 text-sm" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider">
                {tr(t.auth.password, lang)}
              </label>
              <Link href="/auth/forgot-password" className="text-xs text-red-light hover:underline">
                {tr(t.auth.forgotPassword, lang)}
              </Link>
            </div>
            <div className="relative">
              <input type={showPass ? 'text' : 'password'} required value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Your password"
                className="clay-input w-full px-4 py-3 pr-10 text-sm" />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading}
            className="clay-btn w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60">
            {loading
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Droplets size={16} />}
            {loading ? tr(t.auth.signingIn, lang) : tr(t.auth.signIn, lang)}
          </button>

          <p className="text-center text-text-muted text-xs">
            {tr(t.auth.newDonor, lang)}{' '}
            <Link href="/auth/register" className="text-red-light hover:underline">
              {tr(t.auth.registerHere, lang)}
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
