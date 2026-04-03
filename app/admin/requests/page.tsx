'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, BLOOD_GROUPS, BLOOD_GROUP_COLORS, formatDate } from '@/lib/utils'
import { AlertCircle, CheckCircle, XCircle, MessageSquare, Droplets, Clock, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import type { BloodRequest } from '@/types'
import Loader from '@/components/shared/Loader'

const STATUS_STYLES: Record<string, string> = {
  pending:              'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  consulted:            'bg-blue-500/10 text-blue-400 border-blue-500/20',
  blood_managed_pending:'bg-purple-500/10 text-purple-400 border-purple-500/20',
  resolved:             'bg-green-500/10 text-green-400 border-green-500/20',
  closed:               'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
}

const STATUS_LABELS: Record<string, string> = {
  pending:               'Pending',
  consulted:             'Consulted',
  blood_managed_pending: 'Blood Managed — Awaiting Review',
  resolved:              'Resolved',
  closed:                'Closed',
}

export default function AdminRequestsPage() {
  const supabase = createClient()
  const [requests, setRequests]               = useState<BloodRequest[]>([])
  const [loading, setLoading]                 = useState(true)
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null)
  const [modalMode, setModalMode]             = useState<'consult' | 'resolve'>('consult')
  const [adminNote, setAdminNote]             = useState('')
  const [managedByDonorId, setManagedByDonorId] = useState('')
  const [managedByName, setManagedByName]     = useState('')
  const [donorSearch, setDonorSearch]         = useState('')
  const [donorResults, setDonorResults]       = useState<{id:string;name:string;display_id:string;blood_type:string}[]>([])
  const [consultingAdminName, setConsultingAdminName] = useState('')
  const [search, setSearch]                   = useState('')
  const [bloodFilter, setBloodFilter]         = useState('all')

  const fetchRequests = async () => {
    const { data } = await supabase
      .from('blood_requests')
      .select('*')
      .order('created_at', { ascending: false })
    setRequests((data || []) as BloodRequest[])
    setLoading(false)
  }

  useEffect(() => { fetchRequests() }, [])

  // Resolve the logged-in admin's display name once (used when marking consulted)
  useEffect(() => {
    const resolveAdminName = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase
        .from('donors').select('name').eq('user_id', user.id).maybeSingle()
      setConsultingAdminName(data?.name || user.email?.split('@')[0] || 'Admin')
    }
    resolveAdminName()
  }, [])

  // Live donor search (debounced 300ms)
  useEffect(() => {
    if (donorSearch.length < 2) { setDonorResults([]); return }
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from('donors')
        .select('id, name, display_id, blood_type')
        .ilike('name', `%${donorSearch}%`)
        .eq('status', 'active')
        .limit(6)
      setDonorResults(data || [])
    }, 300)
    return () => clearTimeout(timer)
  }, [donorSearch])

  const updateStatus = async (id: string, status: string, notes?: string, donorId?: string) => {
    const update: any = { status }
    if (notes !== undefined) update.admin_notes = notes
    if (status === 'consulted' && consultingAdminName) {
      update.consulted_by_name = consultingAdminName
    }
    if (status === 'resolved') {
      update.blood_managed = true
      if (donorId) update.managed_by_donor_id = donorId
    }
    const { error } = await supabase.from('blood_requests').update(update).eq('id', id)
    if (error) { toast.error('Update failed: ' + error.message); return }
    toast.success(status === 'resolved' ? 'Request resolved ✓' : 'Request updated')
    setSelectedRequest(null)
    setManagedByDonorId('')
    setManagedByName('')
    setDonorSearch('')
    fetchRequests()
  }

  const openModal = async (req: BloodRequest, mode: 'consult' | 'resolve') => {
    setSelectedRequest(req)
    setModalMode(mode)
    setAdminNote('')
    setDonorSearch('')
    setDonorResults([])

    // For blood_managed_pending: the donor already recorded themselves via
    // managed_by_donor_id when they clicked "Blood Managed". Auto-load their name.
    const existingDonorId = (req as any).managed_by_donor_id as string | null
    if (existingDonorId) {
      setManagedByDonorId(existingDonorId)
      const { data } = await supabase
        .from('donors')
        .select('name, display_id, blood_type')
        .eq('id', existingDonorId)
        .single()
      setManagedByName(data ? `${data.name} (${data.display_id} · ${data.blood_type})` : 'Unknown donor')
    } else {
      setManagedByDonorId('')
      setManagedByName('')
    }
  }

  const filteredRequests = requests.filter(r => {
    const matchesSearch = (r.requester_name || '').toLowerCase().includes(search.toLowerCase()) ||
                          (r.blood_group || '').includes(search.toUpperCase()) ||
                          ((r as any).patient_name || '').toLowerCase().includes(search.toLowerCase()) ||
                          ((r as any).hospital_name || '').toLowerCase().includes(search.toLowerCase())
    const matchesBlood = bloodFilter === 'all' || r.blood_group === bloodFilter
    return matchesSearch && matchesBlood
  })

  const pending     = filteredRequests.filter(r => r.status === 'pending')
  const needsReview = filteredRequests.filter(r => (r as any).status === 'blood_managed_pending')
  const consulted   = filteredRequests.filter(r => r.status === 'consulted')
  const others      = filteredRequests.filter(r => !['pending', 'consulted', 'blood_managed_pending'].includes((r as any).status))

  const RequestCard = ({ req }: { req: BloodRequest }) => {
    const status = (req as any).status as string
    return (
      <div className="clay-card-static p-4 animate-list-item">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <span className={cn('blood-badge text-sm font-display flex-shrink-0 mt-0.5', BLOOD_GROUP_COLORS[req.blood_group])}>
              {req.blood_group}
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium text-sm text-text-primary">{req.requester_name}</p>
                {(req as any).urgency === 'critical' && (
                  <span className="px-1.5 py-0.5 rounded text-xs font-mono"
                    style={{ background: 'rgba(230,57,70,0.15)', color: 'var(--red)' }}>⚡ CRITICAL</span>
                )}
                <span className={cn('px-2 py-0.5 rounded-full text-xs border', STATUS_STYLES[status] || STATUS_STYLES.closed)}>
                  {STATUS_LABELS[status] || status}
                </span>
              </div>
              <p className="text-text-muted text-xs">{req.contact_number} · {formatDate(req.created_at)}</p>
              {(req as any).patient_name && (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  👤 {(req as any).patient_name}
                </p>
              )}
              {(req as any).hospital_name && (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  🏥 {(req as any).hospital_name}
                </p>
              )}
              {(req as any).complication && (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  🩺 {(req as any).complication}
                </p>
              )}
              {req.message && (
                <p className="text-text-secondary text-xs italic">"{req.message}"</p>
              )}
              {/* Consulted banner */}
              {status === 'consulted' && (
                <div className="flex items-center gap-1.5 mt-1 px-2 py-1 rounded-[8px] inline-flex"
                  style={{ background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)' }}>
                  <MessageSquare size={10} className="text-blue-400" />
                  <span className="text-xs text-blue-400">
                    Consulted{(req as any).consulted_by_name ? ` by ${(req as any).consulted_by_name}` : ''}
                  </span>
                </div>
              )}
              {/* Blood managed pending banner */}
              {status === 'blood_managed_pending' && (
                <div className="flex items-center gap-1.5 mt-1 px-2 py-1 rounded-[8px] inline-flex"
                  style={{ background: 'rgba(168,85,247,0.1)', border: '1px solid rgba(168,85,247,0.2)' }}>
                  <Droplets size={10} className="text-purple-400" />
                  <span className="text-xs text-purple-400">Donor reported blood managed — awaiting admin review</span>
                </div>
              )}
              {(req as any).admin_notes && (
                <p className="text-blue-400 text-xs mt-0.5">📝 {(req as any).admin_notes}</p>
              )}
              {status === 'resolved' && (req as any).patient_name && (
                <p className="text-xs mt-0.5" style={{ color: '#4ade80' }}>✓ Added to patient registry</p>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {status === 'pending' && (
              <>
                <button onClick={() => openModal(req, 'consult')}
                  className="p-2 rounded-clay bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                  title="Consult">
                  <MessageSquare size={14} />
                </button>
                <button onClick={() => openModal(req, 'resolve')}
                  className="p-2 rounded-clay bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                  title="Mark resolved">
                  <CheckCircle size={14} />
                </button>
                <button onClick={() => updateStatus(req.id, 'closed')}
                  className="p-2 rounded-clay bg-red/10 text-red hover:bg-red/20 transition-colors"
                  title="Close">
                  <XCircle size={14} />
                </button>
              </>
            )}
            {status === 'consulted' && (
              <>
                <button onClick={() => openModal(req, 'resolve')}
                  className="p-2 rounded-clay bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                  title="Mark resolved">
                  <CheckCircle size={14} />
                </button>
                <button onClick={() => updateStatus(req.id, 'closed')}
                  className="p-2 rounded-clay bg-red/10 text-red hover:bg-red/20 transition-colors"
                  title="Close">
                  <XCircle size={14} />
                </button>
              </>
            )}
            {status === 'blood_managed_pending' && (
              <>
                <button onClick={() => openModal(req, 'resolve')}
                  className="p-2 rounded-clay bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
                  title="Confirm & resolve">
                  <CheckCircle size={14} />
                </button>
                <button onClick={() => updateStatus(req.id, 'consulted')}
                  className="p-2 rounded-clay bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                  title="Send back to consulted">
                  <Clock size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  const SectionHeader = ({ icon, title }: { icon: React.ReactNode; title: string }) => (
    <div className="flex items-center gap-2 mb-3">{icon}<h2 className="font-display text-lg">{title}</h2></div>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl tracking-wide">BLOOD REQUESTS</h1>
        <p className="text-text-muted text-sm">{pending.length} pending · {requests.length} total</p>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search requester, patient, hospital, blood type..."
            className="clay-input w-full pl-10 pr-4 py-2.5 text-sm" />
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

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader />
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <div>
              <SectionHeader
                icon={<AlertCircle size={15} className="text-yellow-400" />}
                title={`PENDING (${pending.length})`} />
              <div className="space-y-2">{pending.map(req => <RequestCard key={req.id} req={req} />)}</div>
            </div>
          )}

          {needsReview.length > 0 && (
            <div>
              <SectionHeader
                icon={<Droplets size={15} className="text-purple-400" />}
                title={`BLOOD MANAGED — AWAITING REVIEW (${needsReview.length})`} />
              <div className="space-y-2">{needsReview.map(req => <RequestCard key={req.id} req={req} />)}</div>
            </div>
          )}

          {consulted.length > 0 && (
            <div>
              <SectionHeader
                icon={<MessageSquare size={15} className="text-blue-400" />}
                title={`CONSULTED (${consulted.length})`} />
              <div className="space-y-2">{consulted.map(req => <RequestCard key={req.id} req={req} />)}</div>
            </div>
          )}

          {others.length > 0 && (
            <div>
              <h2 className="font-display text-lg mb-3 text-text-secondary">PREVIOUS REQUESTS</h2>
              <div className="space-y-2">{others.map(req => <RequestCard key={req.id} req={req} />)}</div>
            </div>
          )}

          {requests.length === 0 && (
            <div className="clay-card-static p-12 text-center">
              <AlertCircle size={32} className="text-text-muted mx-auto mb-3 opacity-30" />
              <p className="text-text-muted">No blood requests yet</p>
            </div>
          )}
        </>
      )}

      {/* Consult / Resolve Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelectedRequest(null)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="clay-card-static w-full max-w-sm p-5 relative z-10 animate-slide-up" onClick={e => e.stopPropagation()}>
            {modalMode === 'consult' ? (
              <>
                <h3 className="font-display text-xl mb-1">MARK AS CONSULTED</h3>
                <p className="text-text-muted text-sm mb-4">Add a note about this consultation</p>
                <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)}
                  placeholder="e.g. Called the person, referred to Dr. X..."
                  rows={3} className="clay-input w-full px-3 py-2.5 text-sm resize-none mb-3" />
                <div className="flex gap-2">
                  <button onClick={() => updateStatus(selectedRequest.id, 'consulted', adminNote)}
                    className="clay-btn flex-1 py-2.5 text-sm">Mark Consulted</button>
                  <button onClick={() => setSelectedRequest(null)} className="clay-btn-outline flex-1 py-2.5 text-sm">Cancel</button>
                </div>
              </>
            ) : (
              <>
                <h3 className="font-display text-xl mb-1">MARK AS RESOLVED</h3>
                <p className="text-text-muted text-sm mb-3">Confirm this request is fulfilled</p>

                {/* Blood Managed By
                    blood_managed_pending → donor already set themselves: read-only display
                    pending / consulted direct resolve → optional donor search             */}
                <div className="mb-3">
                  <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1.5">
                    Blood Managed By
                  </label>

                  {(selectedRequest as any).status === 'blood_managed_pending' ? (
                    <div className="flex items-center gap-2.5 p-3 rounded-[12px]"
                      style={{ background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.25)' }}>
                      <Droplets size={14} className="text-purple-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                          {managedByName || 'Loading…'}
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          Reported by this donor · will receive <strong>+1 management point</strong> on confirmation
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {managedByDonorId ? (
                        <div className="flex items-center gap-2 p-2.5 rounded-[10px]"
                          style={{ background: 'rgba(230,57,70,0.08)', border: '1px solid rgba(230,57,70,0.2)' }}>
                          <span className="text-sm font-medium flex-1 truncate" style={{ color: 'var(--text-primary)' }}>
                            {managedByName}
                          </span>
                          <button
                            onClick={() => { setManagedByDonorId(''); setManagedByName(''); setDonorSearch('') }}
                            className="text-xs px-2 py-0.5 rounded flex-shrink-0"
                            style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                            clear
                          </button>
                        </div>
                      ) : (
                        <div className="relative">
                          <input type="text" value={donorSearch}
                            onChange={e => setDonorSearch(e.target.value)}
                            placeholder="Search donor name (optional)…"
                            className="clay-input w-full px-3 py-2.5 text-sm" />
                          {donorResults.length > 0 && (
                            <div className="absolute top-full left-0 right-0 mt-1 rounded-[12px] overflow-hidden z-10 shadow-lg"
                              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                              {donorResults.map(d => (
                                <button key={d.id}
                                  onClick={() => {
                                    setManagedByDonorId(d.id)
                                    setManagedByName(`${d.name} (${d.display_id})`)
                                    setDonorSearch('')
                                    setDonorResults([])
                                  }}
                                  className="w-full text-left px-3 py-2 text-sm hover:bg-card-hover flex items-center gap-2">
                                  <span style={{ color: 'var(--text-primary)' }}>{d.name}</span>
                                  <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>
                                    {d.display_id} · {d.blood_type}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                        If set, this donor will receive +1 management point automatically.
                      </p>
                    </>
                  )}
                </div>

                <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)}
                  placeholder="e.g. Blood provided, patient recovering well…"
                  rows={2} className="clay-input w-full px-3 py-2.5 text-sm resize-none mb-3" />

                {(selectedRequest as any).patient_name && (
                  <div className="flex items-center gap-2 p-2.5 rounded-[10px] mb-3"
                    style={{ background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.2)' }}>
                    <CheckCircle size={13} className="text-green-400 flex-shrink-0" />
                    <p className="text-xs" style={{ color: '#4ade80' }}>
                      Patient "{(selectedRequest as any).patient_name}" will be added to registry
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => updateStatus(
                      selectedRequest.id,
                      'resolved',
                      adminNote || undefined,
                      managedByDonorId || undefined
                    )}
                    className="clay-btn flex-1 py-2.5 text-sm">
                    Confirm Resolved
                  </button>
                  <button onClick={() => setSelectedRequest(null)}
                    className="clay-btn-outline flex-1 py-2.5 text-sm">Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
