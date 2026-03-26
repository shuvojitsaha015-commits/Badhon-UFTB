'use client'

import { useState } from 'react'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { BLOOD_GROUPS, BLOOD_GROUP_COLORS, cn } from '@/lib/utils'
import { AlertCircle, CheckCircle, Droplets, Zap } from 'lucide-react'
import toast from 'react-hot-toast'

const Label = ({ children }: { children: React.ReactNode }) => (
  <label className="block text-xs font-mono uppercase tracking-wider mb-1.5"
    style={{ color: 'var(--text-muted)' }}>
    {children}
  </label>
)

const Field = ({ children }: { children: React.ReactNode }) => (
  <div>{children}</div>
)

export default function RequestPage() {
  const supabase = createClient()
  const { lang } = useApp()
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [form, setForm] = useState({
    requester_name: '',
    requester_contact: '',
    patient_name: '',
    patient_contact: '',
    complication: '',
    blood_group: '',
    hospital_name: '',
    urgency: 'normal',
    message: '',
  })

  const f = (key: string, val: string) => setForm(p => ({ ...p, [key]: val }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.blood_group) { toast.error(lang === 'en' ? 'Please select a blood group' : 'রক্তের গ্রুপ নির্বাচন করুন'); return }
    setLoading(true)
    const { error } = await supabase.from('blood_requests').insert({
      requester_name: form.requester_name,
      contact_number: form.requester_contact,
      patient_name: form.patient_name || null,
      patient_contact: form.patient_contact || null,
      complication: form.complication || null,
      blood_group: form.blood_group,
      hospital_name: form.hospital_name || null,
      urgency: form.urgency,
      message: form.message || null,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    setLoading(false)
    if (error) { toast.error('Failed to submit. Please try again.'); return }
    setSubmitted(true)
  }

  // ── Success screen ──────────────────────────────────────────
  if (submitted) return (
    <>
      <Navbar />
      <main className="pt-24 pb-16 min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-[20px] flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(34,197,94,0.1)', border: '2px solid rgba(34,197,94,0.2)' }}>
            <CheckCircle size={30} className="text-green-400" />
          </div>
          <h2 className="font-display text-3xl mb-3" style={{ color: 'var(--text-primary)' }}>
            {tr(t.request.submitted, lang)}
          </h2>
          <p className="text-sm leading-relaxed mb-2" style={{ color: 'var(--text-secondary)' }}>
            {tr(t.request.submittedMsg, lang)}
          </p>
          <p className="text-xs mb-7" style={{ color: 'var(--text-muted)' }}>
            {tr(t.request.autoExpire, lang)}
          </p>
          <Link href="/" className="clay-btn px-6 py-3 text-sm inline-flex items-center gap-2">
            <Droplets size={15} /> {tr(t.request.backHome, lang)}
          </Link>
        </div>
      </main>
      <Footer />
    </>
  )

  // ── Form ────────────────────────────────────────────────────
  return (
    <>
      <Navbar />
      <main className="pt-24 pb-16">
        <div className="max-w-lg mx-auto px-4">

          {/* Page header */}
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 mb-3">
              <AlertCircle size={14} style={{ color: 'var(--red)' }} />
              <span className="text-xs font-mono uppercase tracking-widest" style={{ color: 'var(--red)' }}>
                {tr(t.request.emergency, lang)}
              </span>
            </div>
            <h1 className="font-display mb-2"
              style={{ fontSize: 'clamp(2.5rem, 6vw, 3.5rem)', letterSpacing: '0.05em', color: 'var(--text-primary)', lineHeight: 1 }}>
              {tr(t.request.title, lang)}
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {tr(t.request.subtitle, lang)}
            </p>
          </div>

          <div className="space-y-6">

            {/* ── Section 1: Requester ─────────────────────── */}
            <div className="clay-card-static p-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest font-semibold"
                style={{ color: 'var(--red)' }}>
                {tr(t.request.sectionRequester, lang)}
              </p>

              <Field>
                <Label>{tr(t.request.yourName, lang)} *</Label>
                <input type="text" required value={form.requester_name}
                  onChange={e => f('requester_name', e.target.value)}
                  placeholder={tr(t.request.yourNamePh, lang)}
                  className="clay-input w-full px-4 py-3 text-sm" />
              </Field>

              <Field>
                <Label>{tr(t.request.yourContact, lang)} *</Label>
                <input type="tel" required value={form.requester_contact}
                  onChange={e => f('requester_contact', e.target.value)}
                  placeholder="+880 1XXX XXXXXX (WhatsApp)"
                  className="clay-input w-full px-4 py-3 text-sm" />
              </Field>
            </div>

            {/* ── Section 2: Patient ───────────────────────── */}
            <div className="clay-card-static p-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest font-semibold"
                style={{ color: 'var(--red)' }}>
                {tr(t.request.sectionPatient, lang)}
              </p>

              <Field>
                <Label>{tr(t.request.patientName, lang)}</Label>
                <input type="text" value={form.patient_name}
                  onChange={e => f('patient_name', e.target.value)}
                  placeholder={tr(t.request.patientNamePh, lang)}
                  className="clay-input w-full px-4 py-3 text-sm" />
              </Field>

              <Field>
                <Label>{tr(t.request.patientContact, lang)}</Label>
                <input type="tel" value={form.patient_contact}
                  onChange={e => f('patient_contact', e.target.value)}
                  placeholder="+880 1XXX XXXXXX"
                  className="clay-input w-full px-4 py-3 text-sm" />
              </Field>

              <Field>
                <Label>{tr(t.request.disease, lang)}</Label>
                <input type="text" value={form.complication}
                  onChange={e => f('complication', e.target.value)}
                  placeholder={tr(t.request.diseasePh, lang)}
                  className="clay-input w-full px-4 py-3 text-sm" />
              </Field>
            </div>

            {/* ── Section 3: Blood & Medical ───────────────── */}
            <div className="clay-card-static p-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest font-semibold"
                style={{ color: 'var(--red)' }}>
                {tr(t.request.sectionBlood, lang)}
              </p>

              {/* Blood group */}
              <Field>
                <Label>{tr(t.request.bloodGroup, lang)} *</Label>
                <div className="flex flex-wrap gap-2">
                  {BLOOD_GROUPS.map(bg => (
                    <button type="button" key={bg}
                      onClick={() => f('blood_group', bg)}
                      className={cn(
                        'blood-badge text-sm font-display transition-all duration-150',
                        form.blood_group === bg ? `${BLOOD_GROUP_COLORS[bg]} scale-105` : ''
                      )}
                      style={form.blood_group !== bg
                        ? { background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text-muted)' }
                        : {}}>
                      {bg}
                    </button>
                  ))}
                </div>
              </Field>

              {/* Hospital */}
              <Field>
                <Label>{tr(t.request.hospitalName, lang)}</Label>
                <input type="text" value={form.hospital_name}
                  onChange={e => f('hospital_name', e.target.value)}
                  placeholder={tr(t.request.hospitalPh, lang)}
                  className="clay-input w-full px-4 py-3 text-sm" />
              </Field>

              {/* Urgency */}
              <Field>
                <Label>{tr(t.request.urgency, lang)}</Label>
                <div className="grid grid-cols-2 gap-3">
                  {/* General */}
                  <button type="button" onClick={() => f('urgency', 'normal')}
                    className="p-3.5 rounded-[16px] border text-left transition-all"
                    style={{
                      background: form.urgency === 'normal' ? 'rgba(34,197,94,0.08)' : 'var(--card)',
                      borderColor: form.urgency === 'normal' ? 'rgba(34,197,94,0.4)' : 'var(--border)',
                    }}>
                    <div className="flex items-center gap-2 mb-0.5">
                      <div className={`w-3 h-3 rounded-full border-2 flex items-center justify-center transition-all`}
                        style={{
                          borderColor: form.urgency === 'normal' ? '#4ade80' : 'var(--border)',
                          background: form.urgency === 'normal' ? '#4ade80' : 'transparent',
                        }}>
                        {form.urgency === 'normal' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <span className="text-sm font-medium" style={{ color: form.urgency === 'normal' ? '#4ade80' : 'var(--text-secondary)' }}>
                        {tr(t.request.normal, lang)}
                      </span>
                    </div>
                    <p className="text-xs pl-5" style={{ color: 'var(--text-muted)' }}>
                      {tr(t.request.normalDesc, lang)}
                    </p>
                  </button>

                  {/* Critical */}
                  <button type="button" onClick={() => f('urgency', 'critical')}
                    className="p-3.5 rounded-[16px] border text-left transition-all"
                    style={{
                      background: form.urgency === 'critical' ? 'rgba(230,57,70,0.08)' : 'var(--card)',
                      borderColor: form.urgency === 'critical' ? 'rgba(230,57,70,0.4)' : 'var(--border)',
                    }}>
                    <div className="flex items-center gap-2 mb-0.5">
                      <div className="w-3 h-3 rounded-full border-2 flex items-center justify-center transition-all"
                        style={{
                          borderColor: form.urgency === 'critical' ? 'var(--red)' : 'var(--border)',
                          background: form.urgency === 'critical' ? 'var(--red)' : 'transparent',
                        }}>
                        {form.urgency === 'critical' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <span className="text-sm font-medium" style={{ color: form.urgency === 'critical' ? 'var(--red)' : 'var(--text-secondary)' }}>
                        {tr(t.request.critical, lang)}
                      </span>
                    </div>
                    <p className="text-xs pl-5" style={{ color: 'var(--text-muted)' }}>
                      {tr(t.request.criticalDesc, lang)}
                    </p>
                  </button>
                </div>
              </Field>

              {/* Additional info */}
              <Field>
                <Label>{tr(t.request.details, lang)}</Label>
                <textarea value={form.message}
                  onChange={e => f('message', e.target.value)}
                  placeholder={tr(t.request.detailsPh, lang)}
                  rows={3} className="clay-input w-full px-4 py-3 text-sm resize-none" />
              </Field>
            </div>

            {/* ── Critical warning ─────────────────────────── */}
            {form.urgency === 'critical' && (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-[14px] border animate-slide-up"
                style={{ background: 'rgba(230,57,70,0.06)', borderColor: 'rgba(230,57,70,0.2)' }}>
                <Zap size={14} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--red)' }} />
                <p className="text-xs leading-relaxed" style={{ color: 'var(--red)' }}>
                  {tr(t.request.criticalNote, lang)}
                </p>
              </div>
            )}

            {/* ── Expiry + Submit ──────────────────────────── */}
            <div className="space-y-3">
              <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                ⏱ {tr(t.request.autoExpire, lang)}
              </p>
              <button type="button" onClick={handleSubmit} disabled={loading}
                className="clay-btn w-full py-4 text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                {loading
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <AlertCircle size={16} />}
                {loading ? '…' : tr(t.request.submit, lang)}
              </button>
            </div>

          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
