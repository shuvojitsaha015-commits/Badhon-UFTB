'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, BLOOD_GROUPS, BLOOD_GROUP_COLORS, generatePatientId, formatDate } from '@/lib/utils'
import { UserPlus, Trash2, Search, User, Download } from 'lucide-react'
import toast from 'react-hot-toast'
import type { Patient } from '@/types'
import Loader from '@/components/shared/Loader'
import { useInfiniteScroll, ScrollSentinel } from '@/hooks/useInfiniteScroll'

interface PatientRow extends Patient {
  condition?: string
  managed_by?: string          // UUID of admin who resolved the request
  managed_by_name?: string     // resolved from donors join (done client-side)
}

function exportPatientsCSV(patients: PatientRow[]) {
  const header = 'Patient ID,Name,Blood Group,Contact,Hospital,Condition,Donor,Relationship,Registered'
  const rows = patients.map(p => [
    `"${(p as any).display_id || ''}"`,
    `"${p.name}"`,
    `"${p.blood_group}"`,
    `"${p.contact_number}"`,
    `"${p.hospital_name}"`,
    `"${(p as any).condition || ''}"`,
    `"${p.managed_by_name || ''}"`,
    `"${(p as any).donor_relationship || ''}"`,
    `"${new Date(p.created_at).toLocaleDateString()}"`,
  ].join(','))
  const csv = [header, ...rows].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = `badhon-patients-${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function AdminPatientsPage() {
  const supabase = createClient()
  const [patients, setPatients]   = useState<PatientRow[]>([])
  const [loading, setLoading]     = useState(true)
  const [search, setSearch]       = useState('')
  const [bloodFilter, setBloodFilter] = useState('all')
  const [showForm, setShowForm]   = useState(false)
  const [form, setForm] = useState({
    name: '', blood_group: '', contact_number: '', hospital_name: '', condition: '',
    managed_by_donor_id: '', managed_by_donor_name: '',
  })
  const [donorSearch, setDonorSearch]   = useState('')
  const [donorResults, setDonorResults] = useState<{id:string;name:string;display_id:string}[]>([])

  // Debounced donor search
  useEffect(() => {
    if (donorSearch.length < 2) { setDonorResults([]); return }
    const timer = setTimeout(async () => {
      const { data } = await supabase.from('donors')
        .select('id, name, display_id')
        .ilike('name', `%${donorSearch}%`)
        .eq('status', 'active')
        .limit(6)
      setDonorResults(data || [])
    }, 300)
    return () => clearTimeout(timer)
  }, [donorSearch])

  const fetchPatients = async () => {
    const { data: pData } = await supabase
      .from('patients')
      .select('*')
      .order('created_at', { ascending: false })

    if (!pData) { setLoading(false); return }

    // Resolve managed_by UUIDs → donor names in a single batch query
    const managerIds = [...new Set(
      pData.filter((p: any) => p.managed_by).map((p: any) => p.managed_by as string)
    )]
    let nameMap: Record<string, string> = {}
    if (managerIds.length > 0) {
      const { data: donorNames } = await supabase
        .from('donors')
        .select('user_id, name, id, display_id')
        .in('user_id', managerIds)
      ;(donorNames || []).forEach((d: any) => { nameMap[d.user_id] = d.name })
    }

    // Also resolve managed_by_donor_id (UUID of donors.id)
    const donorIds = [...new Set(
      pData.filter((p: any) => p.managed_by_donor_id).map((p: any) => p.managed_by_donor_id as string)
    )]
    let donorIdMap: Record<string, string> = {}
    if (donorIds.length > 0) {
      const { data: dRows } = await supabase
        .from('donors')
        .select('id, name, display_id')
        .in('id', donorIds)
      ;(dRows || []).forEach((d: any) => { donorIdMap[d.id] = `${d.name} (${d.display_id})` })
    }

    setPatients(pData.map((p: any) => ({
      ...p,
      managed_by_name: p.managed_by_donor_id
        ? (donorIdMap[p.managed_by_donor_id] || (p.managed_by ? (nameMap[p.managed_by] || 'Admin') : undefined))
        : (p.managed_by ? (nameMap[p.managed_by] || 'Admin') : undefined),
    })))
    setLoading(false)
  }

  useEffect(() => { fetchPatients() }, [])

  const filtered = patients.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
                          p.blood_group.includes(search.toUpperCase()) ||
                          p.hospital_name.toLowerCase().includes(search.toLowerCase())
    const matchesBlood = bloodFilter === 'all' || p.blood_group === bloodFilter
    return matchesSearch && matchesBlood
  })

  const { items: visiblePatients, hasMore, sentinelRef } = useInfiniteScroll(filtered, { pageSize: 20 })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.blood_group) { toast.error('Select blood group'); return }
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from('patients').insert({
      display_id: generatePatientId(),
      name: form.name,
      blood_group: form.blood_group,
      contact_number: form.contact_number,
      hospital_name: form.hospital_name,
      condition: form.condition || null,
      created_by: user?.id,
      managed_by: user?.id,
      managed_by_donor_id: form.managed_by_donor_id || null,
    })
    if (error) { toast.error('Failed to add patient'); return }
    toast.success('Patient added')
    setForm({ name: '', blood_group: '', contact_number: '', hospital_name: '', condition: '', managed_by_donor_id: '', managed_by_donor_name: '' })
    setDonorSearch('')
    setShowForm(false)
    fetchPatients()
  }

  const deletePatient = async (id: string, name: string) => {
    if (!confirm(`Delete patient record for "${name}"?`)) return
    await supabase.from('patients').delete().eq('id', id)
    toast.success('Patient deleted')
    fetchPatients()
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-3xl tracking-wide">PATIENTS</h1>
          <p className="text-text-muted text-sm">{patients.length} records</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {patients.length > 0 && (
            <button onClick={() => { exportPatientsCSV(patients); toast.success('Patient list exported!') }}
              className="clay-btn-outline px-4 py-2.5 text-sm flex items-center gap-1.5">
              <Download size={14} /> Export CSV
            </button>
          )}
          <button onClick={() => setShowForm(!showForm)}
            className="clay-btn px-4 py-2.5 text-sm flex items-center gap-1.5">
            <UserPlus size={15} /> Add Patient
          </button>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <div className="clay-card-static p-5 animate-slide-up">
          <h3 className="font-display text-lg mb-4">ADD PATIENT RECORD</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Name *</label>
              <input type="text" required value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="clay-input w-full px-3 py-2.5 text-sm" placeholder="Patient name" />
            </div>
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Contact *</label>
              <input type="tel" required value={form.contact_number}
                onChange={e => setForm(f => ({ ...f, contact_number: e.target.value }))}
                className="clay-input w-full px-3 py-2.5 text-sm" placeholder="+880..." />
            </div>
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Hospital *</label>
              <input type="text" required value={form.hospital_name}
                onChange={e => setForm(f => ({ ...f, hospital_name: e.target.value }))}
                className="clay-input w-full px-3 py-2.5 text-sm" placeholder="Hospital name" />
            </div>
            <div>
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">Condition / Operation</label>
              <input type="text" value={form.condition}
                onChange={e => setForm(f => ({ ...f, condition: e.target.value }))}
                className="clay-input w-full px-3 py-2.5 text-sm" placeholder="e.g. Thalassemia, Surgery" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-2">Blood Group *</label>
              <div className="flex flex-wrap gap-1.5">
                {BLOOD_GROUPS.map(bg => (
                  <button type="button" key={bg}
                    onClick={() => setForm(f => ({ ...f, blood_group: bg }))}
                    className={cn('blood-badge text-xs font-display transition-all',
                      form.blood_group === bg
                        ? `${BLOOD_GROUP_COLORS[bg]} shadow-clay-sm`
                        : 'bg-card border-border text-text-muted hover:border-red/30'
                    )}>
                    {bg}
                  </button>
                ))}
              </div>
            </div>

            {/* Blood Managed By — donor search */}
            <div className="sm:col-span-2">
              <label className="text-xs font-mono text-text-muted uppercase tracking-wider block mb-1">
                Blood Managed By (optional)
              </label>
              {form.managed_by_donor_id ? (
                <div className="flex items-center gap-2 p-2.5 rounded-[10px]"
                  style={{ background: 'rgba(230,57,70,0.08)', border: '1px solid rgba(230,57,70,0.2)' }}>
                  <span className="text-sm flex-1" style={{ color: 'var(--text-primary)' }}>
                    {form.managed_by_donor_name}
                  </span>
                  <button type="button"
                    onClick={() => { setForm(f => ({ ...f, managed_by_donor_id: '', managed_by_donor_name: '' })); setDonorSearch('') }}
                    className="text-xs px-2 py-0.5 rounded"
                    style={{ color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                    clear
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <input type="text" value={donorSearch}
                    onChange={e => setDonorSearch(e.target.value)}
                    placeholder="Search donor name…"
                    className="clay-input w-full px-3 py-2.5 text-sm" />
                  {donorResults.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 rounded-[12px] overflow-hidden z-10 shadow-lg"
                      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                      {donorResults.map(d => (
                        <button key={d.id} type="button"
                          onClick={() => {
                            setForm(f => ({ ...f, managed_by_donor_id: d.id, managed_by_donor_name: `${d.name} (${d.display_id})` }))
                            setDonorSearch(''); setDonorResults([])
                          }}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-card-hover flex items-center gap-2">
                          <span style={{ color: 'var(--text-primary)' }}>{d.name}</span>
                          <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>{d.display_id}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="sm:col-span-2 flex gap-2">
              <button type="submit" className="clay-btn px-5 py-2.5 text-sm">Add Patient</button>
              <button type="button" onClick={() => setShowForm(false)}
                className="clay-btn-outline px-5 py-2.5 text-sm">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search patients, hospitals, blood type..."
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

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader />
        </div>
      ) : filtered.length === 0 ? (
        <div className="clay-card-static p-12 text-center">
          <UserPlus size={32} className="text-text-muted mx-auto mb-3 opacity-30" />
          <p className="text-text-muted">No patients yet. Add your first record.</p>
        </div>
      ) : (
        <>
        <div className="space-y-2">
          {visiblePatients.map((patient, i) => (
            <div key={patient.id} className="clay-card-static p-4 flex items-center gap-4 animate-list-item"
              style={{ animationDelay: `${i * 40}ms` }}>
              <div className={cn('blood-badge text-sm font-display flex-shrink-0',
                BLOOD_GROUP_COLORS[patient.blood_group])}>
                {patient.blood_group}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm text-text-primary">{patient.name}</p>
                <div className="flex items-center gap-3 flex-wrap mt-0.5">
                  <span className="text-text-muted text-xs font-mono">{(patient as any).display_id}</span>
                  <span className="text-text-muted text-xs">{patient.hospital_name}</span>
                  <span className="text-text-muted text-xs">{patient.contact_number}</span>
                  {(patient as any).condition && (
                    <span className="text-xs px-1.5 py-0.5 rounded-[6px]"
                      style={{ background: 'rgba(230,57,70,0.08)', color: 'var(--red)' }}>
                      {(patient as any).condition}
                    </span>
                  )}
                  <span className="text-text-muted text-xs">{formatDate(patient.created_at)}</span>
                </div>
                {/* Donor relationship — donated or managed */}
                {patient.managed_by_name && (() => {
                  const rel = (patient as any).donor_relationship as string | undefined
                  const isDonated = rel === 'donated'
                  return (
                    <p className="flex items-center gap-1 text-xs mt-0.5 flex-wrap"
                      style={{ color: 'var(--text-muted)' }}>
                      <User size={9} />
                      {isDonated ? lang_label('Donated by') : lang_label('Blood managed by')}:{' '}
                      <span style={{ color: isDonated ? '#4ade80' : 'var(--text-secondary)' }}>
                        {patient.managed_by_name}
                      </span>
                      {rel && (
                        <span className="px-1.5 py-0.5 rounded text-xs font-mono ml-1"
                          style={{
                            background: isDonated ? 'rgba(34,197,94,0.1)' : 'rgba(168,85,247,0.1)',
                            color: isDonated ? '#4ade80' : 'rgb(192,132,252)',
                            border: `1px solid ${isDonated ? 'rgba(34,197,94,0.2)' : 'rgba(168,85,247,0.2)'}`,
                          }}>
                          {isDonated ? 'donated' : 'managed'}
                        </span>
                      )}
                    </p>
                  )
                })()}
              </div>
              <button onClick={() => deletePatient(patient.id, patient.name)}
                className="p-2 rounded-clay bg-red/10 text-red hover:bg-red/20 transition-colors flex-shrink-0">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <ScrollSentinel sentinelRef={sentinelRef} hasMore={hasMore} />
        </>
      )}
    </div>
  )
}

function lang_label(s: string) { return s }
