'use client'

import { useEffect, useState, useCallback } from 'react'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/lib/context'
import { cn, BLOOD_GROUP_COLORS, formatDate } from '@/lib/utils'
import {
  AlertCircle, CheckCircle, Clock, Droplets, Heart,
  Filter, ChevronDown, HandHeart, Copy, CheckCheck,
  Building2, Stethoscope, MessageSquare,
} from 'lucide-react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useSupabaseSWR } from '@/hooks/useSupabaseSWR'

interface PublicRequest {
  id: string
  requester_name: string
  blood_group: string
  contact_number: string
  message?: string
  status: string
  urgency: string
  created_at: string
  expires_at?: string
  blood_managed?: boolean
  hospital_name?: string
  complication?: string
  patient_name?: string
}

export default function RequestsPage() {
  const { lang } = useApp()
  const supabase = createClient()
  const [filter, setFilter]       = useState<'all' | 'critical' | 'normal'>('all')
  const [showResolved, setShowResolved] = useState(false)
  const [isAdmin, setIsAdmin]     = useState(false)
  const [donorInfo, setDonorInfo] = useState<{
    id: string; name: string; blood_type: string; contact_1: string; display_id: string
  } | null>(null)

  // Fetch requests via SWR
  const { data: requests, isLoading: loading, mutate } = useSupabaseSWR<PublicRequest[]>('blood_requests', {
    select: 'id,requester_name,blood_group,contact_number,message,status,urgency,created_at,expires_at,blood_managed,hospital_name,complication,patient_name',
    filters: [{ column: 'status', op: 'in' as any, value: ['pending', 'consulted', 'blood_managed_pending', 'resolved'] as any }],
    order: { column: 'urgency', ascending: false },
    order2: { column: 'created_at', ascending: false },
  })

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: profile } = await supabase
          .from('profiles').select('role').eq('user_id', user.id).single()
        setIsAdmin(profile?.role === 'admin')
        const { data: donor } = await supabase
          .from('donors')
          .select('id, name, blood_type, contact_1, display_id')
          .eq('user_id', user.id).single()
        if (donor) setDonorInfo(donor as any)
      }
    }
    init()
  }, [])

  const markBloodManaged = async (id: string) => {
    if (!donorInfo?.id) {
      toast.error(lang === 'en' ? 'Could not identify your donor profile.' : 'দাতার তথ্য পাওয়া যায়নি।')
      return
    }
    const { error } = await supabase
      .from('blood_requests')
      .update({
        status:              'blood_managed_pending',
        blood_managed:       true,
        managed_by_donor_id: donorInfo.id,  // donors.id UUID — who managed blood
      })
      .eq('id', id)
    if (error) { toast.error('Failed to update: ' + error.message); return }
    toast.success(
      lang === 'en'
        ? '✅ Submitted for admin review. You\'ll receive +1 management point once confirmed.'
        : '✅ অ্যাডমিনের পর্যালোচনার জন্য জমা হয়েছে। নিশ্চিত হলে +১ ম্যানেজমেন্ট পয়েন্ট পাবেন।',
      { duration: 5000 }
    )
    mutate()
  }

  const markConsulted = async (id: string) => {
    const { error } = await supabase
      .from('blood_requests')
      .update({ status: 'consulted' })
      .eq('id', id)
    if (error) { toast.error('Failed: ' + error.message); return }
    toast.success(lang === 'en' ? 'Marked as consulted' : 'পরামর্শ চিহ্নিত করা হয়েছে')
    mutate()
  }

  const active   = requests.filter(r => r.status !== 'resolved')
  const resolved = requests.filter(r => r.status === 'resolved')
  // Only show latest 3 resolved
  const resolvedSlice = resolved.slice(0, 3)
  const filtered = active.filter(r => filter === 'all' || r.urgency === filter)
  const criticalCount = active.filter(r => r.urgency === 'critical').length

  return (
    <>
      <Navbar />
      <main className="pt-24 pb-16 min-h-screen">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Header */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-[16px] mb-5"
              style={{ background: 'rgba(230,57,70,0.1)', border: '2px solid rgba(230,57,70,0.2)' }}>
              <Heart size={22} style={{ color: 'var(--red)' }} />
            </div>
            <h1 className="font-display text-5xl md:text-6xl tracking-wide mb-3"
              style={{ color: 'var(--text-primary)' }}>
              {lang === 'en' ? 'BLOOD' : 'রক্তের'}{' '}
              <span style={{ color: 'var(--red)' }}>
                {lang === 'en' ? 'REQUESTS' : 'অনুরোধ'}
              </span>
            </h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {lang === 'en'
                ? 'Active blood requests. See hospital and condition details, then contact the requester directly.'
                : 'সক্রিয় রক্তের অনুরোধ। হাসপাতাল ও রোগের বিবরণ দেখুন, তারপর সরাসরি যোগাযোগ করুন।'}
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            {[
              { id: 'active',   label: lang === 'en' ? 'Active'   : 'সক্রিয়',  value: active.length,   color: 'text-yellow-400', wc: ['rgba(202,138,4,0.55)','rgba(234,179,8,0.35)','rgba(250,204,21,0.2)'] },
              { id: 'critical', label: lang === 'en' ? 'Critical' : 'জরুরি',   value: criticalCount,   color: 'text-red',        wc: ['rgba(220,38,38,0.55)','rgba(239,68,68,0.35)','rgba(248,113,113,0.2)'] },
              { id: 'managed',  label: lang === 'en' ? 'Managed'  : 'সমাধান',  value: resolved.length, color: 'text-green-400',  wc: ['rgba(22,163,74,0.55)','rgba(34,197,94,0.35)','rgba(74,222,128,0.2)'] },
            ].map((s) => (
              <div key={s.id} className="text-center border req-wave-container rounded-2xl" style={{ borderColor: 'var(--border)' }}>
                {/* Wave 1 — front, irregular long+short crests */}
                <svg className="req-wave req-wave-1" viewBox="0 0 1200 120" preserveAspectRatio="none">
                  <path d="M0,45 C60,10 140,75 250,35 C340,5 420,85 550,50 C650,20 720,70 850,40 C950,10 1060,80 1200,45 V120 H0 Z" fill={s.wc[0]}/>
                </svg>
                {/* Wave 2 — mid, asymmetric choppy shape */}
                <svg className="req-wave req-wave-2" viewBox="0 0 1200 120" preserveAspectRatio="none">
                  <path d="M0,55 C100,85 180,20 320,50 C430,75 520,10 650,45 C760,80 870,15 980,55 C1070,80 1130,25 1200,55 V120 H0 Z" fill={s.wc[1]}/>
                </svg>
                {/* Wave 3 — back, wide gentle undulation with micro-bumps */}
                <svg className="req-wave req-wave-3" viewBox="0 0 1200 120" preserveAspectRatio="none">
                  <path d="M0,35 C80,5 200,60 300,25 C380,0 500,70 620,40 C730,15 830,65 940,30 C1040,5 1120,55 1200,35 V120 H0 Z" fill={s.wc[2]}/>
                </svg>
                <div className="p-3 relative z-10 flex flex-col items-center justify-center h-full">
                  <p className={`font-display text-3xl mb-1 ${s.color}`} style={{ fontFamily: "'Bebas Neue', var(--font-display), serif" }}>{s.value}</p>
                  <p className="text-xs font-medium tracking-wide uppercase" style={{ color: 'var(--text-primary)', opacity: 0.85 }}>{s.label}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 mb-5 flex-wrap">
            <Filter size={14} style={{ color: 'var(--text-muted)' }} />
            {(['all', 'critical', 'normal'] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={cn('px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
                  filter === f
                    ? 'bg-red/20 border-red/30' : 'border-border hover:border-red/20'
                )}
                style={{ color: filter === f ? 'var(--red)' : 'var(--text-muted)' }}>
                {f === 'all'      ? (lang === 'en' ? 'All'         : 'সব')
                 : f === 'critical' ? (lang === 'en' ? 'Critical' : 'জরুরি')
                 :                   (lang === 'en' ? 'Normal'      : 'সাধারণ')}
              </button>
            ))}
          </div>

          {/* Active list */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin"
                style={{ borderColor: 'var(--red)' }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="clay-card-static p-12 text-center">
              <Droplets size={40} className="mx-auto mb-4 opacity-20" style={{ color: 'var(--red)' }} />
              <p style={{ color: 'var(--text-muted)' }}>
                {lang === 'en' ? 'No active requests right now.' : 'এখন কোনো সক্রিয় অনুরোধ নেই।'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 mb-8">
              {filtered.map(req => (
                <RequestCard
                  key={req.id}
                  req={req}
                  lang={lang}
                  isAdmin={isAdmin}
                  donorInfo={donorInfo}
                  onManaged={() => markBloodManaged(req.id)}
                  onConsult={() => markConsulted(req.id)}
                />
              ))}
            </div>
          )}

          {/* ── Last 3 resolved ── */}
          {resolved.length > 0 && (
            <div className="mb-8">
              <button
                onClick={() => setShowResolved(!showResolved)}
                className="flex items-center gap-2 text-sm mb-3 transition-all hover:opacity-70"
                style={{ color: 'var(--text-muted)' }}>
                <CheckCircle size={14} className="text-green-400" />
                {lang === 'en'
                  ? `Recent completions (${Math.min(resolved.length, 3)})`
                  : `সাম্প্রতিক সম্পন্ন (${Math.min(resolved.length, 3)})`}
                <ChevronDown size={14} className={cn('transition-transform', showResolved && 'rotate-180')} />
              </button>
              {showResolved && (
                <div className="space-y-2 animate-slide-up">
                  {resolvedSlice.map(req => (
                    <div key={req.id}
                      className="clay-card-static px-4 py-3 flex items-center gap-3 opacity-70">
                      <span className={cn('blood-badge text-xs font-display flex-shrink-0',
                        BLOOD_GROUP_COLORS[req.blood_group])}>
                        {req.blood_group}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate"
                          style={{ color: 'var(--text-secondary)' }}>
                          {req.requester_name}
                        </p>
                        {req.complication && (
                          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                            {req.complication}
                          </p>
                        )}
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full border flex-shrink-0
                        bg-green-500/10 text-green-400 border-green-500/20">
                        {lang === 'en' ? '✓ Done' : '✓ সম্পন্ন'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CTA */}
          <div className="mt-6 clay-card-static p-6 text-center border"
            style={{ borderColor: 'rgba(230,57,70,0.2)', background: 'rgba(230,57,70,0.04)' }}>
            <AlertCircle size={24} className="mx-auto mb-3" style={{ color: 'var(--red)' }} />
            <h3 className="font-display text-xl mb-2" style={{ color: 'var(--text-primary)' }}>
              {lang === 'en' ? 'NEED BLOOD?' : 'রক্ত দরকার?'}
            </h3>
            <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'en'
                ? "Can't find a donor? Submit a request and our admin team will help connect you."
                : 'দাতা খুঁজে পাচ্ছেন না? একটি অনুরোধ জমা দিন, আমরা সাহায্য করব।'}
            </p>
            <Link href="/request"
              className="clay-btn px-6 py-2.5 text-sm inline-flex items-center gap-2">
              <Heart size={15} />
              {lang === 'en' ? 'Submit Blood Request' : 'রক্তের অনুরোধ করুন'}
            </Link>
          </div>
        </div>
      </main>
      <Footer lang={lang} />
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
function RequestCard({
  req, lang, isAdmin, donorInfo, onManaged, onConsult,
}: {
  req: PublicRequest
  lang: 'en' | 'bn'
  isAdmin: boolean
  donorInfo: { id: string; name: string; blood_type: string; contact_1: string; display_id: string } | null
  onManaged: () => void
  onConsult: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied]     = useState(false)
  const isCritical = req.urgency === 'critical'

  const copyContact = async () => {
    await navigator.clipboard.writeText(req.contact_number)
    setCopied(true)
    toast.success(lang === 'en' ? 'Number copied!' : 'নম্বর কপি হয়েছে!')
    setTimeout(() => setCopied(false), 2500)
  }

  const handleWhatsApp = () => {
    const raw    = req.contact_number.replace(/[\s\-()+]/g, '')
    const number = raw.startsWith('880') ? raw
                 : raw.startsWith('0')   ? `880${raw.slice(1)}`
                 : `880${raw}`
    let msg: string
    if (donorInfo) {
      const profileUrl = `${window.location.origin}/donor/${donorInfo.display_id}`
      msg = lang === 'en'
        ? `Hello ${req.requester_name}, I saw your ${req.blood_group} blood request on BADHON UFTB. I'm ${donorInfo.name} (${donorInfo.blood_type}) and I'm willing to help! 🩸\n\nMy profile: ${profileUrl}`
        : `হ্যালো ${req.requester_name}, আমি BADHON UFTB-তে আপনার ${req.blood_group} রক্তের অনুরোধ দেখলাম। আমি ${donorInfo.name} (${donorInfo.blood_type}), সাহায্য করতে রাজি আছি! 🩸\n\nআমার প্রোফাইল: ${profileUrl}`
    } else {
      msg = lang === 'en'
        ? `Hello ${req.requester_name}, I saw your ${req.blood_group} blood request on BADHON UFTB. I can help! 🩸`
        : `হ্যালো ${req.requester_name}, আমি BADHON UFTB-তে আপনার ${req.blood_group} রক্তের অনুরোধ দেখলাম। আমি সাহায্য করতে পারি! 🩸`
    }
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const alreadyConsulted      = req.status === 'consulted'
  const awaitingConfirmation  = req.status === 'blood_managed_pending'

  return (
    <div className={cn(
      'clay-card-static overflow-hidden border-l-4 transition-all',
      isCritical ? 'border-l-red' : 'border-l-yellow-500/60'
    )}>
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Blood badge */}
          <span className={cn('blood-badge text-sm font-display flex-shrink-0 mt-0.5',
            BLOOD_GROUP_COLORS[req.blood_group])}>
            {req.blood_group}
          </span>

          <div className="flex-1 min-w-0 space-y-1.5">
            {/* Name + status badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
                {req.requester_name}
              </p>
              {isCritical && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border
                  bg-red/10 text-red border-red/30">
                  <AlertCircle size={9} />
                  {lang === 'en' ? 'Critical' : 'জরুরি'}
                </span>
              )}
              {alreadyConsulted && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border
                  bg-blue-500/10 text-blue-400 border-blue-500/20">
                  <MessageSquare size={9} />
                  {lang === 'en' ? 'Consulted' : 'পরামর্শ দেওয়া হয়েছে'}
                </span>
              )}
              {awaitingConfirmation && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border
                  bg-purple-500/10 text-purple-400 border-purple-500/20">
                  🩸 {lang === 'en' ? 'Awaiting confirmation' : 'নিশ্চিতের অপেক্ষায়'}
                </span>
              )}
            </div>

            {/* Time */}
            <p className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
              <Clock size={9} />
              {formatDate(req.created_at)}
            </p>

            {/* ── Medical info — always visible ── */}
            {(req.hospital_name || req.complication) && (
              <div className="mt-1 space-y-1">
                {req.hospital_name && (
                  <p className="text-xs flex items-center gap-1.5"
                    style={{ color: 'var(--text-secondary)' }}>
                    <Building2 size={10} style={{ color: 'var(--red)', flexShrink: 0 }} />
                    {req.hospital_name}
                  </p>
                )}
                {req.complication && (
                  <p className="text-xs flex items-center gap-1.5"
                    style={{ color: 'var(--text-secondary)' }}>
                    <Stethoscope size={10} style={{ color: 'var(--red)', flexShrink: 0 }} />
                    {req.complication}
                  </p>
                )}
              </div>
            )}

            {/* Optional message */}
            {req.message && (
              <p className="text-xs italic pt-0.5" style={{ color: 'var(--text-muted)' }}>
                "{req.message}"
              </p>
            )}

            {/* ── Actions ── */}
            <div className="pt-1">
              {!expanded ? (
                /* Collapsed: single Consult/Help button */
                <button
                  onClick={() => setExpanded(true)}
                  className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full
                    transition-all hover:opacity-90"
                  style={{
                    background: 'rgba(230,57,70,0.12)',
                    color: 'var(--red)',
                    border: '1px solid rgba(230,57,70,0.25)',
                  }}>
                  <HandHeart size={12} />
                  {lang === 'en' ? 'Consult / Help' : 'পরামর্শ / সাহায্য'}
                </button>
              ) : (
                /* Expanded: contact + WhatsApp + mark consulted + blood managed */
                <div className="flex flex-wrap items-center gap-2 animate-slide-up">

                  {/* Contact — click copies */}
                  <button
                    onClick={copyContact}
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full
                      transition-all font-mono"
                    style={{
                      background: copied ? 'rgba(34,197,94,0.12)' : 'var(--card)',
                      color: copied ? '#4ade80' : 'var(--text-secondary)',
                      border: `1px solid ${copied ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
                    }}>
                    {copied
                      ? <><CheckCheck size={10} style={{ color: '#4ade80' }} />
                          {lang === 'en' ? 'Copied!' : 'কপি!'}</>
                      : <><Copy size={10} /> {req.contact_number}</>
                    }
                  </button>

                  {/* WhatsApp */}
                  <button
                    onClick={handleWhatsApp}
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full
                      transition-all hover:opacity-90"
                    style={{
                      background: 'rgba(34,197,94,0.10)',
                      color: '#4ade80',
                      border: '1px solid rgba(34,197,94,0.25)',
                    }}>
                    {/* WhatsApp icon */}
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    WhatsApp
                  </button>

                  {/* Mark Consulted — only if not already consulted */}
                  {!alreadyConsulted && !awaitingConfirmation && (
                    <button
                      onClick={() => { onConsult(); setExpanded(false) }}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full
                        transition-all hover:opacity-80"
                      style={{
                        background: 'rgba(59,130,246,0.10)',
                        color: '#60a5fa',
                        border: '1px solid rgba(59,130,246,0.25)',
                      }}>
                      <MessageSquare size={10} />
                      {lang === 'en' ? 'Mark Consulted' : 'পরামর্শ চিহ্নিত করুন'}
                    </button>
                  )}

                  {/* Blood Managed — submit for admin review */}
                  {!awaitingConfirmation && (
                    <button
                      onClick={() => { onManaged(); setExpanded(false) }}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full
                        transition-all hover:opacity-80"
                      style={{
                        background: 'rgba(34,197,94,0.08)',
                        color: '#4ade80',
                        border: '1px solid rgba(34,197,94,0.2)',
                      }}>
                      <CheckCircle size={10} />
                      {lang === 'en' ? 'Blood Managed' : 'রক্ত পাওয়া গেছে'}
                    </button>
                  )}

                  {/* Collapse */}
                  <button
                    onClick={() => setExpanded(false)}
                    className="inline-flex items-center text-xs px-2 py-1.5 rounded-full transition-all"
                    style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
