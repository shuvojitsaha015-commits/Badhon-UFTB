'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, BLOOD_GROUPS, BLOOD_GROUP_COLORS, formatDate, isDonorAvailable } from '@/lib/utils'
import { Search, CheckCircle, XCircle, Trash2, Edit2, Download, CheckSquare, Square } from 'lucide-react'
import toast from 'react-hot-toast'
import type { Donor } from '@/types'
import Loader from '@/components/shared/Loader'
import CropUpload from '@/components/shared/CropUpload'
import { useInfiniteScroll, ScrollSentinel } from '@/hooks/useInfiniteScroll'

type StatusFilter = 'all' | 'pending' | 'active' | 'suspended'

function exportToCSV(donors: Donor[]) {
  const headers = ['Donor ID','Name','Blood Type','Email','Contact 1','Contact 2','Contact 3','Donation Count','Last Donation','Status','Registered']
  const rows = donors.map(d => [
    d.display_id, d.name, d.blood_type, d.email,
    d.contact_1, d.contact_2 || '', d.contact_3 || '',
    d.donation_count, d.latest_donation_date || '',
    d.status, new Date(d.created_at).toLocaleDateString()
  ])
  const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `badhon-uftb-donors-${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
  toast.success('CSV downloaded!')
}

export default function AdminDonorsPage() {
  const supabase = createClient()
  const [donors, setDonors] = useState<Donor[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [bloodFilter, setBloodFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editingDonor, setEditingDonor] = useState<Donor | null>(null)
  const [editForm, setEditForm] = useState<Partial<Donor>>({})
  const [editImageFile, setEditImageFile] = useState<File | null>(null)
  const [editImagePreview, setEditImagePreview] = useState<string | null>(null)
  const [bulkLoading, setBulkLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'donors' | 'donations' | 'edits'>('donors')
  const [pendingDonations, setPendingDonations] = useState<any[]>([])
  const [profileEdits, setProfileEdits] = useState<any[]>([])
  const [editsLoading, setEditsLoading] = useState(false)
  const [donationsLoading, setDonationsLoading] = useState(false)

  const fetchPendingDonations = useCallback(async () => {
    setDonationsLoading(true)
    const { data } = await supabase
      .from('pending_donations')
      .select('*, donors(name, display_id, blood_type)')
      .eq('status', 'pending')
      .order('submitted_at', { ascending: false })
    setPendingDonations(data || [])
    setDonationsLoading(false)
  }, [])

  const fetchProfileEdits = useCallback(async () => {
    setEditsLoading(true)
    const { data } = await supabase
      .from('donor_profile_edits')
      .select('*, donors(name, display_id, blood_type, picture_url)')
      .eq('status', 'pending')
      .order('submitted_at', { ascending: false })
    setProfileEdits(data || [])
    setEditsLoading(false)
  }, [])

  useEffect(() => { fetchProfileEdits() }, [fetchProfileEdits])

  const approveDonation = async (entry: any) => {
    const { data: { user } } = await supabase.auth.getUser()

    // Donor explicitly chose the entry type via the toggle in their profile.
    // 'donated'  → direct blood donation → donation_history + +2 pts + 90-day cooldown
    // 'managed'  → arranged blood only   → management_point +1, no donation_history
    // Default to 'donated' for legacy entries that predate the toggle.
    const isManaged = entry.entry_type === 'managed'
    const hasPatient = !!(entry.patient_name?.trim())

    if (!isManaged) {
      // ── PATH A: Direct donation ──────────────────────────────────────────
      // DB trigger `auto_unavailable_after_donation` fires on INSERT and handles:
      //   donation_count +1, donation_point +2, latest_donation_date, is_available=false
      const { error: histErr } = await supabase.from('donation_history').insert({
        donor_id:      entry.donor_id,
        donation_date: entry.donation_date,
        location:      entry.location || null,
        notes:         entry.notes    || null,
      })
      if (histErr) { toast.error('Failed to record donation: ' + histErr.message); return }

      await supabase.from('pending_donations')
        .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: user?.id })
        .eq('id', entry.id)

      if (hasPatient) {
        const { generatePatientId } = await import('@/lib/utils')
        await supabase.from('patients').insert({
          display_id:          generatePatientId(),
          name:                entry.patient_name.trim(),
          blood_group:         entry.patient_blood_group || entry.donors?.blood_type || 'O+',
          contact_number:      entry.patient_contact?.trim() || '',
          hospital_name:       entry.location?.trim() || 'Unknown',
          condition:           entry.patient_condition?.trim() || null,
          created_by:          user?.id,
          managed_by:          user?.id,
          managed_by_donor_id: entry.donor_id,
          donor_relationship:  'donated',
        })
        toast.success(
          `✅ Donation approved · ${entry.donors?.name} · +2 pts · Patient "${entry.patient_name}" added (donated)`,
          { duration: 5000 }
        )
      } else {
        toast.success(`✅ Donation approved · ${entry.donors?.name} · +2 pts`)
      }

    } else {
      // ── PATH B: Blood management only ───────────────────────────────────
      // Donor arranged blood but did NOT personally donate.
      // No donation_history. No change to donation count, last date, or availability.
      // Increment management_point +1 only.
      const { data: cur } = await supabase
        .from('donors').select('management_point').eq('id', entry.donor_id).single()
      const { error: mgmtErr } = await supabase.from('donors')
        .update({ management_point: (cur?.management_point || 0) + 1 })
        .eq('id', entry.donor_id)
      if (mgmtErr) { toast.error('Failed: ' + mgmtErr.message); return }

      await supabase.from('pending_donations')
        .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: user?.id })
        .eq('id', entry.id)

      if (hasPatient) {
        const { generatePatientId } = await import('@/lib/utils')
        await supabase.from('patients').insert({
          display_id:          generatePatientId(),
          name:                entry.patient_name.trim(),
          blood_group:         entry.patient_blood_group || 'O+',
          contact_number:      entry.patient_contact?.trim() || '',
          hospital_name:       entry.location?.trim() || 'Unknown',
          condition:           entry.patient_condition?.trim() || null,
          created_by:          user?.id,
          managed_by:          user?.id,
          managed_by_donor_id: entry.donor_id,
          donor_relationship:  'managed',
        })
      }
      toast.success(
        `✅ Approved · ${entry.donors?.name} arranged blood${hasPatient ? ` for "${entry.patient_name}"` : ''} · +1 mgmt pt`,
        { duration: 5000 }
      )
    }
    fetchPendingDonations()
  }

  const rejectDonation = async (entry: any) => {
    await supabase.from('pending_donations')
      .update({ status: 'rejected', reviewed_at: new Date().toISOString() })
      .eq('id', entry.id)
    toast.success('Donation entry rejected.')
    fetchPendingDonations()
  }

  const approveProfileEdit = async (edit: any) => {
    try {
      const changes = edit.changes || {}
      const updatePayload: Record<string, any> = {}

      // Apply text field changes
      const textFields = ['name','contact_1','contact_2','contact_3','contact_email_2','area']
      for (const f of textFields) {
        if (f in changes) updatePayload[f] = changes[f]
      }

      // Handle picture replacement
      if (edit.new_picture_path) {
        // Get donor's current data
        const { data: donorRow, error: fetchErr } = await supabase
          .from('donors').select('picture_url, user_id').eq('id', edit.donor_id).single()
        if (fetchErr) throw new Error('Could not fetch donor: ' + fetchErr.message)

        if (donorRow?.user_id) {
          // Delete old picture if exists
          if (donorRow.picture_url) {
            const marker = '/donor-pictures/'
            const idx = donorRow.picture_url.indexOf(marker)
            if (idx !== -1) {
              const oldPath = decodeURIComponent(donorRow.picture_url.slice(idx + marker.length).split('?')[0])
              await supabase.storage.from('donor-pictures').remove([oldPath])
              // Ignore remove errors — old file may already be gone
            }
          }

          // Copy from temp edits/ path to permanent path
          const ext = edit.new_picture_path.split('.').pop()
          const newPath = `${donorRow.user_id}/avatar.${ext}`
          const { error: copyErr } = await supabase.storage
            .from('donor-pictures')
            .copy(edit.new_picture_path, newPath)
          if (copyErr) throw new Error('Picture copy failed: ' + copyErr.message)

          // Clean up the temp file
          await supabase.storage.from('donor-pictures').remove([edit.new_picture_path])

          const { data: urlData } = supabase.storage.from('donor-pictures').getPublicUrl(newPath)
          updatePayload.picture_url = urlData.publicUrl
        }
      }

      // Apply all changes to donors table
      if (Object.keys(updatePayload).length > 0) {
        const { error: donorErr } = await supabase
          .from('donors').update(updatePayload).eq('id', edit.donor_id)
        if (donorErr) throw new Error('Donor update failed: ' + donorErr.message)
      }

      // Mark edit as approved — uses admin ALL policy + requires GRANT UPDATE
      const { data: { user } } = await supabase.auth.getUser()
      const { error: editErr } = await supabase
        .from('donor_profile_edits')
        .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: user?.id })
        .eq('id', edit.id)
      if (editErr) throw new Error('Could not mark edit as approved: ' + editErr.message)

      toast.success(`✅ Profile edit approved for ${edit.donors?.name}`)
      fetchProfileEdits()
      fetchDonors()
    } catch (err: any) {
      toast.error('Approval failed: ' + err.message)
    }
  }

  const rejectProfileEdit = async (edit: any) => {
    // Remove pending picture if uploaded
    if (edit.new_picture_path) {
      await supabase.storage.from('donor-pictures').remove([edit.new_picture_path])
    }
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('donor_profile_edits').update({
      status: 'rejected',
      reviewed_at: new Date().toISOString(),
      reviewed_by: user?.id,
    }).eq('id', edit.id)
    toast.success('Edit request rejected.')
    fetchProfileEdits()
  }

  const fetchDonors = useCallback(async () => {
    let query = supabase.from('donors').select('*').order('created_at', { ascending: false })
    if (statusFilter !== 'all') query = query.eq('status', statusFilter)
    const { data } = await query
    setDonors((data || []) as Donor[])
    setLoading(false)
  }, [statusFilter])

  useEffect(() => { fetchDonors() }, [fetchDonors])
  useEffect(() => { fetchPendingDonations() }, [fetchPendingDonations])

  const filtered = donors.filter(d => {
    const matchesSearch = d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.display_id.toLowerCase().includes(search.toLowerCase()) ||
      d.blood_type.includes(search.toUpperCase())
    const matchesBlood = bloodFilter === 'all' || d.blood_type === bloodFilter
    return matchesSearch && matchesBlood
  })

  const { items: visibleDonors, hasMore, sentinelRef } = useInfiniteScroll(filtered, { pageSize: 20 })

  const pendingFiltered = filtered.filter(d => d.status === 'pending')

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(filtered.map(d => d.id)))
    }
  }

  const bulkApprove = async () => {
    if (selected.size === 0) { toast.error('Select donors first'); return }
    setBulkLoading(true)
    const ids = Array.from(selected)
    const { error } = await supabase.from('donors').update({ status: 'active' }).in('id', ids)
    setBulkLoading(false)
    if (error) { toast.error('Bulk approve failed'); return }
    toast.success(`${ids.length} donor(s) approved!`)
    setSelected(new Set())
    fetchDonors()
  }

  const updateStatus = async (id: string, status: 'active' | 'suspended') => {
    const { error } = await supabase.from('donors').update({ status }).eq('id', id)
    if (error) { toast.error('Failed'); return }
    toast.success(`Donor ${status === 'active' ? 'approved' : 'suspended'}`)
    fetchDonors()
  }

  const deleteDonor = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? Cannot be undone.`)) return
    await supabase.from('donors').delete().eq('id', id)
    toast.success('Deleted')
    fetchDonors()
  }

  const openEdit = (donor: Donor) => {
    setEditingDonor(donor)
    setEditForm({ name: donor.name, blood_type: donor.blood_type, contact_1: donor.contact_1, contact_2: donor.contact_2, contact_3: donor.contact_3, latest_donation_date: donor.latest_donation_date, donation_count: donor.donation_count })
    setEditImageFile(null)
    setEditImagePreview(donor.picture_url || null)
  }

  const saveEdit = async () => {
    if (!editingDonor) return
    let picture_url = editingDonor.picture_url

    // Upload new image if selected — overwrites previous
    if (editImageFile) {
      const ext = editImageFile.name.split('.').pop()
      const path = `${editingDonor.user_id}/avatar.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('donor-pictures')
        .upload(path, editImageFile, { upsert: true })
      if (uploadError) {
        toast.error('Image upload failed: ' + uploadError.message)
        return
      }
      const { data: urlData } = supabase.storage.from('donor-pictures').getPublicUrl(path)
      picture_url = urlData.publicUrl
    }

    const { error } = await supabase.from('donors')
      .update({ ...editForm, picture_url })
      .eq('id', editingDonor.id)
    if (error) { toast.error('Update failed: ' + error.message); return }
    toast.success('Updated!')
    setEditingDonor(null)
    setEditImageFile(null)
    setEditImagePreview(null)
    fetchDonors()
  }

  const statusBadge = (status: string) => {
    const styles: Record<string, { bg: string; color: string }> = {
      active: { bg: 'rgba(34,197,94,0.1)', color: '#4ade80' },
      pending: { bg: 'rgba(234,179,8,0.1)', color: '#facc15' },
      suspended: { bg: 'rgba(230,57,70,0.1)', color: 'var(--red)' },
    }
    const s = styles[status] || { bg: 'var(--card)', color: 'var(--text-muted)' }
    return (
      <span className="px-2 py-0.5 rounded-full text-xs border capitalize"
        style={{ background: s.bg, color: s.color, borderColor: s.bg }}>
        {status}
      </span>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl tracking-wide" style={{ color: 'var(--text-primary)' }}>MANAGE DONORS</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{filtered.length} donors</p>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <button onClick={bulkApprove} disabled={bulkLoading}
              className="clay-btn px-4 py-2 text-sm flex items-center gap-1.5 disabled:opacity-60">
              <CheckCircle size={14} />
              {bulkLoading ? 'Approving...' : `Approve ${selected.size} Selected`}
            </button>
          )}
          <button onClick={() => exportToCSV(filtered)}
            className="clay-btn-outline px-4 py-2 text-sm flex items-center gap-1.5">
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-clay" style={{ background: 'var(--card)' }}>
        {[
          { key: 'donors',    label: 'Donors' },
          { key: 'donations', label: `Donation Reviews${pendingDonations.length > 0 ? ` (${pendingDonations.length})` : ''}` },
          { key: 'edits',     label: `Profile Edits${profileEdits.length > 0 ? ` (${profileEdits.length})` : ''}` },
        ].map(tab => (
          <button key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className="flex-1 py-2 px-3 rounded-[10px] text-xs font-medium transition-all"
            style={{
              background: activeTab === tab.key ? 'var(--red)' : 'transparent',
              color: activeTab === tab.key ? 'white' : 'var(--text-muted)',
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Pending Donations Review Tab */}
      {activeTab === 'donations' && (
        <div className="space-y-3">
          {donationsLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--red)' }} />
            </div>
          ) : pendingDonations.length === 0 ? (
            <div className="clay-card-static p-12 text-center">
              <CheckCircle size={32} className="mx-auto mb-3 opacity-30" style={{ color: '#4ade80' }} />
              <p style={{ color: 'var(--text-muted)' }}>No pending donation reviews</p>
            </div>
          ) : pendingDonations.map(entry => (
            <div key={entry.id} className="clay-card-static p-4 flex items-start justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{entry.donors?.name}</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full"
                    style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)' }}>
                    {entry.donors?.blood_type}
                  </span>
                  <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{entry.donors?.display_id}</span>
                </div>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  📅 {new Date(entry.donation_date).toLocaleDateString()}
                  {entry.location && <> · 📍 {entry.location}</>}
                </p>
                {entry.notes && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{entry.notes}</p>}

                {/* Entry type badge */}
                {entry.entry_type === 'managed' ? (
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[8px] mt-1"
                    style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.2)' }}>
                    <span className="text-xs font-semibold" style={{ color: 'rgb(192,132,252)' }}>
                      🤝 Blood Arranged
                    </span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[8px] mt-1"
                    style={{ background: 'rgba(230,57,70,0.07)', border: '1px solid rgba(230,57,70,0.15)' }}>
                    <span className="text-xs font-semibold" style={{ color: 'var(--red)' }}>
                      🩸 Donation
                    </span>
                  </div>
                )}

                {entry.patient_name && (
                  <div className="mt-1.5 p-2 rounded-[8px] space-y-0.5"
                    style={{
                      background: entry.entry_type === 'managed' ? 'rgba(168,85,247,0.06)' : 'rgba(230,57,70,0.06)',
                      border: `1px solid ${entry.entry_type === 'managed' ? 'rgba(168,85,247,0.15)' : 'rgba(230,57,70,0.12)'}`,
                    }}>
                    <p className="text-xs font-medium" style={{ color: entry.entry_type === 'managed' ? 'rgb(192,132,252)' : 'var(--red)' }}>
                      👤 {entry.patient_name}
                      {entry.patient_blood_group && ` · ${entry.patient_blood_group}`}
                    </p>
                    {entry.patient_condition && <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{entry.patient_condition}</p>}
                    {entry.patient_contact && <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{entry.patient_contact}</p>}
                    <p className="text-xs opacity-60" style={{ color: 'var(--text-muted)' }}>
                      Patient record will be created after approval
                    </p>
                  </div>
                )}
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Submitted {new Date(entry.submitted_at).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => approveDonation(entry)}
                  className="clay-btn px-3 py-1.5 text-xs flex items-center gap-1">
                  <CheckCircle size={12} /> Approve
                </button>
                <button onClick={() => rejectDonation(entry)}
                  className="clay-btn-outline px-3 py-1.5 text-xs flex items-center gap-1"
                  style={{ color: 'var(--red)', borderColor: 'rgba(230,57,70,0.3)' }}>
                  <XCircle size={12} /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Profile Edits Review Tab ─────────────────────────── */}
      {activeTab === 'edits' && (
        <div className="space-y-3">
          {editsLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--red)' }} />
            </div>
          ) : profileEdits.length === 0 ? (
            <div className="clay-card-static p-12 text-center">
              <CheckCircle size={32} className="mx-auto mb-3 opacity-30" style={{ color: '#4ade80' }} />
              <p style={{ color: 'var(--text-muted)' }}>No pending profile edits</p>
            </div>
          ) : profileEdits.map(edit => {
            const changes = edit.changes || {}
            const changeKeys = Object.keys(changes).filter(k => k !== 'picture')
            const hasPicture = !!edit.new_picture_path
            return (
              <div key={edit.id} className="clay-card-static p-4 space-y-3">
                {/* Donor header */}
                <div className="flex items-center gap-2 flex-wrap">
                  {edit.donors?.picture_url && (
                    <img src={edit.donors.picture_url} alt={edit.donors.name}
                      className="w-8 h-8 rounded-full object-cover" />
                  )}
                  <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                    {edit.donors?.name}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded-full"
                    style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)' }}>
                    {edit.donors?.blood_type}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {edit.donors?.display_id}
                  </span>
                  <span className="ml-auto text-xs" style={{ color: 'var(--text-muted)' }}>
                    {new Date(edit.submitted_at).toLocaleString()}
                  </span>
                </div>

                {/* Changes summary */}
                <div className="rounded-[12px] p-3 space-y-1.5"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  {hasPicture && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono uppercase" style={{ color: 'var(--text-muted)' }}>Photo</span>
                      <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>New profile picture uploaded</span>
                    </div>
                  )}
                  {changeKeys.map(k => (
                    <div key={k} className="flex items-start gap-2">
                      <span className="text-xs font-mono uppercase flex-shrink-0 w-28" style={{ color: 'var(--text-muted)' }}>
                        {k.replace(/_/g, ' ')}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {changes[k] || <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>cleared</span>}
                      </span>
                    </div>
                  ))}
                  {changeKeys.length === 0 && !hasPicture && (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No field changes recorded.</p>
                  )}
                </div>

                <div className="flex gap-2">
                  <button onClick={() => approveProfileEdit(edit)}
                    className="clay-btn px-4 py-1.5 text-xs flex items-center gap-1.5">
                    <CheckCircle size={12} /> Approve & Apply
                  </button>
                  <button onClick={() => rejectProfileEdit(edit)}
                    className="clay-btn-outline px-4 py-1.5 text-xs flex items-center gap-1.5"
                    style={{ color: 'var(--red)', borderColor: 'rgba(230,57,70,0.3)' }}>
                    <XCircle size={12} /> Reject
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {activeTab === 'donors' && (<>
      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search name, ID, blood type..."
              className="clay-input w-full pl-10 pr-4 py-2.5 text-sm" />
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {(['all', 'pending', 'active', 'suspended'] as StatusFilter[]).map(s => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className="px-3 py-2.5 rounded-[16px] text-xs font-medium capitalize transition-all border"
                style={{
                  background: statusFilter === s ? 'rgba(230,57,70,0.15)' : 'var(--card)',
                  color: statusFilter === s ? 'var(--red-light)' : 'var(--text-muted)',
                  borderColor: statusFilter === s ? 'rgba(230,57,70,0.3)' : 'var(--border)',
                }}>
                {s} {s === 'pending' && pendingFiltered.length > 0 && `(${pendingFiltered.length})`}
              </button>
            ))}
          </div>
        </div>

        {/* Blood Group Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
          <button onClick={() => setBloodFilter('all')}
            className={cn('blood-badge text-xs font-display flex-shrink-0 transition-all duration-150', 
              bloodFilter === 'all' ? 'bg-red/10 text-red border-red/30 scale-105' : 'bg-card text-text-muted border-border'
            )}>
            ALL BLOOD
          </button>
          {BLOOD_GROUPS.map(bg => (
            <button key={bg} onClick={() => setBloodFilter(bg)}
              className={cn('blood-badge text-xs font-display flex-shrink-0 transition-all duration-150',
                bloodFilter === bg ? `${BLOOD_GROUP_COLORS[bg as keyof typeof BLOOD_GROUP_COLORS]} scale-105` : 'bg-card text-text-muted border-border'
              )}>
              {bg}
            </button>
          ))}
        </div>
      </div>

      {/* Select all row */}
      {filtered.length > 0 && (
        <div className="flex items-center gap-2">
          <button onClick={toggleSelectAll} className="flex items-center gap-1.5 text-xs transition-colors"
            style={{ color: 'var(--text-muted)' }}>
            {selected.size === filtered.length ? <CheckSquare size={14} style={{ color: 'var(--red)' }} /> : <Square size={14} />}
            {selected.size === filtered.length ? 'Deselect all' : 'Select all'}
          </button>
          {selected.size > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)' }}>
              {selected.size} selected
            </span>
          )}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader />
        </div>
      ) : filtered.length === 0 ? (
        <div className="clay-card-static p-12 text-center">
          <p style={{ color: 'var(--text-muted)' }}>No donors found</p>
        </div>
      ) : (
        <>
        <div className="space-y-2">
          {visibleDonors.map((donor, i) => (
            <div key={donor.id} className="clay-card-static p-4 animate-list-item"
              style={{ animationDelay: `${i * 40}ms`, borderColor: selected.has(donor.id) ? 'rgba(230,57,70,0.4)' : 'var(--border)', background: selected.has(donor.id) ? 'rgba(230,57,70,0.04)' : 'var(--card)' }}>
              <div className="flex items-center gap-3 flex-wrap">
                {/* Checkbox */}
                <button onClick={() => toggleSelect(donor.id)} className="flex-shrink-0">
                  {selected.has(donor.id)
                    ? <CheckSquare size={16} style={{ color: 'var(--red)' }} />
                    : <Square size={16} style={{ color: 'var(--text-muted)' }} />
                  }
                </button>

                {/* Avatar */}
                <div className="w-10 h-10 rounded-[12px] flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgba(230,57,70,0.1)' }}>
                  {donor.picture_url
                    ? <img src={donor.picture_url} alt={donor.name} className="w-full h-full rounded-[12px] object-cover" />
                    : <span className="font-display text-lg" style={{ color: 'var(--red)' }}>{donor.name.charAt(0)}</span>
                  }
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{donor.name}</p>
                    <span className={cn('blood-badge text-xs', BLOOD_GROUP_COLORS[donor.blood_type])}>{donor.blood_type}</span>
                    {statusBadge(donor.status)}
                    {isDonorAvailable(donor.latest_donation_date) && donor.status === 'active' && (
                      <span className="px-2 py-0.5 rounded-full text-xs border"
                        style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80', borderColor: 'rgba(34,197,94,0.2)' }}>
                        available
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{donor.display_id}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{donor.contact_1}</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{donor.donation_count} donations</p>
                    {donor.latest_donation_date && (
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Last: {formatDate(donor.latest_donation_date)}</p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {donor.status === 'pending' && (
                    <button onClick={() => updateStatus(donor.id, 'active')}
                      className="p-2 rounded-[12px] transition-colors"
                      style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80' }} title="Approve">
                      <CheckCircle size={15} />
                    </button>
                  )}
                  {donor.status === 'active' && (
                    <button onClick={() => updateStatus(donor.id, 'suspended')}
                      className="p-2 rounded-[12px] transition-colors"
                      style={{ background: 'rgba(234,179,8,0.1)', color: '#facc15' }} title="Suspend">
                      <XCircle size={15} />
                    </button>
                  )}
                  {donor.status === 'suspended' && (
                    <button onClick={() => updateStatus(donor.id, 'active')}
                      className="p-2 rounded-[12px] transition-colors"
                      style={{ background: 'rgba(34,197,94,0.1)', color: '#4ade80' }} title="Reactivate">
                      <CheckCircle size={15} />
                    </button>
                  )}
                  <button onClick={() => openEdit(donor)}
                    className="p-2 rounded-[12px] transition-colors"
                    style={{ background: 'var(--card)', color: 'var(--text-muted)' }} title="Edit">
                    <Edit2 size={15} />
                  </button>
                  <button onClick={() => deleteDonor(donor.id, donor.name)}
                    className="p-2 rounded-[12px] transition-colors"
                    style={{ background: 'rgba(230,57,70,0.1)', color: 'var(--red)' }} title="Delete">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <ScrollSentinel sentinelRef={sentinelRef} hasMore={hasMore} />
        </>
      )}

      {/* Edit Modal */}
      {editingDonor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setEditingDonor(null)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="clay-card-static w-full max-w-md p-6 relative z-10 animate-slide-up max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h3 className="font-display text-xl mb-5" style={{ color: 'var(--text-primary)' }}>EDIT DONOR</h3>
            <div className="space-y-4">
              {/* Photo Upload with Crop */}
              <CropUpload
                currentAvatarUrl={editingDonor?.picture_url || undefined}
                onCropped={(blob) => {
                  if (blob) {
                    const file = new File([blob], 'avatar.webp', { type: 'image/webp' })
                    setEditImageFile(file)
                    setEditImagePreview(URL.createObjectURL(blob))
                  } else {
                    setEditImageFile(null)
                    setEditImagePreview(null)
                  }
                }}
              />
              {[
                { key: 'name', label: 'Name', type: 'text' },
                { key: 'contact_1', label: 'Contact 1 (Phone)', type: 'tel' },
                { key: 'contact_2', label: 'Contact 2 (Phone)', type: 'tel' },
                { key: 'contact_3', label: 'Contact 3 (Phone)', type: 'tel' },
                { key: 'contact_email_2', label: 'Personal Email', type: 'email' },
                { key: 'area', label: 'Local Area / Campus Zone', type: 'text' },
                { key: 'latest_donation_date', label: 'Last Donation Date', type: 'date' },
                { key: 'donation_count', label: 'Donation Count', type: 'number' },
              ].map(field => (
                <div key={field.key}>
                  <label className="text-xs font-mono uppercase tracking-wider block mb-1" style={{ color: 'var(--text-muted)' }}>{field.label}</label>
                  <input type={field.type} value={(editForm as any)[field.key] || ''}
                    onChange={e => setEditForm(f => ({ ...f, [field.key]: field.type === 'number' ? parseInt(e.target.value) : e.target.value }))}
                    className="clay-input w-full px-3 py-2.5 text-sm" />
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={saveEdit} className="clay-btn flex-1 py-2.5 text-sm">Save Changes</button>
              <button onClick={() => setEditingDonor(null)} className="clay-btn-outline flex-1 py-2.5 text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}
      </>)}
    </div>
  )
}
