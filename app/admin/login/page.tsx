'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Shield, Eye, EyeOff, Droplets } from 'lucide-react'
import toast from 'react-hot-toast'

export default function AdminLoginPage() {
  const router = useRouter()
  const supabase = createClient()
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

      // Check admin role via RPC (bypasses RLS search_path issues)
      const { data: isAdmin } = await supabase.rpc('is_admin')

      if (!isAdmin) {
        await supabase.auth.signOut()
        toast.error('Access denied. This login is for admins only.')
        return
      }

      toast.success('Welcome, Admin.')
      router.push('/admin/dashboard')
      router.refresh()
    } catch (err: any) {
      toast.error(err.message || 'Login failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--background)' }}>
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(230,57,70,0.3), transparent)' }} />
      </div>

      <div className="w-full max-w-sm relative z-10">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-clay mx-auto mb-4 flex items-center justify-center"
            style={{ background: 'rgba(230,57,70,0.1)', border: '1px solid rgba(230,57,70,0.2)' }}>
            <Shield size={24} style={{ color: 'var(--red)' }} />
          </div>
          <div className="flex items-center justify-center gap-2 mb-1">
            <Droplets size={16} style={{ color: 'var(--red)' }} />
            <span className="font-display text-sm tracking-widest" style={{ color: 'var(--text-muted)' }}>
              BADHON UFTB
            </span>
          </div>
          <h1 className="font-display text-2xl tracking-wide" style={{ color: 'var(--text-primary)' }}>
            ADMIN ACCESS
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            Restricted area — authorised personnel only
          </p>
        </div>

        <div className="clay-card-static p-6 space-y-4">
          <div>
            <label className="text-xs font-mono uppercase tracking-wider block mb-1.5"
              style={{ color: 'var(--text-muted)' }}>Email</label>
            <input
              type="email" required value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="admin@email.com"
              className="clay-input w-full px-4 py-3 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-mono uppercase tracking-wider block mb-1.5"
              style={{ color: 'var(--text-muted)' }}>Password</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'} required value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Your password"
                className="clay-input w-full px-4 py-3 pr-10 text-sm"
              />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}>
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={loading || !form.email || !form.password}
            className="clay-btn w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Shield size={15} />}
            {loading ? 'Verifying...' : 'Sign In as Admin'}
          </button>
        </div>

        <p className="text-center text-xs mt-4" style={{ color: 'var(--text-muted)' }}>
          Not an admin?{' '}
          <a href="/" className="hover:underline" style={{ color: 'var(--red-light)' }}>
            Go to main site
          </a>
        </p>
      </div>
    </div>
  )
}
