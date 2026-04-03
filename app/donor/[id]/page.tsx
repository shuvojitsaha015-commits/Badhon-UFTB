'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import Navbar from '@/components/layout/Navbar'
import Footer from '@/components/layout/Footer'
import ShareModal from '@/components/shared/ShareModal'
import CropUpload from '@/components/shared/CropUpload'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/lib/context'
import { t, tr } from '@/lib/i18n'
import { cn, BLOOD_GROUP_COLORS, isDonorAvailable, getDaysUntilEligible, formatDate } from '@/lib/utils'
import {
  Share2, Phone, Mail, Calendar, Droplets, ArrowLeft, CheckCircle,
  Clock, ToggleLeft, ToggleRight, Plus, Trash2, MapPin, Eye, Star, BellRing,
  Edit2, Upload, X, Copy
} from 'lucide-react'
import type { Donor } from '@/types'
import toast from 'react-hot-toast'

interface DonationEntry {
  id: string
  donation_date: string
  location?: string
  notes?: string
}

// ── 90-day eligibility helpers ──────────────────────────────────────────────
const DONATION_COOLDOWN_DAYS = 90

/** True if the donor is medically eligible to donate (90+ days since last) */
function is90DayEligible(latestDonationDate?: string | null): boolean {
  if (!latestDonationDate) return true
  const last = new Date(latestDonationDate)
  const diff = (Date.now() - last.getTime()) / (1000 * 60 * 60 * 24)
  return diff >= DONATION_COOLDOWN_DAYS
}

/** Days remaining until medically eligible */
function daysUntilEligible(latestDonationDate?: string | null): number {
  if (!latestDonationDate) return 0
  const last = new Date(latestDonationDate)
  const diff = Math.ceil(DONATION_COOLDOWN_DAYS - (Date.now() - last.getTime()) / (1000 * 60 * 60 * 24))
  return Math.max(0, diff)
}

// ── Profile Completion ───────────────────────────────────────────────────────
function ProfileCompletion({ donor }: { donor: Donor }) {
  const fields = [
    { label: 'Name', done: !!donor.name },
    { label: 'Blood Type', done: !!donor.blood_type },
    { label: 'Photo', done: !!donor.picture_url },
    { label: 'Contact 1', done: !!donor.contact_1 },
    { label: 'Contact 2', done: !!donor.contact_2 },
    { label: 'Email', done: !!donor.email },
    { label: 'Area', done: !!(donor as any).area },
    { label: 'Donation Date', done: !!donor.latest_donation_date },
  ]
  const done = fields.filter(f => f.done).length
  const pct = Math.round((done / fields.length) * 100)

  return (
    <div className="clay-card-static p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Profile Completion
        </span>
        <span className="font-display text-lg" style={{ color: pct === 100 ? '#22c55e' : 'var(--red)' }}>{pct}%</span>
      </div>
      <div className="w-full rounded-full h-2 mb-3" style={{ background: 'var(--border)' }}>
        <div className="h-2 rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: pct === 100 ? '#22c55e' : 'var(--red)' }} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {fields.map(f => (
          <span key={f.label} className="text-xs px-2 py-0.5 rounded-full border"
            style={{
              background: f.done ? 'rgba(34,197,94,0.1)' : 'rgba(230,57,70,0.08)',
              color: f.done ? '#22c55e' : 'var(--text-muted)',
              borderColor: f.done ? 'rgba(34,197,94,0.2)' : 'var(--border)',
            }}>
            {f.done ? '✓' : '○'} {f.label}
          </span>
        ))}
      </div>
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function DonorProfilePage() {
  const params = useParams()
  const donorId = params.id as string
  const [donor, setDonor] = useState<Donor | null>(null)
  const [loading, setLoading] = useState(true)
  const [showShare, setShowShare] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editForm, setEditForm] = useState<Record<string, string>>({})
  const [editAvatarBlob, setEditAvatarBlob] = useState<Blob | null>(null)
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [pendingEdit, setPendingEdit] = useState<any>(null)
  const [isOwner, setIsOwner] = useState(false)
  const [donationLog, setDonationLog] = useState<DonationEntry[]>([])
  const [showAddDonation, setShowAddDonation] = useState(false)
  const [showAllHistory, setShowAllHistory] = useState(false)
  const [newDonation, setNewDonation] = useState({
    donation_date: '', location: '', notes: '',
    entry_type: 'donated' as 'donated' | 'managed',
    patient_name: '', patient_contact: '', patient_blood_group: '', patient_condition: '',
  })
  const [revealedContacts, setRevealedContacts] = useState<Set<string>>(new Set())
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const supabase = createClient()
  const { lang } = useApp()

  useEffect(() => {
    const fetchData = async () => {
      const [{ data: donorData }, { data: { user } }] = await Promise.all([
        supabase.from('donors').select('*').eq('display_id', donorId).single(),
        supabase.auth.getUser(),
      ])
      if (donorData) {
        setDonor(donorData as Donor)
        const owner = user?.id === donorData.user_id
        setIsOwner(owner)
        if (owner) {
          setRevealedContacts(new Set(['contact_1', 'contact_2', 'contact_3', 'contact_email_2', 'email']))
          // Prefill edit form with current values
          setEditForm({
            name:            donorData.name || '',
            contact_1:       donorData.contact_1 || '',
            contact_2:       donorData.contact_2 || '',
            contact_3:       donorData.contact_3 || '',
            contact_email_2: (donorData as any).contact_email_2 || '',
            area:            (donorData as any).area || '',
          })
          // Check if there's already a pending edit request
          const { data: pendingData } = await supabase
            .from('donor_profile_edits')
            .select('id, status, submitted_at, changes')
            .eq('donor_id', donorData.id)
            .eq('status', 'pending')
            .order('submitted_at', { ascending: false })
            .limit(1)
            .single()
          if (pendingData) setPendingEdit(pendingData)
        }
        const { data: history } = await supabase
          .from('donation_history').select('*')
          .eq('donor_id', donorData.id)
          .order('donation_date', { ascending: false })
        setDonationLog((history || []) as DonationEntry[])
      }
      setLoading(false)
    }
    fetchData()
  }, [donorId])

  // ── Availability toggle (manual only — 90-day lock is computed separately) ─
  const toggleAvailability = async () => {
    if (!donor) return
    const currentManualToggle = donor.is_available !== false
    const newManualToggle = !currentManualToggle
    const { error } = await supabase
      .from('donors')
      .update({ is_available: newManualToggle })
      .eq('user_id', donor.user_id)  // use user_id — always matches auth.uid()
    if (error) { toast.error('Failed to update: ' + error.message); return }
    setDonor(d => d ? { ...d, is_available: newManualToggle } : d)
    if (!newManualToggle) {
      toast.success(
        lang === 'en'
          ? 'Marked as unavailable. Remember to toggle back when you return to campus! 🏫'
          : 'অনুপলব্ধ হিসেবে চিহ্নিত। ক্যাম্পাসে ফিরে এলে আবার চালু করতে ভুলবেন না!',
        { duration: 5000, icon: '🔔' }
      )
    } else {
      toast.success(lang === 'en' ? 'Marked as available 🩸' : 'অ্যাভেইলেবল হিসেবে চিহ্নিত 🩸')
    }
  }

  // ── Submit donation for admin approval ─────────────────────
  // Inserts into pending_donations — admin reviews in dashboard.
  // On approval, admin moves it to donation_history.
  const addDonation = async () => {
    if (!donor || !newDonation.donation_date) {
      toast.error(lang === 'en' ? 'Date required' : 'তারিখ আবশ্যক')
      return
    }
    // If managing blood, patient name is required
    if (newDonation.entry_type === 'managed' && !newDonation.patient_name.trim()) {
      toast.error(lang === 'en' ? 'Patient name is required for blood management entries' : 'রক্ত ব্যবস্থাপনার জন্য রোগীর নাম আবশ্যক')
      return
    }
    const { error } = await supabase.from('pending_donations').insert({
      donor_id:             donor.id,
      donation_date:        newDonation.donation_date,
      location:             newDonation.location     || null,
      notes:                newDonation.notes        || null,
      entry_type:           newDonation.entry_type,
      patient_name:         newDonation.patient_name    || null,
      patient_contact:      newDonation.patient_contact || null,
      patient_blood_group:  newDonation.patient_blood_group || null,
      patient_condition:    newDonation.patient_condition || null,
    })
    if (error) { toast.error('Failed to submit: ' + error.message); return }
    const isManaged = newDonation.entry_type === 'managed'
    const hasPatient = !!newDonation.patient_name
    const isNewer = !donor.latest_donation_date || newDonation.donation_date > donor.latest_donation_date
    setNewDonation({ donation_date: '', location: '', notes: '', entry_type: 'donated', patient_name: '', patient_contact: '', patient_blood_group: '', patient_condition: '' })
    setShowAddDonation(false)
    toast.success(
      lang === 'en'
        ? isManaged
          ? '✅ Submitted for review. You\'ll receive +1 management point after admin approval.'
          : hasPatient
            ? '✅ Submitted for review. Patient record will be created after admin approval. +2 donation pts.'
            : isNewer
              ? '✅ Submitted for review. Availability will reset (90-day cooldown) after approval. +2 pts.'
              : '✅ Submitted for review. Entry will be added to your history after approval. +2 pts.'
        : isManaged
          ? '✅ পর্যালোচনার জন্য জমা হয়েছে। অনুমোদনের পরে +১ ম্যানেজমেন্ট পয়েন্ট পাবেন।'
          : '✅ পর্যালোচনার জন্য জমা হয়েছে। অনুমোদনের পরে +২ দান পয়েন্ট যোগ হবে।',
      { duration: 6000 }
    )
  }

  const deleteDonation = async (id: string) => {
    if (!confirm('Remove this donation entry?')) return
    const { error } = await supabase.from('donation_history').delete().eq('id', id)
    if (error) { toast.error('Failed to remove'); return }
    setDonationLog(prev => prev.filter(d => d.id !== id))
    toast.success('Entry removed')
  }

  const revealContact = (key: string) => {
    setRevealedContacts(prev => new Set([...prev, key]))
  }

  const handleWhatsApp = (number: string) => {
    const raw = number.replace(/[\s\-()]/g, '')
    const n = raw.startsWith('+') ? raw.slice(1) : raw.startsWith('0') ? `880${raw.slice(1)}` : raw
    window.open(`https://wa.me/${n}`, '_blank')
  }

  const maskNumber = (n: string) => n.slice(0, 4) + '••••' + n.slice(-3)

  const openEditModal = () => {
    if (!donor) return
    setEditForm({
      name:            donor.name || '',
      contact_1:       donor.contact_1 || '',
      contact_2:       donor.contact_2 || '',
      contact_3:       donor.contact_3 || '',
      contact_email_2: (donor as any).contact_email_2 || '',
      area:            (donor as any).area || '',
    })
    setEditAvatarBlob(null)
    setShowEditModal(true)
  }

  const submitEdit = async () => {
    if (!donor) return
    setEditSubmitting(true)
    try {
      // Build changes object — only include fields that actually changed
      const changes: Record<string, string> = {}
      const fieldsToCheck = ['name', 'contact_1', 'contact_2', 'contact_3', 'contact_email_2', 'area']
      for (const f of fieldsToCheck) {
        const newVal = editForm[f]?.trim() || ''
        const oldVal = ((donor as any)[f] || '').trim()
        if (newVal !== oldVal) changes[f] = newVal
      }

      let newPicturePath: string | null = null

      // If a new avatar was selected, upload it to a pending path
      if (editAvatarBlob) {
        const path = `edits/${donor.user_id}/pending.webp`
        const { error: upErr } = await supabase.storage
          .from('donor-pictures')
          .upload(path, editAvatarBlob, { upsert: true, contentType: 'image/webp' })
        if (upErr) throw upErr
        newPicturePath = path
        changes.picture = 'updated'
      }

      if (Object.keys(changes).length === 0 && !newPicturePath) {
        toast('No changes detected.', { icon: 'ℹ️' })
        setEditSubmitting(false)
        return
      }

      const { error } = await supabase.from('donor_profile_edits').insert({
        donor_id:         donor.id,
        user_id:          donor.user_id,
        changes,
        new_picture_path: newPicturePath,
        status:           'pending',
      })
      if (error) throw error

      toast.success(
        lang === 'en'
          ? 'Edit request submitted! Admin will review and apply changes.'
          : 'সম্পাদনার অনুরোধ পাঠানো হয়েছে! অ্যাডমিন পর্যালোচনা করবেন।',
        { duration: 6000 }
      )
      // Reload to pick up pending edit indicator
      setPendingEdit({ status: 'pending', submitted_at: new Date().toISOString(), changes })
      setShowEditModal(false)
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit edit')
    } finally {
      setEditSubmitting(false)
    }
  }

  if (loading) return (
    <>
      <Navbar />
      <main className="pt-24 pb-16 min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--red)] border-t-transparent animate-spin" />
      </main>
    </>
  )

  if (!donor) return (
    <>
      <Navbar />
      <main className="pt-24 pb-16 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Droplets size={48} className="mx-auto mb-4 opacity-30" style={{ color: 'var(--red)' }} />
          <h1 className="font-display text-3xl mb-2" style={{ color: 'var(--text-primary)' }}>
            {tr(t.profile.notFound, lang)}
          </h1>
          <Link href="/donors" className="clay-btn px-5 py-2.5 text-sm mt-4 inline-block">
            {tr(t.profile.back, lang)}
          </Link>
        </div>
      </main>
    </>
  )

  // ── Availability logic ─────────────────────────────────────────────────────
  // medicallyEligible = 90 days have passed since last donation
  // manualToggle      = donor's self-reported "I'm on campus and available"
  // trulyAvailable    = BOTH must be true
  const medicallyEligible = is90DayEligible(donor.latest_donation_date)
  const manualToggle = (donor as any).is_available !== false
  const trulyAvailable = medicallyEligible && manualToggle
  const remainingDays = daysUntilEligible(donor.latest_donation_date)

  const contacts = [
    { key: 'contact_1', value: donor.contact_1 },
    { key: 'contact_2', value: donor.contact_2 },
    { key: 'contact_3', value: donor.contact_3 },
  ].filter(c => c.value)
  const totalCredits = ((donor as any).donation_point || 0) + ((donor as any).management_point || 0)

  // Reactivation reminder: donor is manually unavailable but medically eligible
  const showReactivationReminder = isOwner && !manualToggle && medicallyEligible

  return (
    <>
      <Navbar />
      <main className="pt-24 pb-16">
        <div className="max-w-2xl mx-auto px-4">
          <Link href="/donors"
            className="flex items-center gap-1.5 text-sm mb-6 w-fit transition-colors hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}>
            <ArrowLeft size={14} /> {tr(t.profile.back, lang)}
          </Link>

          {isOwner && <ProfileCompletion donor={donor} />}

          {/* Reactivation reminder banner */}
          {showReactivationReminder && (
            <div className="flex items-start gap-3 p-4 rounded-[16px] border mb-4 animate-slide-up"
              style={{ background: 'rgba(250,204,21,0.07)', borderColor: 'rgba(250,204,21,0.25)' }}>
              <BellRing size={16} className="flex-shrink-0 mt-0.5" style={{ color: '#facc15' }} />
              <div className="flex-1">
                <p className="text-sm font-medium" style={{ color: '#facc15' }}>
                  {lang === 'en' ? 'You\'re eligible to donate again!' : 'আপনি আবার রক্তদানের জন্য যোগ্য!'}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'en'
                    ? 'You marked yourself as unavailable. If you\'re back on campus, toggle your availability below.'
                    : 'আপনি নিজেকে অনুপলব্ধ হিসেবে চিহ্নিত করেছিলেন। ক্যাম্পাসে ফিরে থাকলে নিচে অ্যাভেইলেবলিটি চালু করুন।'}
                </p>
              </div>
            </div>
          )}

          <div className="clay-card-static overflow-hidden">
            {/* Banner */}
            <div className="h-24 relative" style={{ background: 'linear-gradient(to right, rgba(230,57,70,0.2), rgba(230,57,70,0.05))' }}>
              <div className="absolute inset-0 opacity-10"
                style={{ backgroundImage: 'linear-gradient(var(--red) 1px, transparent 1px), linear-gradient(90deg, var(--red) 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
            </div>

            <div className="px-6 pb-6">
              {/* Avatar + Share */}
              <div className="flex items-end justify-between -mt-10 mb-4">
                <div className="w-20 h-20 rounded-[16px] overflow-hidden border-4 shadow-lg relative group"
                  style={{ borderColor: 'var(--card)', background: 'var(--card)' }}>
                  {donor.picture_url ? (
                    <>
                      <Image src={donor.picture_url} alt={donor.name} width={80} height={80} className="w-full h-full object-cover" />
                      <button
                        onClick={() => setLightboxOpen(true)}
                        className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ background: 'rgba(0,0,0,0.45)' }}
                        title="View full photo"
                      >
                        <svg width="20" height="20" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24">
                          <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>
                        </svg>
                      </button>
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center" style={{ background: 'rgba(230,57,70,0.1)' }}>
                      <span className="font-display text-3xl" style={{ color: 'var(--red)' }}>{donor.name.charAt(0)}</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button onClick={() => setShowShare(true)}
                    className="clay-btn px-4 py-2 text-sm flex items-center justify-center gap-1.5">
                    <Share2 size={14} /> {tr(t.profile.share, lang)}
                  </button>
                  {isOwner && (
                    <button onClick={openEditModal}
                      className={`clay-btn-outline px-4 py-2 text-sm flex items-center justify-center gap-1.5 ${pendingEdit ? 'border-yellow-500/40 text-yellow-400' : ''}`}>
                      <Edit2 size={14} />
                      {pendingEdit
                        ? (lang === 'en' ? 'Edit Pending' : 'পর্যালোচনায়')
                        : (lang === 'en' ? 'Edit Profile' : 'প্রোফাইল সম্পাদনা')
                      }
                    </button>
                  )}
                </div>
              </div>

              {/* Lightbox */}
              {lightboxOpen && donor.picture_url && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4"
                  style={{ background: 'rgba(0,0,0,0.85)' }}
                  onClick={() => setLightboxOpen(false)}
                >
                  <div className="relative max-w-sm w-full" onClick={e => e.stopPropagation()}>
                    <img src={donor.picture_url} alt={donor.name}
                      className="w-full rounded-[20px] shadow-2xl object-cover" />
                    <div className="absolute top-3 right-3">
                      <button onClick={() => setLightboxOpen(false)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white"
                        style={{ background: 'rgba(0,0,0,0.6)' }}>
                        ✕
                      </button>
                    </div>
                    <p className="text-center text-white text-sm font-display tracking-wider mt-3 opacity-80">{donor.name}</p>
                  </div>
                </div>
              )}

              {/* Name + ID + Area */}
              <div className="flex items-start justify-between gap-4 mb-1">
                <div>
                  <h1 className="font-display text-3xl tracking-wide" style={{ color: 'var(--text-primary)' }}>{donor.name}</h1>
                  <p className="text-xs font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>{donor.display_id}</p>
                  {(donor as any).area && (
                    <p className="text-xs flex items-center gap-1 mt-1" style={{ color: 'var(--text-muted)' }}>
                      <MapPin size={10} /> {(donor as any).area}
                    </p>
                  )}
                </div>
                <span className={cn('blood-badge text-lg font-display mt-1', BLOOD_GROUP_COLORS[donor.blood_type])}>
                  {donor.blood_type}
                </span>
              </div>

              {/* Credits badge */}
              {totalCredits > 0 && (
                <div className="flex items-center gap-1.5 mb-4 mt-2">
                  <Star size={12} className="text-yellow-400" />
                  <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    {totalCredits} credit{totalCredits !== 1 ? 's' : ''}
                    {(donor as any).donation_point ? ` · ${(donor as any).donation_point} donation pts` : ''}
                    {(donor as any).management_point ? ` · ${(donor as any).management_point} mgmt pts` : ''}
                  </span>
                </div>
              )}

              {/* Availability status */}
              <div className="flex items-center justify-between p-3 rounded-[16px] mb-2 border"
                style={{
                  background: trulyAvailable ? 'rgba(34,197,94,0.08)' : 'rgba(0,0,0,0.15)',
                  borderColor: trulyAvailable ? 'rgba(34,197,94,0.2)' : 'var(--border)',
                }}>
                <div className="flex items-center gap-2">
                  {trulyAvailable
                    ? <CheckCircle size={16} className="text-green-400" />
                    : <Clock size={16} style={{ color: 'var(--text-muted)' }} />
                  }
                  <div>
                    <p className="text-sm font-medium" style={{ color: trulyAvailable ? '#4ade80' : 'var(--text-muted)' }}>
                      {trulyAvailable
                        ? tr(t.donors.available, lang)
                        : !medicallyEligible
                          ? `${tr(t.donors.eligibleIn, lang)} ${remainingDays} ${tr(t.donors.days, lang)}`
                          : (lang === 'en' ? '✗ Currently unavailable' : '✗ বর্তমানে অনুপলব্ধ')
                      }
                    </p>
                    {/* Show reason when unavailable */}
                    {!trulyAvailable && isOwner && (
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {!medicallyEligible
                          ? (lang === 'en' ? '90-day cooldown after last donation' : 'শেষ দানের পর ৯০ দিনের বিরতি')
                          : (lang === 'en' ? 'You toggled off — toggle back when ready' : 'আপনি বন্ধ করেছেন — প্রস্তুত হলে চালু করুন')
                        }
                      </p>
                    )}
                  </div>
                </div>
                {/* Manual toggle — always accessible to owner regardless of 90-day status */}
                {isOwner && (
                  <button
                    onClick={toggleAvailability}
                    title={!medicallyEligible
                      ? (lang === 'en' ? `90-day cooldown: ${remainingDays} days left` : `৯০ দিনের বিরতি: ${remainingDays} দিন বাকি`)
                      : undefined
                    }
                    className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border transition-all"
                    style={{
                      color: manualToggle ? '#4ade80' : 'var(--text-muted)',
                      borderColor: manualToggle ? 'rgba(34,197,94,0.3)' : 'var(--border)',
                      opacity: !medicallyEligible ? 0.5 : 1,
                      cursor: !medicallyEligible ? 'not-allowed' : 'pointer',
                    }}
                    disabled={!medicallyEligible}>
                    {manualToggle
                      ? <><ToggleRight size={14} /> {tr(t.profile.setUnavailable, lang)}</>
                      : <><ToggleLeft size={14} /> {tr(t.profile.setAvailable, lang)}</>
                    }
                  </button>
                )}
              </div>

              {/* 90-day progress bar (owner only, when in cooldown) */}
              {isOwner && !medicallyEligible && (
                <div className="mb-4 px-1">
                  <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    <span>{lang === 'en' ? 'Recovery period' : 'পুনরুদ্ধার সময়'}</span>
                    <span>{DONATION_COOLDOWN_DAYS - remainingDays}/{DONATION_COOLDOWN_DAYS} {lang === 'en' ? 'days' : 'দিন'}</span>
                  </div>
                  <div className="w-full rounded-full h-1.5" style={{ background: 'var(--border)' }}>
                    <div className="h-1.5 rounded-full transition-all"
                      style={{
                        width: `${((DONATION_COOLDOWN_DAYS - remainingDays) / DONATION_COOLDOWN_DAYS) * 100}%`,
                        background: 'var(--red)',
                      }} />
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div className="rounded-[16px] p-3 border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-1.5 text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    <Droplets size={11} style={{ color: 'var(--red)' }} /> {tr(t.profile.totalDonations, lang)}
                  </div>
                  <p className="font-display text-2xl" style={{ color: 'var(--text-primary)' }}>{donor.donation_count}</p>
                </div>
                <div className="rounded-[16px] p-3 border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-1.5 text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                    <Calendar size={11} /> {tr(t.profile.lastDonation, lang)}
                  </div>
                  <p className="font-display text-lg" style={{ color: 'var(--text-primary)' }}>
                    {donor.latest_donation_date ? formatDate(donor.latest_donation_date) : tr(t.donors.neverDonated, lang)}
                  </p>
                </div>
              </div>

              {/* Contacts */}
              <div className="space-y-2 mb-6">
                <h3 className="text-xs font-mono uppercase tracking-wider mb-3" style={{ color: 'var(--text-muted)' }}>
                  {tr(t.profile.contact, lang)}
                </h3>
                {contacts.map((c) => {
                  const revealed = revealedContacts.has(c.key)
                  return (
                    <div key={c.key}
                      className="flex items-center gap-3 p-3 rounded-[16px] border transition-all"
                      style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                      <div className="w-8 h-8 rounded-[12px] flex items-center justify-center"
                        style={{ background: 'rgba(230,57,70,0.1)' }}>
                        <Phone size={13} style={{ color: 'var(--red)' }} />
                      </div>
                      {revealed ? (
                        <div className="flex items-center gap-2 flex-1 flex-wrap">
                          <a href={`tel:${c.value}`} className="font-mono text-sm hover:underline"
                            style={{ color: 'var(--text-secondary)' }}>{c.value}</a>
                          <button onClick={() => { navigator.clipboard.writeText(c.value!); toast.success('Copied!') }}
                            className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full transition-colors"
                            style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)', border: '1px solid rgba(230,57,70,0.2)' }}
                            title="Copy number">
                            <Copy size={10} /> Copy
                          </button>
                          <button onClick={() => handleWhatsApp(c.value!)}
                            className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
                            style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.2)' }}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                            </svg>
                            WhatsApp
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-1">
                          <span className="font-mono text-sm tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            {maskNumber(c.value!)}
                          </span>
                          <button onClick={() => revealContact(c.key)}
                            className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
                            style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)', border: '1px solid rgba(230,57,70,0.2)' }}>
                            <Eye size={10} /> Reveal
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* Primary email — hidden from public, revealed only to owner */}
                {isOwner && (
                  <div className="flex items-center gap-3 p-3 rounded-[16px] border transition-all"
                    style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                    <div className="w-8 h-8 rounded-[12px] flex items-center justify-center"
                      style={{ background: 'rgba(230,57,70,0.1)' }}>
                      <Mail size={13} style={{ color: 'var(--red)' }} />
                    </div>
                    <a href={`mailto:${donor.email}`} className="text-sm truncate hover:underline"
                      style={{ color: 'var(--text-secondary)' }}>{donor.email}</a>
                    <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>login email</span>
                  </div>
                )}

                {/* Additional email contact — 1 max (contact_email_2) */}
                {(donor as any).contact_email_2 && (() => {
                  const email   = (donor as any).contact_email_2 as string
                  const revKey  = 'contact_email_2'
                  const revealed = revealedContacts.has(revKey)
                  return (
                    <div className="flex items-center gap-3 p-3 rounded-[16px] border transition-all"
                      style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                      <div className="w-8 h-8 rounded-[12px] flex items-center justify-center"
                        style={{ background: 'rgba(230,57,70,0.1)' }}>
                        <Mail size={13} style={{ color: 'var(--red)' }} />
                      </div>
                      {revealed ? (
                        <a href={`mailto:${email}`} className="text-sm truncate hover:underline"
                          style={{ color: 'var(--text-secondary)' }}>{email}</a>
                      ) : (
                        <div className="flex items-center gap-2 flex-1">
                          <span className="text-sm tracking-wider" style={{ color: 'var(--text-muted)' }}>
                            {email.replace(/(.{2}).*(@.*)/, '$1••••$2')}
                          </span>
                          <button onClick={() => revealContact(revKey)}
                            className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
                            style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)', border: '1px solid rgba(230,57,70,0.2)' }}>
                            <Eye size={10} /> Reveal
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </div>

              {/* Donation Log */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-mono uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                    {tr(t.profile.donationLog, lang)}
                  </h3>
                  {isOwner && (
                    <button onClick={() => setShowAddDonation(!showAddDonation)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full border transition-all"
                      style={{ color: 'var(--red)', borderColor: 'rgba(230,57,70,0.3)', background: 'rgba(230,57,70,0.05)' }}>
                      <Plus size={12} /> {tr(t.profile.addDonation, lang)}
                    </button>
                  )}
                </div>

                {showAddDonation && (() => {
                  const isManaged = newDonation.entry_type === 'managed'
                  return (
                    <div className="p-4 rounded-[16px] border mb-3 animate-slide-up space-y-3"
                      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>

                      {/* ── Entry Type Toggle ── */}
                      <div>
                        <p className="text-xs font-mono uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'en' ? 'What did you do?' : 'আপনি কী করেছেন?'}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => setNewDonation(n => ({ ...n, entry_type: 'donated' }))}
                            className="flex flex-col items-center gap-1.5 p-3 rounded-[12px] transition-all"
                            style={{
                              background: !isManaged ? 'rgba(230,57,70,0.1)' : 'var(--bg)',
                              border: `2px solid ${!isManaged ? 'var(--red)' : 'var(--border)'}`,
                            }}>
                            <span className="text-lg">🩸</span>
                            <span className="text-xs font-semibold" style={{ color: !isManaged ? 'var(--red)' : 'var(--text-secondary)' }}>
                              {lang === 'en' ? 'I donated blood' : 'আমি রক্ত দিয়েছি'}
                            </span>
                          </button>
                          <button
                            onClick={() => setNewDonation(n => ({ ...n, entry_type: 'managed' }))}
                            className="flex flex-col items-center gap-1.5 p-3 rounded-[12px] transition-all"
                            style={{
                              background: isManaged ? 'rgba(168,85,247,0.1)' : 'var(--bg)',
                              border: `2px solid ${isManaged ? 'rgb(168,85,247)' : 'var(--border)'}`,
                            }}>
                            <span className="text-lg">🤝</span>
                            <span className="text-xs font-semibold" style={{ color: isManaged ? 'rgb(192,132,252)' : 'var(--text-secondary)' }}>
                              {lang === 'en' ? 'I arranged blood' : 'আমি রক্ত ব্যবস্থা করেছি'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* ── Date + Location ── */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                            {lang === 'en' ? 'Date *' : 'তারিখ *'}
                          </label>
                          <input type="date" value={newDonation.donation_date}
                            max={new Date().toISOString().split('T')[0]}
                            onChange={e => setNewDonation(n => ({ ...n, donation_date: e.target.value }))}
                            className="clay-input w-full px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                            {lang === 'en' ? 'Location' : 'স্থান'}
                          </label>
                          <input type="text" value={newDonation.location}
                            onChange={e => setNewDonation(n => ({ ...n, location: e.target.value }))}
                            placeholder={lang === 'en' ? 'Hospital / blood bank' : 'হাসপাতাল / ব্লাড ব্যাংক'}
                            className="clay-input w-full px-3 py-2 text-sm" />
                        </div>
                      </div>

                      <div>
                        <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'en' ? 'Notes' : 'টীকা'}
                        </label>
                        <input type="text" value={newDonation.notes}
                          onChange={e => setNewDonation(n => ({ ...n, notes: e.target.value }))}
                          placeholder={lang === 'en' ? 'Optional notes' : 'ঐচ্ছিক'}
                          className="clay-input w-full px-3 py-2 text-sm" />
                      </div>

                      {/* ── Patient Info ── */}
                      <div className="flex items-center gap-2 pt-1">
                        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                        <span className="text-xs font-mono uppercase tracking-wider px-2" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'en'
                            ? isManaged ? 'Patient Info (required)' : 'Patient Info (optional)'
                            : isManaged ? 'রোগীর তথ্য (আবশ্যক)' : 'রোগীর তথ্য (ঐচ্ছিক)'}
                        </span>
                        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                      </div>

                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'en'
                          ? isManaged
                            ? 'You arranged blood for a patient. Fill their details — a patient record will be created after admin approval.'
                            : 'Donated for a specific patient? Fill their info — a patient record will be created after admin approval.'
                          : isManaged
                            ? 'আপনি একজন রোগীর জন্য রক্ত ব্যবস্থা করেছেন। তাদের তথ্য পূরণ করুন।'
                            : 'নির্দিষ্ট রোগীর জন্য রক্ত দিয়েছেন? তাদের তথ্য পূরণ করুন।'}
                      </p>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                            {tr(t.profile.patientName, lang)}{isManaged && <span style={{ color: 'var(--red)' }}> *</span>}
                          </label>
                          <input type="text" value={newDonation.patient_name}
                            onChange={e => setNewDonation(n => ({ ...n, patient_name: e.target.value }))}
                            placeholder={lang === 'en' ? 'Patient full name' : 'রোগীর পূর্ণ নাম'}
                            className="clay-input w-full px-3 py-2 text-sm" />
                        </div>
                        <div>
                          <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                            {tr(t.profile.patientContact, lang)}
                          </label>
                          <input type="tel" value={newDonation.patient_contact}
                            onChange={e => setNewDonation(n => ({ ...n, patient_contact: e.target.value }))}
                            placeholder="+880..."
                            className="clay-input w-full px-3 py-2 text-sm" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                            {tr(t.profile.patientBloodGroup, lang)}
                          </label>
                          <select value={newDonation.patient_blood_group}
                            onChange={e => setNewDonation(n => ({ ...n, patient_blood_group: e.target.value }))}
                            className="clay-input w-full px-3 py-2 text-sm">
                            <option value="">— {lang === 'en' ? 'select' : 'নির্বাচন'}</option>
                            {['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(g => (
                              <option key={g} value={g}>{g}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>
                            {tr(t.profile.patientCondition, lang)}
                          </label>
                          <input type="text" value={newDonation.patient_condition}
                            onChange={e => setNewDonation(n => ({ ...n, patient_condition: e.target.value }))}
                            placeholder={lang === 'en' ? 'e.g. Thalassemia' : 'যেমন: থ্যালাসেমিয়া'}
                            className="clay-input w-full px-3 py-2 text-sm" />
                        </div>
                      </div>

                      {/* Points summary note */}
                      <div className="flex items-center gap-1.5 p-2.5 rounded-[10px]"
                        style={{
                          background: isManaged ? 'rgba(168,85,247,0.06)' : 'rgba(230,57,70,0.06)',
                          border: `1px solid ${isManaged ? 'rgba(168,85,247,0.2)' : 'rgba(230,57,70,0.15)'}`,
                        }}>
                        <Clock size={12} style={{ color: 'var(--text-muted)' }} />
                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                          {isManaged
                            ? lang === 'en'
                              ? '+1 management pt · no cooldown · does not affect donation history'
                              : '+১ ম্যানেজমেন্ট পয়েন্ট · কোনো বিরতি নেই · দান ইতিহাসে যোগ হবে না'
                            : lang === 'en'
                              ? '+2 donation pts · 90-day cooldown restarts after admin approval'
                              : '+২ দান পয়েন্ট · অ্যাডমিনের অনুমোদনের পরে ৯০ দিনের বিরতি শুরু হবে'}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button onClick={addDonation} className="clay-btn px-4 py-2 text-xs">
                          {lang === 'en' ? 'Save' : 'সংরক্ষণ করুন'}
                        </button>
                        <button onClick={() => setShowAddDonation(false)} className="clay-btn-outline px-4 py-2 text-xs">
                          {lang === 'en' ? 'Cancel' : 'বাতিল'}
                        </button>
                      </div>
                    </div>
                  )
                })()}

                {donationLog.length === 0 ? (
                  <p className="text-sm text-center py-4" style={{ color: 'var(--text-muted)' }}>
                    {tr(t.profile.noHistory, lang)}
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {(showAllHistory ? donationLog : donationLog.slice(0, 3)).map((entry) => (
                        <div key={entry.id} className="flex items-center gap-3 p-3 rounded-[16px] border"
                          style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
                          <div className="w-8 h-8 rounded-[12px] flex items-center justify-center flex-shrink-0"
                            style={{ background: 'rgba(230,57,70,0.1)' }}>
                            <Droplets size={13} style={{ color: 'var(--red)' }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                              {formatDate(entry.donation_date)}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                              {entry.location && (
                                <span className="text-xs flex items-center gap-0.5" style={{ color: 'var(--text-muted)' }}>
                                  <MapPin size={10} /> {entry.location}
                                </span>
                              )}
                              {entry.notes && <span className="text-xs italic" style={{ color: 'var(--text-muted)' }}>{entry.notes}</span>}
                            </div>
                          </div>
                          {isOwner && (
                            <button onClick={() => deleteDonation(entry.id)}
                              className="p-1.5 rounded-[10px] transition-colors flex-shrink-0"
                              style={{ color: 'var(--text-muted)' }}>
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {donationLog.length > 3 && (
                      <button
                        onClick={() => setShowAllHistory(prev => !prev)}
                        className="w-full mt-2 py-2 text-xs rounded-[14px] border transition-all"
                        style={{
                          color: 'var(--text-muted)',
                          borderColor: 'var(--border)',
                          background: 'transparent',
                        }}>
                        {showAllHistory
                          ? lang === 'en' ? '▲ Show less' : '▲ কম দেখুন'
                          : lang === 'en'
                            ? `▼ Show all ${donationLog.length} donations`
                            : `▼ সব ${donationLog.length}টি রক্তদান দেখুন`
                        }
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer lang={lang} />
      {showShare && (
        <ShareModal
          donorName={donor.name}
          bloodType={donor.blood_type}
          donorId={donor.display_id}
          donationCount={donor.donation_count}
          area={(donor as any).area}
          isAvailable={trulyAvailable}
          onClose={() => setShowShare(false)}
        />
      )}

      {/* ── Edit Profile Modal ─────────────────────────────── */}
      {showEditModal && donor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowEditModal(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="clay-card-static w-full max-w-md p-6 relative z-10 animate-slide-up my-4"
            onClick={e => e.stopPropagation()}>

            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-display text-xl tracking-wide">
                  {lang === 'en' ? 'EDIT PROFILE' : 'প্রোফাইল সম্পাদনা'}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'en'
                    ? 'Changes will be reviewed by admin before going live'
                    : 'পরিবর্তনগুলো প্রকাশের আগে অ্যাডমিন পর্যালোচনা করবেন'}
                </p>
              </div>
              <button onClick={() => setShowEditModal(false)}
                className="p-1.5 rounded-clay text-text-muted hover:text-text-primary transition-colors">
                <X size={18} />
              </button>
            </div>

            {/* Pending warning */}
            {pendingEdit && (
              <div className="mb-4 p-3 rounded-[12px] border"
                style={{ background: 'rgba(234,179,8,0.08)', borderColor: 'rgba(234,179,8,0.25)' }}>
                <p className="text-xs" style={{ color: 'rgb(234,179,8)' }}>
                  ⚠️ {lang === 'en'
                    ? 'You have a pending edit request. Submitting a new one will replace it.'
                    : 'আপনার একটি অপেক্ষারত অনুরোধ আছে। নতুন জমা দিলে সেটি প্রতিস্থাপিত হবে।'}
                </p>
              </div>
            )}

            <div className="space-y-4">
              {/* Profile Picture */}
              <div>
                <CropUpload
                  currentAvatarUrl={donor.picture_url || undefined}
                  onCropped={(blob) => setEditAvatarBlob(blob)}
                />
              </div>

              {/* Name */}
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                  {lang === 'en' ? 'Full Name' : 'পূর্ণ নাম'}
                </label>
                <input type="text" value={editForm.name}
                  onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                  className="clay-input w-full px-4 py-2.5 text-sm" />
              </div>

              {/* Primary Contact */}
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                  {lang === 'en' ? 'Primary Contact' : 'প্রাথমিক যোগাযোগ'}
                </label>
                <input type="tel" value={editForm.contact_1}
                  onChange={e => setEditForm(f => ({ ...f, contact_1: e.target.value }))}
                  className="clay-input w-full px-4 py-2.5 text-sm" />
              </div>

              {/* Contact 2 + 3 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                    {lang === 'en' ? 'Contact 2' : 'যোগাযোগ ২'}
                  </label>
                  <input type="tel" value={editForm.contact_2}
                    onChange={e => setEditForm(f => ({ ...f, contact_2: e.target.value }))}
                    placeholder={lang === 'en' ? 'Optional' : 'ঐচ্ছিক'}
                    className="clay-input w-full px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                    {lang === 'en' ? 'Contact 3' : 'যোগাযোগ ৩'}
                  </label>
                  <input type="tel" value={editForm.contact_3}
                    onChange={e => setEditForm(f => ({ ...f, contact_3: e.target.value }))}
                    placeholder={lang === 'en' ? 'Optional' : 'ঐচ্ছিক'}
                    className="clay-input w-full px-3 py-2.5 text-sm" />
                </div>
              </div>

              {/* Personal Email */}
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                  {lang === 'en' ? 'Personal Email' : 'ব্যক্তিগত ইমেইল'}
                </label>
                <input type="email" value={editForm.contact_email_2}
                  onChange={e => setEditForm(f => ({ ...f, contact_email_2: e.target.value }))}
                  placeholder={lang === 'en' ? 'Optional' : 'ঐচ্ছিক'}
                  className="clay-input w-full px-4 py-2.5 text-sm" />
              </div>

              {/* Area */}
              <div>
                <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                  {lang === 'en' ? 'Local Area / Campus Zone' : 'স্থানীয় এলাকা / ক্যাম্পাস অঞ্চল'}
                </label>
                <input type="text" value={editForm.area}
                  onChange={e => setEditForm(f => ({ ...f, area: e.target.value }))}
                  placeholder={lang === 'en' ? 'e.g. Kaliakair, Gazipur' : 'যেমন: কালিয়াকৈর, গাজীপুর'}
                  className="clay-input w-full px-4 py-2.5 text-sm" />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={submitEdit}
                  disabled={editSubmitting}
                  className="clay-btn flex-1 py-2.5 text-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                  {editSubmitting
                    ? <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        {lang === 'en' ? 'Submitting…' : 'পাঠানো হচ্ছে…'}</>
                    : lang === 'en' ? 'Submit for Review' : 'পর্যালোচনার জন্য পাঠান'
                  }
                </button>
                <button onClick={() => setShowEditModal(false)}
                  className="clay-btn-outline flex-1 py-2.5 text-sm">
                  {lang === 'en' ? 'Cancel' : 'বাতিল'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
