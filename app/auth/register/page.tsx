'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { BLOOD_GROUPS, BLOOD_GROUP_COLORS, cn, generateDonorId } from '@/lib/utils'
import { Droplets, Eye, EyeOff } from 'lucide-react'
import CropUpload from '@/components/shared/CropUpload'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const router = useRouter()
  const supabase = createClient()
  const { lang } = useApp()
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null)
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    blood_type: '',
    contact_1: '',
    contact_2: '',
    contact_3: '',
    contact_email_2: '',
    area: '',
    latest_donation_date: '',
  })



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.blood_type) { toast.error('Please select a blood group'); return }
    setLoading(true)

    try {
      // 1. Sign up — Supabase sends a confirmation email.
      //    We pass all donor fields in user metadata so the
      //    verify-email callback page can create the donor row
      //    only AFTER the email link is clicked.
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/verify-email`,
          data: {
            name: form.name,
            blood_type: form.blood_type,
            contact_1: form.contact_1,
            contact_2: form.contact_2 || null,
            contact_3: form.contact_3 || null,
            contact_email_2: form.contact_email_2 || null,
            area: form.area || null,
            latest_donation_date: form.latest_donation_date || null,
            pending_registration: true,
          }
        }
      })

      if (authError) throw authError
      if (!authData.user) throw new Error('Registration failed')

      // 2. Upload avatar to a temp path immediately — so admin can see the photo
      //    even before the donor row exists. The verify-email page will link it.
      if (avatarBlob) {
        const path = `${authData.user.id}/avatar.webp`
        await supabase.storage.from('donor-pictures').upload(path, avatarBlob, { upsert: true, contentType: 'image/webp' })
      }

      toast.success('Check your email — click the confirmation link to complete registration!', { duration: 8000 })
      router.push('/auth/verify-email')
    } catch (err: any) {
      toast.error(err.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4">
      {/* Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-red/5 blur-3xl" />
      </div>

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-clay bg-red flex items-center justify-center shadow-glow">
              <Droplets size={24} className="text-white" />
            </div>
            <span className="font-display text-2xl tracking-widest">BADHON <span className="text-red">UFTB</span></span>
          </Link>
          <h1 className="font-display text-3xl mt-4">{tr(t.auth.registerTitle, lang)}</h1>
          <p className="text-text-muted text-sm mt-1">{tr(t.auth.registerSub, lang)}</p>
        </div>

        <form onSubmit={handleSubmit} className="clay-card-static p-6 space-y-5">
          {/* Avatar Upload */}
          <CropUpload onCropped={(blob) => setAvatarBlob(blob)} />

          {/* Name */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.fullName, lang)} *</label>
            <input
              type="text" required
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Your full name"
              className="clay-input w-full px-4 py-3 text-sm"
            />
          </div>

          {/* Email */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.email, lang)} *</label>
            <input
              type="email" required
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="your@email.com"
              className="clay-input w-full px-4 py-3 text-sm"
            />
          </div>

          {/* Password */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.password, lang)} *</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'} required minLength={8}
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Min. 8 characters"
                className="clay-input w-full px-4 py-3 pr-10 text-sm"
              />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary">
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Blood Type */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-2">{tr(t.auth.bloodGroup, lang)} *</label>
            <div className="flex flex-wrap gap-2">
              {BLOOD_GROUPS.map(bg => (
                <button type="button" key={bg}
                  onClick={() => setForm(f => ({ ...f, blood_type: bg }))}
                  className={cn('blood-badge text-sm font-display transition-all duration-150',
                    form.blood_type === bg ? `${BLOOD_GROUP_COLORS[bg]} scale-105 shadow-clay-sm` : 'bg-card border-border text-text-muted hover:border-red/30'
                  )}>
                  {bg}
                </button>
              ))}
            </div>
          </div>

          {/* Contact Numbers */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.primaryContact, lang)} *</label>
            <input type="tel" required value={form.contact_1}
              onChange={e => setForm(f => ({ ...f, contact_1: e.target.value }))}
              placeholder="+880 1XXX XXXXXX"
              className="clay-input w-full px-4 py-3 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.contact2, lang)}</label>
              <input type="tel" value={form.contact_2}
                onChange={e => setForm(f => ({ ...f, contact_2: e.target.value }))}
                placeholder={tr(t.auth.optional, lang)}
                className="clay-input w-full px-4 py-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.contact3, lang)}</label>
              <input type="tel" value={form.contact_3}
                onChange={e => setForm(f => ({ ...f, contact_3: e.target.value }))}
                placeholder={tr(t.auth.optional, lang)}
                className="clay-input w-full px-4 py-3 text-sm" />
            </div>
          </div>

          {/* Personal / alternate email */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
              {tr(t.auth.personalEmail, lang)} <span className="normal-case font-sans text-text-muted opacity-60">({tr(t.auth.optional, lang).toLowerCase()})</span>
            </label>
            <input type="email" value={form.contact_email_2}
              onChange={e => setForm(f => ({ ...f, contact_email_2: e.target.value }))}
              placeholder="personal@example.com"
              className="clay-input w-full px-4 py-3 text-sm" />
          </div>

          {/* Local area */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
              {tr(t.auth.localArea, lang)} <span className="normal-case font-sans text-text-muted opacity-60">({tr(t.auth.optional, lang).toLowerCase()})</span>
            </label>
            <input type="text" value={form.area}
              onChange={e => setForm(f => ({ ...f, area: e.target.value }))}
              placeholder={tr(t.auth.localAreaPlaceholder, lang)}
              className="clay-input w-full px-4 py-3 text-sm" />
          </div>

          {/* Last Donation */}
          <div>
            <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">{tr(t.auth.lastDonation, lang)}</label>
            <input type="date" value={form.latest_donation_date}
              max={new Date().toISOString().split('T')[0]}
              onChange={e => setForm(f => ({ ...f, latest_donation_date: e.target.value }))}
              className="clay-input w-full px-4 py-3 text-sm" />
          </div>

          {/* Submit */}
          <button type="submit" disabled={loading}
            className="clay-btn w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Droplets size={16} />}
            {loading ? tr(t.auth.registering, lang) : tr(t.auth.registerBtn, lang)}
          </button>

          <p className="text-center text-text-muted text-xs">
            {tr(t.auth.alreadyHave, lang)}{' '}
            <a href="/auth/login" className="text-red-light hover:underline">{tr(t.auth.loginHere, lang)}</a>
          </p>
        </form>
      </div>
    </div>
  )
}
